import fs from 'node:fs';
import path from 'node:path';
import { getDb } from '../../database/db.ts';
import type { ExecutionMode, ModuleName } from '../../modules/types.ts';

export interface ModuleModernizationRecord {
  moduleName: ModuleName;
  extracted: boolean;
  executionMode: ExecutionMode;
  couplingScore: number;
  extractionPriority: number;
  updatedAt: string;
}

export interface GraftConfigSnapshot {
  host: string | null;
  hostConfigured: boolean;
  stateless: boolean;
  defaultMode: ExecutionMode;
  hasProjectKey: boolean;
  packageName: string | null;
  installedGraftPackages: string[];
  readyForRemoteExecution: boolean;
  missingRequirements: string[];
  modules: ModuleModernizationRecord[];
}

const VALID_MODULES: ModuleName[] = ['BillingModule', 'InventoryModule', 'NotificationModule'];

export function isValidGatewayUrl(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:') {
      return false;
    }
    const hostname = parsed.hostname.toLowerCase();
    // Block cloud metadata endpoint
    if (hostname === '169.254.169.254' || hostname === 'metadata.google.internal') {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function detectInstalledGraftPackages(): string[] {
  const found = new Set<string>();
  try {
    const pkgPath = path.resolve(process.cwd(), 'package.json');
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8')) as {
        dependencies?: Record<string, string>;
      };
      for (const dep of Object.keys(pkg.dependencies ?? {})) {
        if (dep.startsWith('@graft/')) {
          found.add(dep);
        }
      }
    }

    const graftScopeDir = path.resolve(process.cwd(), 'node_modules', '@graft');
    if (fs.existsSync(graftScopeDir)) {
      for (const entry of fs.readdirSync(graftScopeDir)) {
        found.add(`@graft/${entry}`);
      }
    }
  } catch {
    // Safe fallback if filesystem inspection fails
  }
  return Array.from(found);
}

function getRuntimeConfigValue(key: string): string | null {
  try {
    const db = getDb();
    const row = db.prepare('SELECT value FROM runtime_config WHERE key = ?').get(key) as
      | { value: string }
      | undefined;
    return row ? row.value : null;
  } catch {
    return null;
  }
}

function setRuntimeConfigValue(key: string, value: string): void {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO runtime_config (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(key, value, now);
}

export function getGraftConfigSnapshot(): GraftConfigSnapshot {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM modernization_state ORDER BY extraction_priority ASC')
    .all() as Array<{
    module_name: string;
    extracted: number;
    execution_mode: string;
    coupling_score: number;
    extraction_priority: number;
    updated_at: string;
  }>;

  const modules: ModuleModernizationRecord[] = rows.map((r) => ({
    moduleName: r.module_name as ModuleName,
    extracted: Boolean(r.extracted),
    executionMode: r.execution_mode === 'remote' ? 'remote' : 'local',
    couplingScore: r.coupling_score,
    extractionPriority: r.extraction_priority,
    updatedAt: r.updated_at,
  }));

  const envHost = process.env.GRAFT_GATEWAY_URL?.trim() || null;
  const runtimeHost = getRuntimeConfigValue('graft_gateway_url');
  const rawHost = runtimeHost || envHost;
  const host = rawHost && isValidGatewayUrl(rawHost) ? rawHost : null;

  const envMode = process.env.GRAFT_CONFIG_MODE?.trim().toLowerCase();
  const runtimeMode = getRuntimeConfigValue('graft_default_mode');
  const defaultMode: ExecutionMode =
    (runtimeMode || envMode) === 'remote' ? 'remote' : 'local';

  // Never expose raw GC_PROJECT_KEY value; boolean presence check only
  const hasProjectKey = Boolean(
    process.env.GC_PROJECT_KEY &&
      process.env.GC_PROJECT_KEY.trim().length > 0 &&
      process.env.GC_PROJECT_KEY !== 'MY_GC_PROJECT_KEY'
  );

  const installedGraftPackages = detectInstalledGraftPackages();
  const configuredPkg =
    getRuntimeConfigValue('graft_package_name') ||
    process.env.GRAFT_PACKAGE_NAME?.trim() ||
    installedGraftPackages[0] ||
    null;

  const missingRequirements: string[] = [];
  if (!hasProjectKey) {
    missingRequirements.push('GC_PROJECT_KEY environment variable is not configured on the server.');
  }
  if (!host) {
    missingRequirements.push('GRAFT_GATEWAY_URL (ws:// or wss://) is not configured.');
  }
  if (!configuredPkg || !installedGraftPackages.includes(configuredPkg)) {
    missingRequirements.push(
      'No generated @graft/* client package is installed in node_modules (generate & install from GraftCode Vision).'
    );
  }

  return {
    host,
    hostConfigured: Boolean(host),
    stateless: true,
    defaultMode,
    hasProjectKey,
    packageName: configuredPkg,
    installedGraftPackages,
    readyForRemoteExecution: missingRequirements.length === 0,
    missingRequirements,
    modules,
  };
}

export function updateGraftConfiguration(input: {
  moduleName?: ModuleName;
  extracted?: boolean;
  executionMode?: ExecutionMode;
  defaultMode?: ExecutionMode;
  gatewayUrl?: string | null;
  packageName?: string | null;
}): GraftConfigSnapshot {
  const db = getDb();
  const now = new Date().toISOString();

  if (input.defaultMode) {
    if (input.defaultMode !== 'local' && input.defaultMode !== 'remote') {
      throw new Error('defaultMode must be "local" or "remote".');
    }
    setRuntimeConfigValue('graft_default_mode', input.defaultMode);
  }

  if (input.gatewayUrl !== undefined) {
    if (input.gatewayUrl === null || input.gatewayUrl.trim() === '') {
      db.prepare('DELETE FROM runtime_config WHERE key = ?').run('graft_gateway_url');
    } else {
      const candidate = input.gatewayUrl.trim();
      if (!isValidGatewayUrl(candidate)) {
        throw new Error('Invalid gateway URL. Must use ws:// or wss:// scheme.');
      }
      setRuntimeConfigValue('graft_gateway_url', candidate);
    }
  }

  if (input.packageName !== undefined) {
    if (input.packageName === null || input.packageName.trim() === '') {
      db.prepare('DELETE FROM runtime_config WHERE key = ?').run('graft_package_name');
    } else {
      const pkg = input.packageName.trim();
      if (!pkg.startsWith('@graft/')) {
        throw new Error('Graft package name must belong to the @graft/* namespace.');
      }
      setRuntimeConfigValue('graft_package_name', pkg);
    }
  }

  if (input.moduleName) {
    if (!VALID_MODULES.includes(input.moduleName)) {
      throw new Error(`Unknown module "${input.moduleName}".`);
    }
    const existing = db
      .prepare('SELECT * FROM modernization_state WHERE module_name = ?')
      .get(input.moduleName) as { extracted: number; execution_mode: string } | undefined;

    if (!existing) {
      throw new Error(`Module "${input.moduleName}" is not registered.`);
    }

    const nextExtracted = input.extracted !== undefined ? (input.extracted ? 1 : 0) : existing.extracted;
    const nextMode =
      input.executionMode !== undefined
        ? input.executionMode === 'remote'
          ? 'remote'
          : 'local'
        : existing.execution_mode;

    db.prepare(
      'UPDATE modernization_state SET extracted = ?, execution_mode = ?, updated_at = ? WHERE module_name = ?'
    ).run(nextExtracted, nextMode, now, input.moduleName);
  }

  return getGraftConfigSnapshot();
}

export function getModuleExecutionMode(moduleName: ModuleName): ExecutionMode {
  const snapshot = getGraftConfigSnapshot();
  const mod = snapshot.modules.find((m) => m.moduleName === moduleName);
  if (mod) {
    return mod.executionMode;
  }
  return snapshot.defaultMode;
}

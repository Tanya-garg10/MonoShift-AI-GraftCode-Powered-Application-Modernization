import { getGraftConfigSnapshot, isValidGatewayUrl } from '../core/config/graftConfig.ts';
import type { ModuleName } from '../modules/types.ts';

export class GraftConfigurationError extends Error {
  public readonly code: string;
  public readonly missingRequirements: string[];

  constructor(message: string, code: string, missingRequirements: string[] = []) {
    super(message);
    this.name = 'GraftConfigurationError';
    this.code = code;
    this.missingRequirements = missingRequirements;
  }
}

export interface GatewayConnectionTestResult {
  connected: boolean;
  gatewayHost: string | null;
  hasProjectKey: boolean;
  installedPackages: string[];
  latencyMs: number | null;
  error: string | null;
  checkedAt: string;
}

interface DynamicGraftPackage {
  GraftConfig?: {
    host?: string;
    stateless?: boolean;
    setConfig?: (config: unknown) => void;
  };
  [exportName: string]: unknown;
}

/**
 * RemoteGraftExecutionAdapter — Invokes extracted modules through the official
 * GraftCode generated @graft/* client package configured via GraftConfig.host.
 *
 * Strictly never fabricates remote execution when GC_PROJECT_KEY, GRAFT_GATEWAY_URL,
 * or the generated @graft/* dependency is missing.
 */
export class RemoteGraftExecutionAdapter {
  public static async invoke<T>(
    moduleName: ModuleName,
    methodName: string,
    args: unknown[]
  ): Promise<{ result: T; gatewayHost: string; packageName: string }> {
    const config = getGraftConfigSnapshot();

    if (!config.readyForRemoteExecution || !config.host || !config.packageName) {
      throw new GraftConfigurationError(
        `Remote GraftCode execution is unavailable: ${config.missingRequirements.join(' ')}`,
        'GRAFT_NOT_CONFIGURED',
        config.missingRequirements
      );
    }

    let graftPkg: DynamicGraftPackage;
    try {
      graftPkg = (await import(config.packageName)) as DynamicGraftPackage;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown module import error';
      throw new GraftConfigurationError(
        `Failed to load generated Graft package "${config.packageName}": ${msg}`,
        'GRAFT_PACKAGE_LOAD_FAILED',
        [`Verify "${config.packageName}" is installed from your GraftCode Vision registry.`]
      );
    }

    if (!graftPkg.GraftConfig) {
      throw new GraftConfigurationError(
        `Package "${config.packageName}" does not export GraftConfig.`,
        'INVALID_GRAFT_PACKAGE'
      );
    }

    // Configure official GraftConfig properties before invoking remote method
    graftPkg.GraftConfig.host = config.host;
    if ('stateless' in graftPkg.GraftConfig) {
      graftPkg.GraftConfig.stateless = config.stateless;
    }

    const remoteClass = graftPkg[moduleName] as Record<string, (...params: unknown[]) => Promise<T>> | undefined;
    if (!remoteClass || typeof remoteClass[methodName] !== 'function') {
      throw new GraftConfigurationError(
        `Method "${moduleName}.${methodName}" is not exposed by "${config.packageName}".`,
        'GRAFT_METHOD_NOT_FOUND'
      );
    }

    const result = await remoteClass[methodName](...args);
    return {
      result,
      gatewayHost: config.host,
      packageName: config.packageName,
    };
  }

  public static async testGatewayConnection(): Promise<GatewayConnectionTestResult> {
    const config = getGraftConfigSnapshot();
    const checkedAt = new Date().toISOString();

    if (!config.host) {
      return {
        connected: false,
        gatewayHost: null,
        hasProjectKey: config.hasProjectKey,
        installedPackages: config.installedGraftPackages,
        latencyMs: null,
        error: 'GRAFT_GATEWAY_URL is not configured. Provide a ws:// or wss:// GraftCode Gateway endpoint.',
        checkedAt,
      };
    }

    if (!isValidGatewayUrl(config.host)) {
      return {
        connected: false,
        gatewayHost: config.host,
        hasProjectKey: config.hasProjectKey,
        installedPackages: config.installedGraftPackages,
        latencyMs: null,
        error: 'Configured gateway URL failed validation (must be ws:// or wss://).',
        checkedAt,
      };
    }

    const start = performance.now();
    try {
      await new Promise<void>((resolve, reject) => {
        const ws = new WebSocket(config.host!);
        const timer = setTimeout(() => {
          try {
            ws.close();
          } catch {
            // ignore
          }
          reject(new Error('Gateway WebSocket handshake timed out after 3500ms.'));
        }, 3500);

        ws.addEventListener('open', () => {
          clearTimeout(timer);
          ws.close();
          resolve();
        });

        ws.addEventListener('error', () => {
          clearTimeout(timer);
          reject(new Error(`Unable to establish WebSocket connection to ${config.host}.`));
        });
      });

      const latencyMs = Math.round((performance.now() - start) * 100) / 100;
      return {
        connected: true,
        gatewayHost: config.host,
        hasProjectKey: config.hasProjectKey,
        installedPackages: config.installedGraftPackages,
        latencyMs,
        error: null,
        checkedAt,
      };
    } catch (err) {
      const latencyMs = Math.round((performance.now() - start) * 100) / 100;
      return {
        connected: false,
        gatewayHost: config.host,
        hasProjectKey: config.hasProjectKey,
        installedPackages: config.installedGraftPackages,
        latencyMs,
        error: err instanceof Error ? err.message : 'WebSocket connection failed.',
        checkedAt,
      };
    }
  }
}

import crypto from 'node:crypto';
import { getDb } from '../../database/db.ts';
import { getModuleExecutionMode } from '../config/graftConfig.ts';
import { GraftConfigurationError, RemoteGraftExecutionAdapter } from '../../graftcode/GraftGatewayAdapter.ts';
import { BillingModule } from '../../modules/billing/BillingModule.ts';
import { InventoryModule } from '../../modules/inventory/InventoryModule.ts';
import { NotificationModule } from '../../modules/notifications/NotificationModule.ts';
import type {
  ExecutionMetadata,
  ExecutionMode,
  ExecutionResponse,
  ModuleName,
} from '../../modules/types.ts';

type StaticMethodMap = Record<string, (...args: never[]) => Promise<unknown>>;

const LOCAL_MODULES: Record<ModuleName, StaticMethodMap> = {
  BillingModule: {
    calculateTax: BillingModule.calculateTax as (...args: never[]) => Promise<unknown>,
    createInvoice: BillingModule.createInvoice as (...args: never[]) => Promise<unknown>,
    getInvoice: BillingModule.getInvoice as (...args: never[]) => Promise<unknown>,
    getRevenueSummary: BillingModule.getRevenueSummary as (...args: never[]) => Promise<unknown>,
  },
  InventoryModule: {
    addStock: InventoryModule.addStock as (...args: never[]) => Promise<unknown>,
    removeStock: InventoryModule.removeStock as (...args: never[]) => Promise<unknown>,
    checkAvailability: InventoryModule.checkAvailability as (...args: never[]) => Promise<unknown>,
    getInventoryReport: InventoryModule.getInventoryReport as (...args: never[]) => Promise<unknown>,
  },
  NotificationModule: {
    sendNotification: NotificationModule.sendNotification as (...args: never[]) => Promise<unknown>,
    getNotificationHistory: NotificationModule.getNotificationHistory as (...args: never[]) => Promise<unknown>,
  },
};

export const MODULE_METHOD_REGISTRY: Record<ModuleName, string[]> = {
  BillingModule: ['calculateTax', 'createInvoice', 'getInvoice', 'getRevenueSummary'],
  InventoryModule: ['addStock', 'removeStock', 'checkAvailability', 'getInventoryReport'],
  NotificationModule: ['sendNotification', 'getNotificationHistory'],
};

function recordExecutionLog(entry: {
  id: string;
  moduleName: ModuleName;
  methodName: string;
  executionMode: ExecutionMode;
  status: 'success' | 'error';
  durationMs: number;
  args: unknown[];
  output?: unknown;
  errorMessage?: string;
  gatewayHost: string | null;
  createdAt: string;
}): void {
  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO execution_logs
       (id, module_name, method_name, execution_mode, status, duration_ms, input_json, output_json, error_message, gateway_host, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      entry.id,
      entry.moduleName,
      entry.methodName,
      entry.executionMode,
      entry.status,
      entry.durationMs,
      JSON.stringify(entry.args),
      entry.output !== undefined ? JSON.stringify(entry.output) : null,
      entry.errorMessage ?? null,
      entry.gatewayHost,
      entry.createdAt
    );
  } catch {
    // Non-fatal logging fallback
  }
}

export class LocalExecutionAdapter {
  public static async invoke<T>(
    moduleName: ModuleName,
    methodName: string,
    args: unknown[]
  ): Promise<T> {
    const mod = LOCAL_MODULES[moduleName];
    if (!mod) {
      throw new Error(`Unknown module "${moduleName}".`);
    }
    const fn = mod[methodName];
    if (typeof fn !== 'function') {
      throw new Error(`Method "${methodName}" does not exist on ${moduleName}.`);
    }
    return (await (fn as (...params: unknown[]) => Promise<T>)(...args)) as T;
  }
}

export class ExecutionRouter {
  public static async execute<T = unknown>(
    moduleName: ModuleName,
    methodName: string,
    args: unknown[] = [],
    modeOverride?: ExecutionMode
  ): Promise<ExecutionResponse<T>> {
    const resolvedMode: ExecutionMode = modeOverride ?? getModuleExecutionMode(moduleName);
    const executionId = `EXE-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const executedAt = new Date().toISOString();
    const start = performance.now();

    if (!LOCAL_MODULES[moduleName] || !LOCAL_MODULES[moduleName][methodName]) {
      const durationMs = Math.round((performance.now() - start) * 100) / 100;
      const errorMsg = `Invalid target: ${moduleName}.${methodName} is not a registered CoreBiz method.`;
      recordExecutionLog({
        id: executionId,
        moduleName,
        methodName,
        executionMode: resolvedMode,
        status: 'error',
        durationMs,
        args,
        errorMessage: errorMsg,
        gatewayHost: null,
        createdAt: executedAt,
      });
      return {
        ok: false,
        error: errorMsg,
        errorCode: 'INVALID_METHOD',
        meta: {
          executionId,
          moduleName,
          methodName,
          mode: resolvedMode,
          durationMs,
          gatewayHost: null,
          executedAt,
        },
      };
    }

    try {
      if (resolvedMode === 'local') {
        const result = await LocalExecutionAdapter.invoke<T>(moduleName, methodName, args);
        const durationMs = Math.round((performance.now() - start) * 100) / 100;
        const meta: ExecutionMetadata = {
          executionId,
          moduleName,
          methodName,
          mode: 'local',
          durationMs,
          gatewayHost: null,
          executedAt,
          viaGraftPackage: null,
        };
        recordExecutionLog({
          id: executionId,
          moduleName,
          methodName,
          executionMode: 'local',
          status: 'success',
          durationMs,
          args,
          output: result,
          gatewayHost: null,
          createdAt: executedAt,
        });
        return { ok: true, result, meta };
      }

      const remote = await RemoteGraftExecutionAdapter.invoke<T>(moduleName, methodName, args);
      const durationMs = Math.round((performance.now() - start) * 100) / 100;
      const meta: ExecutionMetadata = {
        executionId,
        moduleName,
        methodName,
        mode: 'remote',
        durationMs,
        gatewayHost: remote.gatewayHost,
        executedAt,
        viaGraftPackage: remote.packageName,
      };
      recordExecutionLog({
        id: executionId,
        moduleName,
        methodName,
        executionMode: 'remote',
        status: 'success',
        durationMs,
        args,
        output: remote.result,
        gatewayHost: remote.gatewayHost,
        createdAt: executedAt,
      });
      return { ok: true, result: remote.result, meta };
    } catch (err) {
      const durationMs = Math.round((performance.now() - start) * 100) / 100;
      const errorMsg = err instanceof Error ? err.message : 'Execution failed.';
      const errorCode = err instanceof GraftConfigurationError ? err.code : 'EXECUTION_ERROR';

      recordExecutionLog({
        id: executionId,
        moduleName,
        methodName,
        executionMode: resolvedMode,
        status: 'error',
        durationMs,
        args,
        errorMessage: errorMsg,
        gatewayHost: null,
        createdAt: executedAt,
      });

      return {
        ok: false,
        error: errorMsg,
        errorCode,
        meta: {
          executionId,
          moduleName,
          methodName,
          mode: resolvedMode,
          durationMs,
          gatewayHost: null,
          executedAt,
        },
      };
    }
  }

  public static async compareLocalAndRemote<T = unknown>(
    moduleName: ModuleName,
    methodName: string,
    args: unknown[] = []
  ): Promise<{
    local: ExecutionResponse<T>;
    remote: ExecutionResponse<T>;
    parityVerified: boolean | null;
    parityNote: string;
  }> {
    const local = await ExecutionRouter.execute<T>(moduleName, methodName, args, 'local');
    const remote = await ExecutionRouter.execute<T>(moduleName, methodName, args, 'remote');

    let parityVerified: boolean | null = null;
    let parityNote = '';

    if (local.ok && remote.ok) {
      const localJson = JSON.stringify(local.result);
      const remoteJson = JSON.stringify(remote.result);
      parityVerified = localJson === remoteJson;
      parityNote = parityVerified
        ? 'Exact payload parity verified between Local In-Process and Remote GraftCode Gateway.'
        : 'Both executions succeeded; timestamps or generated IDs differ between invocations.';
    } else if (!remote.ok) {
      parityVerified = null;
      parityNote =
        remote.errorCode === 'GRAFT_NOT_CONFIGURED'
          ? 'Remote GraftCode execution is pending gateway credentials/package setup; local execution completed.'
          : `Remote execution failed: ${remote.error}`;
    } else {
      parityVerified = false;
      parityNote = `Local execution failed: ${local.error}`;
    }

    return {
      local,
      remote,
      parityVerified,
      parityNote,
    };
  }
}

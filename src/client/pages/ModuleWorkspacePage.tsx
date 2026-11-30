import { AlertCircle, CheckCircle2, Play, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../api.ts';
import type {
  ExecutionLogRow,
  ExecutionMode,
  ExecutionResponse,
  ModuleAnalysis,
  ModuleName,
} from '../types.ts';

interface ModuleWorkspacePageProps {
  token: string;
  moduleName: ModuleName;
  onConfigChanged: () => void;
}

interface ModuleStateResponse {
  moduleInfo: ModuleAnalysis;
  domainData: {
    summary?: {
      invoiceCount: number;
      totalRevenue: number;
      totalTaxCollected: number;
      averageInvoiceValue: number;
    };
    invoices?: Array<{
      id: string;
      customer_name: string;
      subtotal: number;
      tax_amount: number;
      total_amount: number;
      status: string;
    }>;
    totalSkus?: number;
    totalUnits?: number;
    totalValuation?: number;
    items?: Array<{
      sku: string;
      name: string;
      category: string;
      quantity: number;
      reorderThreshold: number;
      unitPrice: number;
    }>;
    history?: Array<{
      id: string;
      recipient: string;
      channel: string;
      subject: string;
      status: string;
      createdAt: string;
    }>;
  };
  recentLogs: ExecutionLogRow[];
}

export function ModuleWorkspacePage({
  token,
  moduleName,
  onConfigChanged,
}: ModuleWorkspacePageProps) {
  const [state, setState] = useState<ModuleStateResponse | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<string>('');
  const [argsText, setArgsText] = useState<string>('[]');
  const [execMode, setExecMode] = useState<ExecutionMode>('local');
  const [execResult, setExecResult] = useState<ExecutionResponse | null>(null);
  const [running, setRunning] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadModuleState = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<ModuleStateResponse>(`/api/modules/${moduleName}/state`, {
        token,
      });
      setState(res);
      setExecMode(res.moduleInfo.executionMode);
      if (res.moduleInfo.methods.length > 0) {
        setSelectedMethod((prev) => {
          const valid = res.moduleInfo.methods.some((m) => m.name === prev);
          if (valid) return prev;
          const first = res.moduleInfo.methods[0];
          setArgsText(JSON.stringify(first.sampleArgs, null, 2));
          return first.name;
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load module workspace.');
    } finally {
      setLoading(false);
    }
  }, [moduleName, token]);

  useEffect(() => {
    setExecResult(null);
    setSelectedMethod('');
    void loadModuleState();
  }, [loadModuleState]);

  const handleSelectMethod = (methodName: string) => {
    setSelectedMethod(methodName);
    const descriptor = state?.moduleInfo.methods.find((m) => m.name === methodName);
    if (descriptor) {
      setArgsText(JSON.stringify(descriptor.sampleArgs, null, 2));
    }
    setExecResult(null);
  };

  const handleModeSwitch = async (nextMode: ExecutionMode) => {
    try {
      await apiRequest('/api/graft/config', {
        method: 'POST',
        token,
        body: { moduleName, executionMode: nextMode },
      });
      setExecMode(nextMode);
      await loadModuleState();
      onConfigChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to switch execution mode.');
    }
  };

  const handleInvoke = async () => {
    setRunning(true);
    setError(null);
    try {
      let parsedArgs: unknown[] = [];
      const trimmed = argsText.trim();
      if (trimmed) {
        const parsed = JSON.parse(trimmed);
        parsedArgs = Array.isArray(parsed) ? parsed : [parsed];
      }

      const res = await fetch('/api/execute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          moduleName,
          methodName: selectedMethod,
          args: parsedArgs,
          mode: execMode,
        }),
      });
      const data = (await res.json()) as ExecutionResponse;
      setExecResult(data);
      await loadModuleState();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid JSON arguments or execution failure.');
    } finally {
      setRunning(false);
    }
  };

  if (loading && !state) {
    return <div className="h-96 rounded-xl border border-slate-200 bg-white animate-pulse" />;
  }

  if (error && !state) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-6 text-sm text-red-700">
        {error}
      </div>
    );
  }

  if (!state) return null;

  const { moduleInfo, domainData, recentLogs } = state;
  const activeMethod = moduleInfo.methods.find((m) => m.name === selectedMethod);

  return (
    <div className="space-y-6">
      {/* Module Header */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>{moduleInfo.domain}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{moduleInfo.sourcePath}</span>
            <span aria-hidden="true">·</span>
            <span>{moduleInfo.extracted ? 'Extracted Boundary' : 'Monolith-Bound'}</span>
          </div>
          <h2 className="mt-1 font-display text-2xl font-bold text-slate-950">
            {moduleInfo.moduleName}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{moduleInfo.rationale}</p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="p-1 rounded-lg bg-slate-100 flex items-center gap-1">
            <button
              type="button"
              onClick={() => void handleModeSwitch('local')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                execMode === 'local'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Local In-Process
            </button>
            <button
              type="button"
              onClick={() => void handleModeSwitch('remote')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                execMode === 'remote'
                  ? 'bg-indigo-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Remote GraftCode
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Method Tester + Dependency Info */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Public Static Methods
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Preserved across local and GraftCode Gateway execution
            </p>
            <div className="mt-3 space-y-2">
              {moduleInfo.methods.map((method) => (
                <button
                  key={method.name}
                  type="button"
                  onClick={() => handleSelectMethod(method.name)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    selectedMethod === method.name
                      ? 'border-indigo-600 bg-indigo-50/70'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <p className="font-mono text-xs font-semibold text-slate-900">{method.name}()</p>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2">{method.description}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-2 text-xs">
            <h4 className="font-semibold text-slate-900">Module Dependencies</h4>
            <p className="text-slate-600">
              Tables: <span className="font-mono text-slate-900">{moduleInfo.dependencies.tables.join(', ')}</span>
            </p>
            <p className="text-slate-600">
              Callers: <span className="font-mono text-slate-900">{moduleInfo.dependencies.inboundCallers.join(', ')}</span>
            </p>
          </div>
        </div>

        <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Invoke {moduleInfo.moduleName}.{selectedMethod}()
              </h3>
              {activeMethod && (
                <p className="font-mono text-xs text-slate-500 mt-0.5">{activeMethod.signature}</p>
              )}
            </div>
            <button
              type="button"
              disabled={running}
              onClick={() => void handleInvoke()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-700 text-white text-xs font-semibold hover:bg-indigo-800 disabled:opacity-60"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{running ? 'Executing...' : `Execute (${execMode})`}</span>
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Method Arguments (JSON Array)
            </label>
            <textarea
              rows={5}
              value={argsText}
              onChange={(e) => setArgsText(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-[#FAF9F7] p-3 font-mono text-xs text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {error}
            </div>
          )}

          {execResult && (
            <div
              className={`rounded-lg border p-4 space-y-2 ${
                execResult.ok ? 'border-emerald-200 bg-emerald-50/40' : 'border-red-200 bg-red-50/50'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span
                  className={`inline-flex items-center gap-1.5 font-semibold ${
                    execResult.ok ? 'text-emerald-800' : 'text-red-800'
                  }`}
                >
                  {execResult.ok ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <AlertCircle className="h-4 w-4" />
                  )}
                  <span>{execResult.ok ? 'Execution Succeeded' : `Execution Failed (${execResult.errorCode})`}</span>
                </span>
                <span className="font-mono text-slate-600 tabular-nums">
                  {execResult.meta.mode} · {execResult.meta.durationMs} ms · {execResult.meta.executionId}
                </span>
              </div>

              {execResult.ok ? (
                <pre className="mt-2 rounded-md bg-white border border-slate-200 p-3 font-mono text-xs text-slate-800 overflow-x-auto max-h-60">
                  {JSON.stringify(execResult.result, null, 2)}
                </pre>
              ) : (
                <p className="text-xs text-red-700">{execResult.error}</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Live SQLite Domain Records */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Live SQLite Domain State
          </h3>
          <button
            type="button"
            onClick={() => void loadModuleState()}
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        <div className="p-6">
          {moduleName === 'BillingModule' && domainData.invoices && (
            <div className="space-y-4">
              {domainData.summary && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-slate-100 text-xs">
                  <div>
                    <p className="text-slate-500">Invoices</p>
                    <p className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                      {domainData.summary.invoiceCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Total Revenue</p>
                    <p className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                      ${domainData.summary.totalRevenue.toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Tax Collected</p>
                    <p className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                      ${domainData.summary.totalTaxCollected.toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Avg Invoice</p>
                    <p className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                      ${domainData.summary.averageInvoiceValue.toLocaleString()}
                    </p>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2 pr-4">Invoice ID</th>
                      <th className="py-2 pr-4">Customer</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {domainData.invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="py-2.5 pr-4 font-mono text-xs">{inv.id}</td>
                        <td className="py-2.5 pr-4 text-slate-900">{inv.customer_name}</td>
                        <td className="py-2.5 pr-4 text-xs text-slate-600">{inv.status}</td>
                        <td className="py-2.5 text-right font-mono text-xs tabular-nums">
                          ${inv.total_amount.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {moduleName === 'InventoryModule' && domainData.items && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2 pr-4">SKU</th>
                    <th className="py-2 pr-4">Item Name</th>
                    <th className="py-2 pr-4">Category</th>
                    <th className="py-2 pr-4 text-right">Stock</th>
                    <th className="py-2 text-right">Unit Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {domainData.items.map((item) => (
                    <tr key={item.sku}>
                      <td className="py-2.5 pr-4 font-mono text-xs">{item.sku}</td>
                      <td className="py-2.5 pr-4 text-slate-900">{item.name}</td>
                      <td className="py-2.5 pr-4 text-xs text-slate-600">{item.category}</td>
                      <td
                        className={`py-2.5 pr-4 text-right font-mono text-xs tabular-nums ${
                          item.quantity <= item.reorderThreshold ? 'text-amber-700 font-semibold' : ''
                        }`}
                      >
                        {item.quantity}
                      </td>
                      <td className="py-2.5 text-right font-mono text-xs tabular-nums">
                        ${item.unitPrice.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {moduleName === 'NotificationModule' && domainData.history && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2 pr-4">ID</th>
                    <th className="py-2 pr-4">Channel</th>
                    <th className="py-2 pr-4">Recipient</th>
                    <th className="py-2 pr-4">Subject</th>
                    <th className="py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {domainData.history.map((n) => (
                    <tr key={n.id}>
                      <td className="py-2.5 pr-4 font-mono text-xs">{n.id}</td>
                      <td className="py-2.5 pr-4 text-xs text-slate-600">{n.channel}</td>
                      <td className="py-2.5 pr-4 text-xs text-slate-700">{n.recipient}</td>
                      <td className="py-2.5 pr-4 text-slate-900">{n.subject}</td>
                      <td className="py-2.5 text-right text-xs text-emerald-700">{n.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Module Execution Logs */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Module Execution Logs ({moduleInfo.moduleName})
          </h3>
        </div>
        <div className="divide-y divide-slate-100">
          {recentLogs.length === 0 ? (
            <p className="p-6 text-xs text-slate-500">No executions logged for this module yet.</p>
          ) : (
            recentLogs.map((log) => (
              <div key={log.id} className="px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-slate-500">{log.id}</span>
                  <span className="font-mono font-medium text-slate-900">
                    {log.method_name || log.methodName}()
                  </span>
                  <span className="text-slate-500">
                    {log.execution_mode || log.executionMode}
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <span className={log.status === 'success' ? 'text-emerald-700' : 'text-red-700'}>
                    {log.status}
                  </span>
                  <span className="font-mono text-slate-600 tabular-nums">
                    {Number(log.duration_ms ?? log.durationMs ?? 0).toFixed(2)} ms
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

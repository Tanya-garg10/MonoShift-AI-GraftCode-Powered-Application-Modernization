import { AlertCircle, CheckCircle2, GitCompare, Play, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../api.ts';
import type {
  ExecutionLogRow,
  ExecutionMode,
  ExecutionResponse,
  ModuleAnalysis,
  ModuleName,
  MonolithAnalysisReport,
} from '../types.ts';

interface PlaygroundPageProps {
  token: string;
}

export function PlaygroundPage({ token }: PlaygroundPageProps) {
  const [modules, setModules] = useState<ModuleAnalysis[]>([]);
  const [selectedModule, setSelectedModule] = useState<ModuleName>('BillingModule');
  const [selectedMethod, setSelectedMethod] = useState<string>('calculateTax');
  const [argsJson, setArgsJson] = useState<string>('[2450, "US-CA"]');
  const [mode, setMode] = useState<ExecutionMode>('local');
  const [singleResult, setSingleResult] = useState<ExecutionResponse | null>(null);
  const [compareResult, setCompareResult] = useState<{
    local: ExecutionResponse;
    remote: ExecutionResponse;
    parityVerified: boolean | null;
    parityNote: string;
  } | null>(null);
  const [history, setHistory] = useState<ExecutionLogRow[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMetadataAndHistory = useCallback(async () => {
    try {
      const [analyzer, hist] = await Promise.all([
        apiRequest<MonolithAnalysisReport>('/api/analyzer/structure', { token }),
        apiRequest<{ logs: ExecutionLogRow[] }>('/api/execute/history?limit=20', { token }),
      ]);
      setModules(analyzer.modules);
      setHistory(hist.logs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load playground metadata.');
    }
  }, [token]);

  useEffect(() => {
    void loadMetadataAndHistory();
  }, [loadMetadataAndHistory]);

  const currentModule = modules.find((m) => m.moduleName === selectedModule);
  const currentMethods = currentModule?.methods ?? [];

  const handleModuleChange = (modName: ModuleName) => {
    setSelectedModule(modName);
    const mod = modules.find((m) => m.moduleName === modName);
    if (mod && mod.methods.length > 0) {
      setSelectedMethod(mod.methods[0].name);
      setArgsJson(JSON.stringify(mod.methods[0].sampleArgs, null, 2));
    }
    setSingleResult(null);
    setCompareResult(null);
  };

  const handleMethodChange = (methodName: string) => {
    setSelectedMethod(methodName);
    const method = currentMethods.find((m) => m.name === methodName);
    if (method) {
      setArgsJson(JSON.stringify(method.sampleArgs, null, 2));
    }
    setSingleResult(null);
    setCompareResult(null);
  };

  const parseArgs = (): unknown[] => {
    const trimmed = argsJson.trim();
    if (!trimmed) return [];
    const parsed = JSON.parse(trimmed);
    return Array.isArray(parsed) ? parsed : [parsed];
  };

  const runSingle = async () => {
    setRunning(true);
    setError(null);
    setCompareResult(null);
    try {
      const args = parseArgs();
      const res = await fetch('/api/execute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          moduleName: selectedModule,
          methodName: selectedMethod,
          args,
          mode,
        }),
      });
      const data = (await res.json()) as ExecutionResponse;
      setSingleResult(data);
      await loadMetadataAndHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid JSON arguments or request failure.');
    } finally {
      setRunning(false);
    }
  };

  const runCompare = async () => {
    setRunning(true);
    setError(null);
    setSingleResult(null);
    try {
      const args = parseArgs();
      const data = await apiRequest<{
        local: ExecutionResponse;
        remote: ExecutionResponse;
        parityVerified: boolean | null;
        parityNote: string;
      }>('/api/execute/compare', {
        method: 'POST',
        token,
        body: {
          moduleName: selectedModule,
          methodName: selectedMethod,
          args,
        },
      });
      setCompareResult(data);
      await loadMetadataAndHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Comparison failed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-950">
              Execution &amp; Parity Playground
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Invoke CoreBiz public static methods locally or through GraftCode Gateway and compare
              exact payloads side-by-side.
            </p>
          </div>

          <div className="p-1 rounded-lg bg-slate-100 flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setMode('local')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                mode === 'local' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Local Mode
            </button>
            <button
              type="button"
              onClick={() => setMode('remote')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                mode === 'remote' ? 'bg-indigo-700 text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              Remote Mode
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Target Module</label>
            <select
              value={selectedModule}
              onChange={(e) => handleModuleChange(e.target.value as ModuleName)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
            >
              <option value="BillingModule">BillingModule</option>
              <option value="InventoryModule">InventoryModule</option>
              <option value="NotificationModule">NotificationModule</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Business Method</label>
            <select
              value={selectedMethod}
              onChange={(e) => handleMethodChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-mono text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
            >
              {currentMethods.map((m) => (
                <option key={m.name} value={m.name}>
                  {m.name}()
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Arguments (JSON Array)
          </label>
          <textarea
            rows={4}
            value={argsJson}
            onChange={(e) => setArgsJson(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-[#FAF9F7] p-3 font-mono text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
          />
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={running}
            onClick={() => void runSingle()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-700 text-white text-xs font-semibold hover:bg-indigo-800 disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{running ? 'Running...' : `Execute (${mode})`}</span>
          </button>

          <button
            type="button"
            disabled={running}
            onClick={() => void runCompare()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60"
          >
            <GitCompare className="h-3.5 w-3.5" />
            <span>Compare Local vs Remote</span>
          </button>
        </div>
      </div>

      {/* Single Result */}
      {singleResult && (
        <div
          className={`rounded-xl border p-6 bg-white ${
            singleResult.ok ? 'border-emerald-200' : 'border-red-200'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 font-semibold ${
                singleResult.ok ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {singleResult.ok ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <AlertCircle className="h-4 w-4" />
              )}
              <span>
                {singleResult.ok ? 'Execution Succeeded' : `Failed (${singleResult.errorCode})`}
              </span>
            </span>
            <span className="font-mono text-slate-600 tabular-nums">
              Mode: {singleResult.meta.mode} · Duration: {singleResult.meta.durationMs} ms ·{' '}
              {singleResult.meta.executionId}
            </span>
          </div>

          {singleResult.ok ? (
            <pre className="mt-4 rounded-lg bg-[#FAF9F7] border border-slate-200 p-4 font-mono text-xs text-slate-900 overflow-x-auto">
              {JSON.stringify(singleResult.result, null, 2)}
            </pre>
          ) : (
            <p className="mt-3 text-sm text-red-700">{singleResult.error}</p>
          )}
        </div>
      )}

      {/* Comparison Result */}
      {compareResult && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Local vs Remote Execution Comparison
            </h3>
            <span className="font-mono text-xs text-indigo-700">
              {compareResult.parityVerified === true
                ? 'Exact Output Parity Verified'
                : compareResult.parityVerified === null
                ? 'Remote Unconfigured'
                : 'Output Differs'}
            </span>
          </div>
          <p className="text-xs text-slate-600">{compareResult.parityNote}</p>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-lg border border-slate-200 bg-[#FAF9F7] p-4">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-semibold text-slate-900">Local In-Process Adapter</span>
                <span className="font-mono text-slate-600 tabular-nums">
                  {compareResult.local.meta.durationMs} ms
                </span>
              </div>
              <pre className="font-mono text-xs text-slate-800 overflow-x-auto">
                {compareResult.local.ok
                  ? JSON.stringify(compareResult.local.result, null, 2)
                  : compareResult.local.error}
              </pre>
            </div>

            <div className="rounded-lg border border-slate-200 bg-[#FAF9F7] p-4">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-semibold text-slate-900">Remote GraftCode Gateway</span>
                <span className="font-mono text-slate-600 tabular-nums">
                  {compareResult.remote.meta.durationMs} ms
                </span>
              </div>
              {compareResult.remote.ok ? (
                <pre className="font-mono text-xs text-slate-800 overflow-x-auto">
                  {JSON.stringify(compareResult.remote.result, null, 2)}
                </pre>
              ) : (
                <div className="text-xs text-red-700 space-y-1">
                  <p className="font-semibold">{compareResult.remote.errorCode}</p>
                  <p>{compareResult.remote.error}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Request History Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Execution Request History
          </h3>
          <button
            type="button"
            onClick={() => void loadMetadataAndHistory()}
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#FAF9F7] text-xs text-slate-500">
                <th className="py-3 px-6">ID</th>
                <th className="py-3 px-4">Module</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4">Mode</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-6 text-right">Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-6 font-mono text-xs text-slate-500">{row.id}</td>
                  <td className="py-3 px-4 font-medium text-slate-900">
                    {row.module_name || row.moduleName}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-700">
                    {row.method_name || row.methodName}()
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">
                    {row.execution_mode || row.executionMode}
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <span className={row.status === 'success' ? 'text-emerald-700' : 'text-red-700'}>
                      {row.status}
                    </span>
                  </td>
                  <td className="py-3 px-6 text-right font-mono text-xs tabular-nums">
                    {Number(row.duration_ms ?? row.durationMs ?? 0).toFixed(2)} ms
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

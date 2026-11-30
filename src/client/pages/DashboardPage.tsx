import { AlertCircle, ArrowUpRight, CheckCircle2, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../api.ts';
import type { ExecutionLogRow, ModuleAnalysis, WorkspaceView } from '../types.ts';

interface DashboardOverviewResponse {
  kpis: {
    totalModules: number;
    extractedModules: number;
    remoteModules: number;
    totalExecutions: number;
    executionSuccessRate: number;
    avgLatencyMs: number;
    modernizationProgressPct: number;
    dependencyReductionPct: number;
  };
  gatewayReady: boolean;
  modules: ModuleAnalysis[];
  moduleMetrics: Array<{
    moduleName: string;
    calls: number;
    successes: number;
    avgLatencyMs: number;
  }>;
  recentActivity: ExecutionLogRow[];
}

interface DashboardPageProps {
  token: string;
  onNavigate: (view: WorkspaceView) => void;
}

export function DashboardPage({ token, onNavigate }: DashboardPageProps) {
  const [data, setData] = useState<DashboardOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<DashboardOverviewResponse>('/api/dashboard/overview', { token });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard overview.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl border border-slate-200 bg-white animate-pulse" />
          ))}
        </div>
        <div className="h-80 rounded-xl border border-slate-200 bg-white animate-pulse" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
        <AlertCircle className="h-8 w-8 text-red-600 mx-auto" />
        <p className="mt-3 font-medium text-slate-900">{error}</p>
        <button
          type="button"
          onClick={() => void loadOverview()}
          className="mt-4 px-4 py-2 rounded-lg bg-indigo-700 text-white text-sm font-medium hover:bg-indigo-800"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!data) return null;

  const latencyTrend = [...data.recentActivity]
    .reverse()
    .map((item, idx) => ({
      label: `#${idx + 1}`,
      method: item.methodName || item.method_name || 'call',
      latencyMs: Number(item.durationMs ?? item.duration_ms ?? 0),
    }));

  return (
    <div className="space-y-6">
      {/* Top KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 border border-slate-200 rounded-xl bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Modules</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-950 tabular-nums">
            {data.kpis.totalModules}
          </p>
          <p className="mt-1 text-xs text-slate-500">CoreBiz domain boundaries</p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Extracted Modules</p>
          <p className="mt-2 font-display text-2xl font-bold text-indigo-700 tabular-nums">
            {data.kpis.extractedModules} / {data.kpis.totalModules}
          </p>
          <p className="mt-1 text-xs text-slate-500">Isolated static contracts</p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Remote Modules</p>
          <p className="mt-2 font-display text-2xl font-bold text-blue-600 tabular-nums">
            {data.kpis.remoteModules}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {data.gatewayReady ? 'Gateway connected' : 'Gateway setup pending'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Execution Success Rate</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-950 tabular-nums">
            {data.kpis.executionSuccessRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {data.kpis.totalExecutions} logged invocations
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Average Latency</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-950 tabular-nums">
            {data.kpis.avgLatencyMs} ms
          </p>
          <p className="mt-1 text-xs text-slate-500">Measured end-to-end</p>
        </div>
      </div>

      {/* Modernization Progress & Architecture Health */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Modernization Progress
              </h2>
              <span className="font-mono text-sm font-semibold text-indigo-700 tabular-nums">
                {data.kpis.modernizationProgressPct}%
              </span>
            </div>
            <div className="mt-3 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-indigo-700 rounded-full transition-all duration-300"
                style={{ width: `${data.kpis.modernizationProgressPct}%` }}
              />
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Dependency reduction: <span className="font-mono text-slate-800 tabular-nums">{data.kpis.dependencyReductionPct}%</span> across CoreBiz monolith seams.
            </p>

            <div className="mt-6 space-y-3">
              {data.modules.map((mod) => (
                <div
                  key={mod.moduleName}
                  className="flex items-center justify-between py-2.5 border-t border-slate-100"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => onNavigate(`module:${mod.moduleName}` as WorkspaceView)}
                      className="text-sm font-medium text-slate-900 hover:text-indigo-700 inline-flex items-center gap-1"
                    >
                      <span>{mod.moduleName}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                    <p className="text-xs text-slate-500">
                      {mod.extracted ? 'Extracted' : 'Monolith-bound'} · Mode: {mod.executionMode} · Coupling {mod.couplingScore}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-slate-600 tabular-nums">
                    P{mod.extractionPriority}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onNavigate('graftcode')}
              className="text-xs font-semibold text-indigo-700 hover:text-indigo-800"
            >
              Configure GraftCode Gateway →
            </button>
            <button
              type="button"
              onClick={() => void loadOverview()}
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Analytics Charts */}
        <div className="lg:col-span-7 grid grid-cols-1 gap-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Execution Latency Telemetry
                </h2>
                <p className="text-xs text-slate-500">
                  Recent module invocations recorded in SQLite (ms)
                </p>
              </div>
              <span className="text-xs text-slate-500">Live History</span>
            </div>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={latencyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} unit="ms" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="latencyMs"
                    stroke="#4338CA"
                    fill="#4338CA"
                    fillOpacity={0.12}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Module Call Volume &amp; Average Latency
                </h2>
                <p className="text-xs text-slate-500">
                  Breakdown by CoreBiz business domain
                </p>
              </div>
            </div>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.moduleMetrics}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="moduleName" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="calls" name="Calls" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="avgLatencyMs" name="Avg ms" fill="#6D28D9" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activity Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Recent Execution Activity
            </h2>
            <p className="text-xs text-slate-500">
              Real invocations across Local In-Process and GraftCode Remote adapters
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('playground')}
            className="text-xs font-semibold text-indigo-700 hover:text-indigo-800"
          >
            Open Execution Playground →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-[#FAF9F7]">
                <th className="py-3 px-6">Execution ID</th>
                <th className="py-3 px-4">Module</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4">Mode</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-6 text-right">Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {data.recentActivity.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                    No executions recorded yet. Run a module method in the Playground.
                  </td>
                </tr>
              ) : (
                data.recentActivity.map((log) => {
                  const mod = log.moduleName || log.module_name;
                  const method = log.methodName || log.method_name;
                  const mode = log.executionMode || log.execution_mode;
                  const dur = log.durationMs ?? log.duration_ms ?? 0;
                  return (
                    <tr key={log.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-6 font-mono text-xs text-slate-600">{log.id}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{mod}</td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700">{method}()</td>
                      <td className="py-3 px-4 text-xs text-slate-600">{mode}</td>
                      <td className="py-3 px-4">
                        {log.status === 'success' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Success</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
                            <AlertCircle className="h-3.5 w-3.5" />
                            <span>Error</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-6 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {Number(dur).toFixed(2)} ms
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

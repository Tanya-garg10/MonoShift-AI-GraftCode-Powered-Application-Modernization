import { Download, FileText } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../api.ts';
import type { AiAdvisorAnalysis, ModuleAnalysis } from '../types.ts';

interface ModernizationReportData {
  generatedAt: string;
  applicationName: string;
  targetPlatform: string;
  beforeArchitecture: {
    style: string;
    entryPoint: string;
    couplings: number;
  };
  afterArchitecture: {
    style: string;
    gatewayHost: string | null;
    readyForRemoteExecution: boolean;
    extractedModules: number;
    remoteModules: number;
  };
  modules: ModuleAnalysis[];
  dependencyReductionPct: number;
  performanceObservations: Array<{
    mode: string;
    totalCalls: number;
    successes: number;
    errors: number;
    avgLatencyMs: number;
    minLatencyMs: number;
    maxLatencyMs: number;
  }>;
  latestAiAdvisory: AiAdvisorAnalysis | null;
}

interface ReportPageProps {
  token: string;
}

export function ReportPage({ token }: ReportPageProps) {
  const [report, setReport] = useState<ModernizationReportData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<ModernizationReportData>('/api/reports/modernization', {
        token,
      });
      setReport(res);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const exportJson = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `monoshift-modernization-report.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportMarkdown = () => {
    if (!report) return;
    const md = [
      `# MonoShift AI — CoreBiz Modernization Report`,
      `Generated: ${report.generatedAt}`,
      ``,
      `## Before & After Architecture`,
      `- **Before**: ${report.beforeArchitecture.style} (\`${report.beforeArchitecture.entryPoint}\`)`,
      `- **After**: ${report.afterArchitecture.style}`,
      `- **Extracted Modules**: ${report.afterArchitecture.extractedModules} / ${report.modules.length}`,
      `- **Remote Modules**: ${report.afterArchitecture.remoteModules}`,
      `- **Dependency Reduction**: ${report.dependencyReductionPct}%`,
      ``,
      `## Modules`,
      ...report.modules.map(
        (m) =>
          `- **${m.moduleName}** (${m.domain}): Extracted=${m.extracted}, Mode=${m.executionMode}, Coupling=${m.couplingScore}`
      ),
      ``,
      `## Performance Observations`,
      ...report.performanceObservations.map(
        (p) =>
          `- **${p.mode}**: ${p.totalCalls} calls, ${p.successes} succeeded, avg ${p.avgLatencyMs}ms`
      ),
    ].join('\n');

    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `monoshift-modernization-report.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading && !report) {
    return <div className="h-96 rounded-xl border border-slate-200 bg-white animate-pulse" />;
  }

  if (!report) return null;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-700">Executive Summary</p>
          <h2 className="mt-1 font-display text-2xl font-bold text-slate-950">
            CoreBiz Modernization Report
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Generated {new Date(report.generatedAt).toLocaleString()} · Target: {report.targetPlatform}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={exportMarkdown}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Export Markdown</span>
          </button>
          <button
            type="button"
            onClick={exportJson}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-700 text-white text-xs font-semibold hover:bg-indigo-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      {/* Before & After Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <p className="text-xs font-medium text-slate-500">Before Architecture</p>
          <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
            {report.beforeArchitecture.style}
          </h3>
          <p className="mt-2 font-mono text-xs text-slate-600">
            Entry: {report.beforeArchitecture.entryPoint}
          </p>
          <p className="mt-2 text-sm text-slate-600">
            All billing, inventory, and notification operations executed inside one coupled module
            graph ({report.beforeArchitecture.couplings} direct couplings).
          </p>
        </div>

        <div className="rounded-xl border border-indigo-200 bg-white p-6">
          <p className="text-xs font-medium text-indigo-700">After Architecture</p>
          <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
            {report.afterArchitecture.style}
          </h3>
          <p className="mt-2 font-mono text-xs text-slate-600">
            Gateway: {report.afterArchitecture.gatewayHost ?? 'Local In-Process (Remote Pending)'}
          </p>
          <p className="mt-2 text-sm text-slate-600 tabular-nums">
            {report.afterArchitecture.extractedModules} of {report.modules.length} modules extracted ·{' '}
            {report.dependencyReductionPct}% dependency reduction.
          </p>
        </div>
      </div>

      {/* Extracted Modules & Modes */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Extracted Modules &amp; Execution Modes
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#FAF9F7] text-xs text-slate-500">
                <th className="py-3 px-6">Module</th>
                <th className="py-3 px-4">Domain</th>
                <th className="py-3 px-4">Extraction State</th>
                <th className="py-3 px-4">GraftConfig Mode</th>
                <th className="py-3 px-6 text-right">Coupling Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.modules.map((m) => (
                <tr key={m.moduleName}>
                  <td className="py-3 px-6 font-medium text-slate-900">{m.moduleName}</td>
                  <td className="py-3 px-4 text-slate-600">{m.domain}</td>
                  <td className="py-3 px-4 text-xs">
                    {m.extracted ? 'Extracted' : 'Monolith-Bound'}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-indigo-700">{m.executionMode}</td>
                  <td className="py-3 px-6 text-right font-mono text-xs tabular-nums">
                    {m.couplingScore}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Performance Observations */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Measured Performance Observations
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#FAF9F7] text-xs text-slate-500">
                <th className="py-3 px-6">Execution Mode</th>
                <th className="py-3 px-4 text-right">Total Calls</th>
                <th className="py-3 px-4 text-right">Successes</th>
                <th className="py-3 px-4 text-right">Errors</th>
                <th className="py-3 px-6 text-right">Avg / Min / Max (ms)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.performanceObservations.map((row) => (
                <tr key={row.mode}>
                  <td className="py-3 px-6 font-mono text-xs font-semibold text-slate-900">
                    {row.mode}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                    {row.totalCalls}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-emerald-700 tabular-nums">
                    {row.successes}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-red-700 tabular-nums">
                    {row.errors}
                  </td>
                  <td className="py-3 px-6 text-right font-mono text-xs tabular-nums">
                    {row.avgLatencyMs} / {row.minLatencyMs} / {row.maxLatencyMs} ms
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

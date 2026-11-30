import { Background, Controls, MarkerType, ReactFlow, type Edge, type Node } from '@xyflow/react';
import { ArrowRight, CheckCircle2, Layers } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../api.ts';
import type { ModuleAnalysis, ModuleName, MonolithAnalysisReport, WorkspaceView } from '../types.ts';

interface AnalyzerPageProps {
  token: string;
  onNavigate: (view: WorkspaceView) => void;
  onConfigChanged: () => void;
}

export function AnalyzerPage({ token, onNavigate, onConfigChanged }: AnalyzerPageProps) {
  const [report, setReport] = useState<MonolithAnalysisReport | null>(null);
  const [selectedModule, setSelectedModule] = useState<ModuleName>('NotificationModule');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAnalysis = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<MonolithAnalysisReport>('/api/analyzer/structure', { token });
      setReport(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load monolith analysis.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadAnalysis();
  }, [loadAnalysis]);

  const toggleExtraction = async (mod: ModuleAnalysis) => {
    setSaving(mod.moduleName);
    try {
      await apiRequest('/api/graft/config', {
        method: 'POST',
        token,
        body: {
          moduleName: mod.moduleName,
          extracted: !mod.extracted,
        },
      });
      await loadAnalysis();
      onConfigChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update module extraction state.');
    } finally {
      setSaving(null);
    }
  };

  const { nodes, edges } = useMemo(() => {
    if (!report) return { nodes: [] as Node[], edges: [] as Edge[] };

    const rfNodes: Node[] = [
      {
        id: 'CoreBizMonolith',
        position: { x: 260, y: 20 },
        data: {
          label: 'CoreBizMonolith (processOrder)',
        },
        style: {
          background: '#0F172A',
          color: '#FFFFFF',
          borderRadius: 10,
          padding: '10px 16px',
          fontWeight: 600,
          fontSize: 12,
          border: '1px solid #1E293B',
          width: 240,
          textAlign: 'center',
        },
      },
    ];

    const positions: Record<ModuleName, { x: number; y: number }> = {
      NotificationModule: { x: 20, y: 155 },
      BillingModule: { x: 270, y: 155 },
      InventoryModule: { x: 520, y: 155 },
    };

    const dbPositions: Record<string, { x: number; y: number }> = {
      'SQLite:notifications': { x: 20, y: 290 },
      'SQLite:invoices': { x: 270, y: 290 },
      'SQLite:inventory_items': { x: 520, y: 290 },
    };

    for (const mod of report.modules) {
      const pos = positions[mod.moduleName];
      const isSelected = mod.moduleName === selectedModule;
      rfNodes.push({
        id: mod.moduleName,
        position: pos,
        data: {
          label: `${mod.moduleName}\n${mod.extracted ? 'Extracted' : 'Monolith-Bound'} · Coupling ${mod.couplingScore}`,
        },
        style: {
          background: isSelected ? '#EEF2FF' : '#FFFFFF',
          color: '#0F172A',
          borderRadius: 10,
          padding: '10px 12px',
          fontWeight: 600,
          fontSize: 12,
          border: isSelected ? '2px solid #4338CA' : '1px solid #CBD5E1',
          width: 210,
          textAlign: 'center',
          whiteSpace: 'pre-line',
        },
      });
    }

    for (const [dbId, pos] of Object.entries(dbPositions)) {
      rfNodes.push({
        id: dbId,
        position: pos,
        data: { label: dbId },
        style: {
          background: '#FAF9F7',
          color: '#475569',
          borderRadius: 8,
          padding: '8px 12px',
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 11,
          border: '1px dashed #94A3B8',
          width: 210,
          textAlign: 'center',
        },
      });
    }

    const rfEdges: Edge[] = report.edges.map((e) => {
      const targetMod = report.modules.find((m) => m.moduleName === e.target);
      const isExtracted = targetMod?.extracted ?? false;
      return {
        id: e.id,
        source: e.source,
        target: e.target,
        label: e.relationship,
        animated: isExtracted,
        markerEnd: { type: MarkerType.ArrowClosed, color: isExtracted ? '#4338CA' : '#64748B' },
        style: {
          stroke: isExtracted ? '#4338CA' : '#64748B',
          strokeWidth: e.couplingWeight > 0.6 ? 2.5 : 1.5,
        },
        labelStyle: { fontSize: 10, fill: '#475569' },
      };
    });

    return { nodes: rfNodes, edges: rfEdges };
  }, [report, selectedModule]);

  if (loading && !report) {
    return <div className="h-96 rounded-xl border border-slate-200 bg-white animate-pulse" />;
  }

  if (error || !report) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-6 text-sm text-red-700">
        {error || 'Unable to analyze CoreBiz.'}
      </div>
    );
  }

  const activeModule = report.modules.find((m) => m.moduleName === selectedModule) ?? report.modules[0];

  return (
    <div className="space-y-6">
      {/* Header Summary Strip */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-700">Static Structure &amp; Coupling Analysis</p>
          <h2 className="mt-1 font-display text-xl font-bold text-slate-950">
            {report.applicationName} Monolith Dependency Map
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Entry point <span className="font-mono text-xs text-slate-800">{report.monolithEntry}</span> ·{' '}
            Average coupling score <span className="font-mono text-slate-900 tabular-nums">{report.averageCouplingScore}</span> ·{' '}
            Dependency reduction <span className="font-mono text-indigo-700 tabular-nums">{report.dependencyReductionPct}%</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('visualizer')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-800 hover:bg-slate-50 shrink-0"
        >
          <span>Open Full Before/After Visualizer</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Interactive Dependency Graph + Module Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Interactive Dependency Graph
              </h3>
              <p className="text-xs text-slate-500">
                Click any module node to inspect coupling metrics and extraction priority
              </p>
            </div>
          </div>
          <div className="h-[380px] bg-[#FAF9F7]">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              fitView
              onNodeClick={(_event, node) => {
                if (
                  node.id === 'BillingModule' ||
                  node.id === 'InventoryModule' ||
                  node.id === 'NotificationModule'
                ) {
                  setSelectedModule(node.id);
                }
              }}
            >
              <Background color="#CBD5E1" gap={20} />
              <Controls />
            </ReactFlow>
          </div>
        </div>

        {/* Selected Module Detail & Extraction Priority */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-indigo-700">
                Priority #{activeModule.extractionPriority} · {activeModule.priorityLabel}
              </span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                Coupling {activeModule.couplingScore}
              </span>
            </div>
            <h3 className="mt-2 font-display text-xl font-bold text-slate-950">
              {activeModule.moduleName}
            </h3>
            <p className="mt-1 text-xs font-mono text-slate-500">{activeModule.sourcePath}</p>

            <p className="mt-4 text-sm text-slate-600 leading-relaxed">
              {activeModule.rationale}
            </p>

            <div className="mt-5 pt-4 border-t border-slate-100 space-y-2.5 text-xs">
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">SQLite Tables</span>
                <span className="font-mono text-slate-900">{activeModule.dependencies.tables.join(', ')}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Inbound Callers</span>
                <span className="font-mono text-slate-900">{activeModule.dependencies.inboundCallers.join(', ')}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Public Static Methods</span>
                <span className="font-mono text-slate-900 tabular-nums">{activeModule.methods.length}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Current Execution Mode</span>
                <span className="font-mono text-indigo-700">{activeModule.executionMode}</span>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={saving === activeModule.moduleName}
              onClick={() => void toggleExtraction(activeModule)}
              className={`flex-1 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors ${
                activeModule.extracted
                  ? 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                  : 'bg-indigo-700 text-white hover:bg-indigo-800'
              }`}
            >
              {saving === activeModule.moduleName
                ? 'Updating...'
                : activeModule.extracted
                ? 'Mark Monolith-Bound'
                : 'Extract Module Boundary'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate(`module:${activeModule.moduleName}` as WorkspaceView)}
              className="px-4 py-2.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              Open Workspace
            </button>
          </div>
        </div>
      </div>

      {/* Extraction Priority Queue */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Recommended Extraction Sequence
          </h3>
          <p className="text-xs text-slate-500">
            Ordered from lowest coupling risk to highest transactional contention
          </p>
        </div>

        <div className="divide-y divide-slate-100">
          {report.modules.map((mod) => (
            <div
              key={mod.moduleName}
              className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 cursor-pointer"
              onClick={() => setSelectedModule(mod.moduleName)}
            >
              <div className="space-y-1 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-indigo-700">
                    Phase {mod.extractionPriority}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{mod.priorityLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Coupling Score: {mod.couplingScore}</span>
                </div>
                <p className="font-display text-base font-bold text-slate-900">{mod.moduleName}</p>
                <p className="text-sm text-slate-600">{mod.rationale}</p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                  {mod.extracted ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                      <span>Extracted</span>
                    </>
                  ) : (
                    <>
                      <Layers className="h-4 w-4 text-slate-400" />
                      <span>Coupled</span>
                    </>
                  )}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void toggleExtraction(mod);
                  }}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  {mod.extracted ? 'Revert' : 'Extract'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

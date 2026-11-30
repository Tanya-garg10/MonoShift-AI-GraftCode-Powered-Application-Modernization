import { Background, Controls, MarkerType, ReactFlow, type Edge, type Node } from '@xyflow/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../api.ts';
import type { GraftConfigSnapshot, ModuleName } from '../types.ts';

interface VisualizerPageProps {
  token: string;
}

export function VisualizerPage({ token }: VisualizerPageProps) {
  const [viewMode, setViewMode] = useState<'after' | 'before'>('after');
  const [graft, setGraft] = useState<GraftConfigSnapshot | null>(null);
  const [selectedNodeInfo, setSelectedNodeInfo] = useState<{
    title: string;
    subtitle: string;
    details: string;
  }>({
    title: 'GraftConfig Router',
    subtitle: 'Configuration-driven local/remote switch',
    details:
      'GraftConfig.host controls whether business method calls stay in-process or traverse GraftCode Gateway over Hypertube without rewriting module code.',
  });

  const loadGraft = useCallback(async () => {
    try {
      const res = await apiRequest<GraftConfigSnapshot>('/api/graft/status', { token });
      setGraft(res);
    } catch {
      // handled gracefully
    }
  }, [token]);

  useEffect(() => {
    void loadGraft();
  }, [loadGraft]);

  const { nodes, edges } = useMemo(() => {
    const modules = graft?.modules ?? [
      { moduleName: 'BillingModule' as ModuleName, extracted: true, executionMode: 'local' as const },
      { moduleName: 'InventoryModule' as ModuleName, extracted: false, executionMode: 'local' as const },
      { moduleName: 'NotificationModule' as ModuleName, extracted: true, executionMode: 'local' as const },
    ];

    if (viewMode === 'before') {
      const beforeNodes: Node[] = [
        {
          id: 'corebiz-monolith',
          position: { x: 250, y: 30 },
          data: { label: 'CoreBiz Monolith\n(Single Process & Shared Transaction)' },
          style: {
            background: '#0F172A',
            color: '#FFFFFF',
            borderRadius: 12,
            padding: '14px 18px',
            fontWeight: 700,
            fontSize: 12,
            width: 260,
            textAlign: 'center',
            whiteSpace: 'pre-line',
          },
        },
        {
          id: 'BillingModule',
          position: { x: 20, y: 190 },
          data: { label: 'BillingModule\nTightly Coupled Direct Import' },
          style: {
            background: '#FFFFFF',
            border: '1px solid #CBD5E1',
            borderRadius: 10,
            padding: '12px',
            fontSize: 12,
            fontWeight: 600,
            width: 210,
            textAlign: 'center',
            whiteSpace: 'pre-line',
          },
        },
        {
          id: 'InventoryModule',
          position: { x: 275, y: 190 },
          data: { label: 'InventoryModule\nTightly Coupled Direct Import' },
          style: {
            background: '#FFFFFF',
            border: '1px solid #CBD5E1',
            borderRadius: 10,
            padding: '12px',
            fontSize: 12,
            fontWeight: 600,
            width: 210,
            textAlign: 'center',
            whiteSpace: 'pre-line',
          },
        },
        {
          id: 'NotificationModule',
          position: { x: 530, y: 190 },
          data: { label: 'NotificationModule\nTightly Coupled Direct Import' },
          style: {
            background: '#FFFFFF',
            border: '1px solid #CBD5E1',
            borderRadius: 10,
            padding: '12px',
            fontSize: 12,
            fontWeight: 600,
            width: 210,
            textAlign: 'center',
            whiteSpace: 'pre-line',
          },
        },
      ];

      const beforeEdges: Edge[] = [
        {
          id: 'b-1',
          source: 'corebiz-monolith',
          target: 'BillingModule',
          label: 'Direct In-Memory Call',
          markerEnd: { type: MarkerType.ArrowClosed, color: '#64748B' },
          style: { stroke: '#64748B', strokeWidth: 2 },
        },
        {
          id: 'b-2',
          source: 'corebiz-monolith',
          target: 'InventoryModule',
          label: 'Direct In-Memory Call',
          markerEnd: { type: MarkerType.ArrowClosed, color: '#64748B' },
          style: { stroke: '#64748B', strokeWidth: 2 },
        },
        {
          id: 'b-3',
          source: 'corebiz-monolith',
          target: 'NotificationModule',
          label: 'Direct In-Memory Call',
          markerEnd: { type: MarkerType.ArrowClosed, color: '#64748B' },
          style: { stroke: '#64748B', strokeWidth: 2 },
        },
      ];

      return { nodes: beforeNodes, edges: beforeEdges };
    }

    const afterNodes: Node[] = [
      {
        id: 'core-app',
        position: { x: 20, y: 140 },
        data: { label: 'Core Application\n(Caller / ExecutionRouter)' },
        style: {
          background: '#0F172A',
          color: '#FFFFFF',
          borderRadius: 12,
          padding: '12px 14px',
          fontWeight: 700,
          fontSize: 12,
          width: 190,
          textAlign: 'center',
          whiteSpace: 'pre-line',
        },
      },
      {
        id: 'graft-config',
        position: { x: 265, y: 140 },
        data: {
          label: `GraftConfig\nDefault: ${graft?.defaultMode ?? 'local'}`,
        },
        style: {
          background: '#EEF2FF',
          color: '#312E81',
          border: '2px solid #4338CA',
          borderRadius: 12,
          padding: '12px 14px',
          fontWeight: 700,
          fontSize: 12,
          width: 185,
          textAlign: 'center',
          whiteSpace: 'pre-line',
        },
      },
      {
        id: 'graft-gateway',
        position: { x: 505, y: 140 },
        data: {
          label: `GraftCode Gateway (gg)\n${graft?.readyForRemoteExecution ? 'Configured' : 'Remote Pending'}`,
        },
        style: {
          background: graft?.readyForRemoteExecution ? '#EFF6FF' : '#FFFBEB',
          color: '#0F172A',
          border: graft?.readyForRemoteExecution ? '2px solid #2563EB' : '2px dashed #D97706',
          borderRadius: 12,
          padding: '12px 14px',
          fontWeight: 700,
          fontSize: 12,
          width: 210,
          textAlign: 'center',
          whiteSpace: 'pre-line',
        },
      },
    ];

    const yPositions: Record<ModuleName, number> = {
      BillingModule: 20,
      InventoryModule: 140,
      NotificationModule: 260,
    };

    const afterEdges: Edge[] = [
      {
        id: 'a-app-cfg',
        source: 'core-app',
        target: 'graft-config',
        label: 'Same Signature',
        animated: true,
        markerEnd: { type: MarkerType.ArrowClosed, color: '#4338CA' },
        style: { stroke: '#4338CA', strokeWidth: 2 },
      },
      {
        id: 'a-cfg-gw',
        source: 'graft-config',
        target: 'graft-gateway',
        label: 'Hypertube / @graft/*',
        animated: true,
        markerEnd: { type: MarkerType.ArrowClosed, color: '#2563EB' },
        style: { stroke: '#2563EB', strokeWidth: 2 },
      },
    ];

    for (const mod of modules) {
      const isRemote = mod.executionMode === 'remote';
      afterNodes.push({
        id: mod.moduleName,
        position: { x: 775, y: yPositions[mod.moduleName] },
        data: {
          label: `${mod.moduleName}\nMode: ${mod.executionMode} · ${mod.extracted ? 'Extracted' : 'Monolith'}`,
        },
        style: {
          background: '#FFFFFF',
          color: '#0F172A',
          border: isRemote ? '2px solid #6D28D9' : '1px solid #CBD5E1',
          borderRadius: 10,
          padding: '10px 12px',
          fontWeight: 600,
          fontSize: 12,
          width: 215,
          textAlign: 'center',
          whiteSpace: 'pre-line',
        },
      });

      afterEdges.push({
        id: `a-route-${mod.moduleName}`,
        source: isRemote ? 'graft-gateway' : 'graft-config',
        target: mod.moduleName,
        label: isRemote ? 'Remote Service' : 'Local In-Process',
        animated: true,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: isRemote ? '#6D28D9' : '#4338CA',
        },
        style: {
          stroke: isRemote ? '#6D28D9' : '#4338CA',
          strokeWidth: 2,
          strokeDasharray: isRemote ? undefined : '5 4',
        },
      });
    }

    return { nodes: afterNodes, edges: afterEdges };
  }, [graft, viewMode]);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-700">Interactive Topology</p>
          <h2 className="mt-1 font-display text-xl font-bold text-slate-950">
            Before &amp; After Architecture Visualizer
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Compare the original CoreBiz monolith against GraftConfig-routed independent services.
          </p>
        </div>

        <div className="p-1 rounded-lg bg-slate-100 flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('before')}
            className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors ${
              viewMode === 'before'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Before: Monolith
          </button>
          <button
            type="button"
            onClick={() => setViewMode('after')}
            className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors ${
              viewMode === 'after'
                ? 'bg-indigo-700 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            After: GraftCode Services
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="h-[460px] bg-[#FAF9F7]">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              fitView
              onNodeClick={(_e, node) => {
                if (node.id === 'graft-gateway') {
                  setSelectedNodeInfo({
                    title: 'GraftCode Gateway (gg)',
                    subtitle: graft?.readyForRemoteExecution ? 'Configured' : 'Pending Credentials',
                    details:
                      graft?.readyForRemoteExecution
                        ? `Connected to ${graft.host} using ${graft.packageName}.`
                        : 'Configure GC_PROJECT_KEY, GRAFT_GATEWAY_URL, and an @graft/* package in GraftCode Center to route remote calls.',
                  });
                } else if (node.id === 'graft-config') {
                  setSelectedNodeInfo({
                    title: 'GraftConfig Execution Switch',
                    subtitle: `Default Mode: ${graft?.defaultMode ?? 'local'}`,
                    details:
                      'Controls local in-memory execution vs remote WebSocket execution without modifying business method calls.',
                  });
                } else {
                  setSelectedNodeInfo({
                    title: node.id,
                    subtitle: viewMode === 'before' ? 'Monolith Component' : 'Extracted Service Boundary',
                    details:
                      'Exposes public static async methods discovered by GraftCode Gateway with preserved TypeScript contracts.',
                  });
                }
              }}
            >
              <Background color="#CBD5E1" gap={20} />
              <Controls />
            </ReactFlow>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-indigo-700">Node Inspector</p>
            <h3 className="mt-2 font-display text-lg font-bold text-slate-950">
              {selectedNodeInfo.title}
            </h3>
            <p className="mt-1 text-xs font-mono text-slate-500">{selectedNodeInfo.subtitle}</p>
            <p className="mt-4 text-sm text-slate-600 leading-relaxed">{selectedNodeInfo.details}</p>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
            <p className="font-semibold text-slate-900">Active Module Modes</p>
            {(graft?.modules ?? []).map((m) => (
              <div key={m.moduleName} className="flex items-center justify-between">
                <span>{m.moduleName}</span>
                <span className="font-mono text-indigo-700">{m.executionMode}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

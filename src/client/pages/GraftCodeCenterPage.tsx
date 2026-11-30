import { AlertCircle, CheckCircle2, Play, RefreshCw, ShieldCheck, Wifi, WifiOff } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../api.ts';
import type { ExecutionMode, ExecutionResponse, GraftConfigSnapshot, ModuleName } from '../types.ts';

interface GatewayTestResult {
  connected: boolean;
  gatewayHost: string | null;
  hasProjectKey: boolean;
  installedPackages: string[];
  latencyMs: number | null;
  error: string | null;
  checkedAt: string;
}

interface GraftCodeCenterPageProps {
  token: string;
  onConfigChanged: () => void;
}

export function GraftCodeCenterPage({ token, onConfigChanged }: GraftCodeCenterPageProps) {
  const [status, setStatus] = useState<GraftConfigSnapshot | null>(null);
  const [gatewayInput, setGatewayInput] = useState('');
  const [packageInput, setPackageInput] = useState('');
  const [connTest, setConnTest] = useState<GatewayTestResult | null>(null);
  const [testInvokeResult, setTestInvokeResult] = useState<{
    local: ExecutionResponse;
    remote: ExecutionResponse;
    parityVerified: boolean | null;
    parityNote: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [invoking, setInvoking] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<GraftConfigSnapshot>('/api/graft/status', { token });
      setStatus(res);
      setGatewayInput(res.host ?? '');
      setPackageInput(res.packageName ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load GraftCode configuration.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleSaveConfig = async () => {
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const updated = await apiRequest<GraftConfigSnapshot>('/api/graft/config', {
        method: 'POST',
        token,
        body: {
          gatewayUrl: gatewayInput.trim() || null,
          packageName: packageInput.trim() || null,
        },
      });
      setStatus(updated);
      setFeedback('GraftConfig runtime settings saved to SQLite.');
      onConfigChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update GraftConfig.');
    } finally {
      setSaving(false);
    }
  };

  const handleModuleModeChange = async (moduleName: ModuleName, mode: ExecutionMode) => {
    setError(null);
    try {
      const updated = await apiRequest<GraftConfigSnapshot>('/api/graft/config', {
        method: 'POST',
        token,
        body: { moduleName, executionMode: mode },
      });
      setStatus(updated);
      onConfigChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to switch module execution mode.');
    }
  };

  const handleDefaultModeChange = async (defaultMode: ExecutionMode) => {
    setError(null);
    try {
      const updated = await apiRequest<GraftConfigSnapshot>('/api/graft/config', {
        method: 'POST',
        token,
        body: { defaultMode },
      });
      setStatus(updated);
      onConfigChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to switch default GraftConfig mode.');
    }
  };

  const handleTestConnection = async () => {
    setTestingConn(true);
    setError(null);
    try {
      const res = await apiRequest<GatewayTestResult>('/api/graft/test-connection', {
        method: 'POST',
        token,
      });
      setConnTest(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gateway connection check failed.');
    } finally {
      setTestingConn(false);
    }
  };

  const handleRunVerificationCall = async () => {
    setInvoking(true);
    setError(null);
    try {
      const res = await apiRequest<{
        local: ExecutionResponse;
        remote: ExecutionResponse;
        parityVerified: boolean | null;
        parityNote: string;
      }>('/api/execute/compare', {
        method: 'POST',
        token,
        body: {
          moduleName: 'BillingModule',
          methodName: 'calculateTax',
          args: [2400, 'US-CA'],
        },
      });
      setTestInvokeResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification invocation failed.');
    } finally {
      setInvoking(false);
    }
  };

  if (loading && !status) {
    return <div className="h-96 rounded-xl border border-slate-200 bg-white animate-pulse" />;
  }

  if (!status) return null;

  return (
    <div className="space-y-6">
      {/* Top Status Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-700">
            Official GraftCode Gateway &amp; GraftConfig Control Plane
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-slate-950">
            GraftCode Integration Center
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Configure local vs remote execution via `GraftConfig`, inspect installed `@graft/*`
            packages, and verify real Gateway reachability without exposing `GC_PROJECT_KEY`.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={testingConn}
            onClick={() => void handleTestConnection()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
          >
            {testingConn ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Wifi className="h-3.5 w-3.5" />}
            <span>{testingConn ? 'Testing Handshake...' : 'Test Gateway Connection'}</span>
          </button>
          <button
            type="button"
            disabled={invoking}
            onClick={() => void handleRunVerificationCall()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-700 text-white text-xs font-semibold hover:bg-indigo-800 disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{invoking ? 'Invoking...' : 'Verify Local vs Remote'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          {feedback}
        </div>
      )}

      {/* Status Matrix (4 items) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">GC_PROJECT_KEY (Server Env)</p>
          <div className="mt-2 flex items-center gap-2">
            {status.hasProjectKey ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            ) : (
              <AlertCircle className="h-4 w-4 text-amber-600" />
            )}
            <span className="font-display text-base font-bold text-slate-900">
              {status.hasProjectKey ? 'Configured (Hidden)' : 'Pending Secret'}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">Never sent to browser</p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">GraftConfig.host</p>
          <div className="mt-2 flex items-center gap-2">
            {status.hostConfigured ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            ) : (
              <WifiOff className="h-4 w-4 text-slate-400" />
            )}
            <span className="font-mono text-xs font-semibold text-slate-900 truncate">
              {status.host ?? 'Not configured'}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">Hypertube WebSocket endpoint</p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Installed @graft/* Package</p>
          <p className="mt-2 font-mono text-xs font-semibold text-slate-900 truncate">
            {status.installedGraftPackages.length > 0
              ? status.installedGraftPackages.join(', ')
              : 'None detected in node_modules'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Generated from GraftCode Vision</p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Remote Execution Readiness</p>
          <p
            className={`mt-2 font-display text-base font-bold ${
              status.readyForRemoteExecution ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {status.readyForRemoteExecution ? 'Ready for Remote' : 'Pending Integration'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Local execution always active</p>
        </div>
      </div>

      {/* Missing Requirements Honest Notice */}
      {!status.readyForRemoteExecution && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-5">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-amber-950">
                Remote GraftCode Execution Is Pending Configuration
              </h3>
              <p className="mt-1 text-xs text-amber-900">
                MonoShift AI never simulates successful remote calls when GraftCode Gateway
                credentials or generated dependencies are absent. Complete these requirements to
                enable live remote execution:
              </p>
              <ul className="mt-2 list-disc list-inside space-y-1 text-xs text-amber-900">
                {status.missingRequirements.map((req) => (
                  <li key={req}>{req}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Connection Test Result & Verification Invocation Result */}
      {(connTest || testInvokeResult) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {connTest && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Real Gateway Handshake Result
                </h3>
                <span
                  className={`text-xs font-semibold ${
                    connTest.connected ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {connTest.connected ? 'Connected' : 'Unreachable / Unconfigured'}
                </span>
              </div>
              <div className="text-xs space-y-1.5 text-slate-600">
                <p>
                  Endpoint: <span className="font-mono text-slate-900">{connTest.gatewayHost ?? 'None'}</span>
                </p>
                <p>
                  Latency:{' '}
                  <span className="font-mono text-slate-900 tabular-nums">
                    {connTest.latencyMs !== null ? `${connTest.latencyMs} ms` : 'N/A'}
                  </span>
                </p>
                {connTest.error && <p className="text-red-700">{connTest.error}</p>}
              </div>
            </div>
          )}

          {testInvokeResult && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  BillingModule.calculateTax(2400, &quot;US-CA&quot;) Comparison
                </h3>
                <span className="font-mono text-xs text-slate-600">
                  {testInvokeResult.parityVerified === true
                    ? 'Parity Verified'
                    : 'Remote Pending'}
                </span>
              </div>
              <p className="text-xs text-slate-600">{testInvokeResult.parityNote}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-slate-200 bg-[#FAF9F7] p-3">
                  <p className="font-semibold text-slate-900">
                    Local ({testInvokeResult.local.meta.durationMs} ms)
                  </p>
                  <pre className="mt-1.5 font-mono text-[11px] text-slate-700 overflow-x-auto">
                    {JSON.stringify(testInvokeResult.local.result, null, 2)}
                  </pre>
                </div>
                <div className="rounded-lg border border-slate-200 bg-[#FAF9F7] p-3">
                  <p className="font-semibold text-slate-900">
                    Remote ({testInvokeResult.remote.meta.durationMs} ms)
                  </p>
                  <p className="mt-1.5 text-red-700">
                    {testInvokeResult.remote.ok
                      ? JSON.stringify(testInvokeResult.remote.result, null, 2)
                      : testInvokeResult.remote.error}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* GraftConfig Controls + Per-Module Mode Switcher */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              GraftConfig Execution Routing
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Switch execution mode without modifying business module code
            </p>
          </div>

          <div className="flex items-center justify-between py-3 border-y border-slate-100">
            <div>
              <p className="text-sm font-medium text-slate-900">Default GraftConfig Mode</p>
              <p className="text-xs text-slate-500">Global fallback mode</p>
            </div>
            <div className="p-1 rounded-lg bg-slate-100 flex items-center gap-1">
              <button
                type="button"
                onClick={() => void handleDefaultModeChange('local')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                  status.defaultMode === 'local' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Local
              </button>
              <button
                type="button"
                onClick={() => void handleDefaultModeChange('remote')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                  status.defaultMode === 'remote' ? 'bg-indigo-700 text-white shadow-sm' : 'text-slate-600'
                }`}
              >
                Remote
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {status.modules.map((mod) => (
              <div
                key={mod.moduleName}
                className="flex items-center justify-between py-2 border-b border-slate-100 last:border-b-0"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">{mod.moduleName}</p>
                  <p className="text-xs text-slate-500">
                    {mod.extracted ? 'Extracted' : 'Monolith'} · Priority {mod.extractionPriority}
                  </p>
                </div>
                <div className="p-1 rounded-lg bg-slate-100 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleModuleModeChange(mod.moduleName, 'local')}
                    className={`px-3 py-1 rounded-md text-xs font-medium ${
                      mod.executionMode === 'local'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    Local
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleModuleModeChange(mod.moduleName, 'remote')}
                    className={`px-3 py-1 rounded-md text-xs font-medium ${
                      mod.executionMode === 'remote'
                        ? 'bg-indigo-700 text-white shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    Remote
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Gateway WebSocket Endpoint (`GraftConfig.host`)
              </label>
              <input
                type="text"
                value={gatewayInput}
                onChange={(e) => setGatewayInput(e.target.value)}
                placeholder="wss://your-gateway-host/ws"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Generated Graft Package Name (`@graft/*`)
              </label>
              <input
                type="text"
                value={packageInput}
                onChange={(e) => setPackageInput(e.target.value)}
                placeholder="@graft/corebiz-service"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveConfig()}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save GraftConfig Endpoint'}
            </button>
          </div>
        </div>

        {/* Official Integration Workflow & Secure Env Guide */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="h-5 w-5 text-indigo-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Official GraftCode Integration Workflow
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Keep `GC_PROJECT_KEY` strictly in server environment variables
              </p>
            </div>
          </div>

          <div className="space-y-4 text-xs text-slate-700">
            <div>
              <p className="font-semibold text-slate-900">1. Configure Server Environment</p>
              <pre className="mt-1.5 rounded-lg bg-slate-900 text-slate-100 p-3 font-mono text-[11px] overflow-x-auto">
{`# Server-side .env only (never expose to client bundle)
GC_PROJECT_KEY="<your-graftcode-vision-jwt>"
GRAFT_GATEWAY_URL="wss://your-gateway-host/ws"
GRAFT_CONFIG_MODE="remote"`}
              </pre>
            </div>

            <div>
              <p className="font-semibold text-slate-900">
                2. Host CoreBiz Modules via GraftCode Gateway (`gg`)
              </p>
              <pre className="mt-1.5 rounded-lg bg-slate-900 text-slate-100 p-3 font-mono text-[11px] overflow-x-auto">
{`gg ./src/modules/billing/BillingModule.ts --port 80`}
              </pre>
            </div>

            <div>
              <p className="font-semibold text-slate-900">
                3. Install Generated `@graft/*` Package &amp; Bind `GraftConfig`
              </p>
              <pre className="mt-1.5 rounded-lg bg-slate-900 text-slate-100 p-3 font-mono text-[11px] overflow-x-auto">
{`npm install --registry https://grft.dev/<registry-key> @graft/<your-module>

// Executed server-side in RemoteGraftExecutionAdapter:
import { BillingModule, GraftConfig } from "@graft/<your-module>";
GraftConfig.host = process.env.GRAFT_GATEWAY_URL;
GraftConfig.stateless = true;
const tax = await BillingModule.calculateTax(2400, "US-CA");`}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

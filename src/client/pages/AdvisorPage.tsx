import { AlertCircle, Info, Send, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiRequest } from '../api.ts';
import type { AiAdvisorAnalysis } from '../types.ts';

interface AdvisorPageProps {
  token: string;
}

export function AdvisorPage({ token }: AdvisorPageProps) {
  const [reports, setReports] = useState<AiAdvisorAnalysis[]>([]);
  const [activeReport, setActiveReport] = useState<AiAdvisorAnalysis | null>(null);
  const [focusArea, setFocusArea] = useState('');
  const [question, setQuestion] = useState('');
  const [qaAnswer, setQaAnswer] = useState<{ answer: string; modelUsed: string } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    try {
      const res = await apiRequest<{ reports?: AiAdvisorAnalysis[] }>('/api/advisor/reports', {
        token,
      });
      const safeReports = Array.isArray(res?.reports) ? res.reports : [];
      setReports(safeReports);
      if (safeReports.length > 0) {
        setActiveReport((prev) => prev ?? safeReports[0]);
      }
    } catch {
      setReports([]);
    }
  }, [token]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleGenerateAnalysis = async () => {
    setAnalyzing(true);
    setError(null);
    try {
      const res = await apiRequest<AiAdvisorAnalysis>('/api/advisor/analyze', {
        method: 'POST',
        token,
        body: { focusArea: focusArea.trim() || undefined },
      });
      setActiveReport(res);
      await loadReports();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAsk = async (e: FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    setAsking(true);
    setError(null);
    try {
      const res = await apiRequest<{ answer: string; modelUsed: string }>('/api/advisor/ask', {
        method: 'POST',
        token,
        body: { question },
      });
      setQaAnswer(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to query AI Advisor.');
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Advisory Boundary Notice */}
      <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-5 flex items-start gap-3">
        <Info className="h-5 w-5 text-indigo-700 shrink-0 mt-0.5" />
        <div className="text-xs text-indigo-950">
          <p className="font-semibold">
            Advisory Guidance vs. Live Code Execution
          </p>
          <p className="mt-1 text-indigo-900">
            Recommendations below are generated server-side via Gemini (`gemini-4-hydrogen`) from
            your CoreBiz dependency graph and SQLite execution logs. They are strictly advisory and
            never modify runtime behavior or fabricate remote execution telemetry.
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="flex-1">
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Optional Architecture Focus Area
          </label>
          <input
            type="text"
            value={focusArea}
            onChange={(e) => setFocusArea(e.target.value)}
            placeholder="e.g., Inventory contention during checkout, zero-downtime GraftConfig rollout"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
          />
        </div>
        <button
          type="button"
          disabled={analyzing}
          onClick={() => void handleGenerateAnalysis()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-700 text-white text-sm font-semibold hover:bg-indigo-800 disabled:opacity-60 shrink-0"
        >
          <Sparkles className="h-4 w-4" />
          <span>{analyzing ? 'Analyzing CoreBiz...' : 'Generate AI Modernization Strategy'}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex items-start gap-2.5 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Active AI Report */}
      {activeReport ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <p className="text-xs font-medium text-violet-700">
                AI Architecture Recommendation · Model: {activeReport.modelUsed}
              </p>
              <h2 className="mt-1 font-display text-xl font-bold text-slate-950">
                {activeReport.title}
              </h2>
            </div>
            <span className="font-mono text-xs text-slate-500">{activeReport.id}</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Executive Summary</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {activeReport.executiveSummary}
              </p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Coupling Analysis</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {activeReport.couplingAnalysis}
              </p>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Suggested Extraction Order
            </h3>
            {Array.isArray(activeReport.recommendedExtractionOrder) &&
            activeReport.recommendedExtractionOrder.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {activeReport.recommendedExtractionOrder.map((step, idx) => (
                  <div
                    key={`${step?.step ?? idx}-${step?.moduleName ?? idx}`}
                    className="rounded-lg border border-slate-200 bg-[#FAF9F7] p-4"
                  >
                    <p className="text-xs font-mono text-indigo-700">
                      Step {step?.step ?? idx + 1} · Risk: {step?.riskLevel ?? 'Medium'}
                    </p>
                    <p className="mt-1 font-display font-bold text-slate-900">
                      {step?.moduleName ?? 'Module'}
                    </p>
                    <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                      {step?.rationale ?? ''}
                    </p>
                    <p className="mt-2 text-[11px] font-mono text-slate-500">
                      Effort: {step?.estimatedEffort ?? 'Standard'}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                No extraction steps were included in this advisory report.
              </p>
            )}
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Modernization Risks &amp; Mitigations
            </h3>
            {Array.isArray(activeReport.modernizationRisks) &&
            activeReport.modernizationRisks.length > 0 ? (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {activeReport.modernizationRisks.map((item, idx) => (
                  <div key={idx} className="p-4 text-xs space-y-1">
                    <p className="font-semibold text-slate-900">
                      {item?.risk ?? 'Architecture Risk'} (Impact: {item?.impact ?? 'Medium'})
                    </p>
                    <p className="text-slate-600">Mitigation: {item?.mitigation ?? ''}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                No modernization risks were included in this advisory report.
              </p>
            )}
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">GraftCode Strategy</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {activeReport.graftCodeStrategy}
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <Sparkles className="h-8 w-8 text-indigo-700 mx-auto" />
          <h3 className="mt-3 font-display text-base font-semibold text-slate-900">
            No AI Strategy Report Generated Yet
          </h3>
          <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
            Click &quot;Generate AI Modernization Strategy&quot; to analyze CoreBiz coupling and
            receive a tailored GraftCode extraction roadmap.
          </p>
        </div>
      )}

      {/* Interactive Architect Q&A */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <h3 className="font-display text-base font-semibold text-slate-900">
          Ask the Architecture Advisor
        </h3>
        <form onSubmit={handleAsk} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about splitting BillingModule, handling rollback, or GraftConfig..."
            className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={asking}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-60 shrink-0"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{asking ? 'Thinking...' : 'Ask Advisor'}</span>
          </button>
        </form>

        {qaAnswer && (
          <div className="rounded-lg border border-slate-200 bg-[#FAF9F7] p-4 text-sm text-slate-700 whitespace-pre-line">
            <p className="text-[11px] font-mono text-slate-500 mb-2">
              AI Advisory Response ({qaAnswer.modelUsed})
            </p>
            {qaAnswer.answer}
          </div>
        )}
      </div>

      {Array.isArray(reports) && reports.length > 1 && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
            Previous AI Advisory Reports
          </h3>
          <div className="space-y-2">
            {reports.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setActiveReport(r)}
                className="w-full text-left px-4 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-between text-xs"
              >
                <span className="font-medium text-slate-900">{r.title}</span>
                <span className="font-mono text-slate-500">{r.id}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

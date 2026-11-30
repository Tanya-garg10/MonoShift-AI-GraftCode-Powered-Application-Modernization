import { Router } from 'express';
import { getGraftConfigSnapshot, updateGraftConfiguration } from '../core/config/graftConfig.ts';
import { ExecutionRouter } from '../core/execution/ExecutionRouter.ts';
import { getDb } from '../database/db.ts';
import { RemoteGraftExecutionAdapter } from '../graftcode/GraftGatewayAdapter.ts';
import { BillingModule } from '../modules/billing/BillingModule.ts';
import { InventoryModule } from '../modules/inventory/InventoryModule.ts';
import { NotificationModule } from '../modules/notifications/NotificationModule.ts';
import type { ExecutionMode, ModuleName } from '../modules/types.ts';
import { AdvisorService } from '../services/AdvisorService.ts';
import { AnalyzerService } from '../services/AnalyzerService.ts';
import { requireAuth } from './authMiddleware.ts';

export const workspaceRouter = Router();
workspaceRouter.use(requireAuth);

const VALID_MODULE_NAMES = new Set<ModuleName>([
  'BillingModule',
  'InventoryModule',
  'NotificationModule',
]);

workspaceRouter.get('/dashboard/overview', (_req, res) => {
  try {
    const db = getDb();
    const analysis = AnalyzerService.getMonolithAnalysis();
    const graft = getGraftConfigSnapshot();

    const stats = db
      .prepare(
        `SELECT
          COUNT(*) as totalExecutions,
          SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) as successCount,
          COALESCE(AVG(duration_ms), 0) as avgLatencyMs
        FROM execution_logs`
      )
      .get() as { totalExecutions: number; successCount: number; avgLatencyMs: number };

    const totalExec = Number(stats.totalExecutions) || 0;
    const successCount = Number(stats.successCount) || 0;
    const successRate = totalExec > 0 ? Math.round((successCount / totalExec) * 1000) / 10 : 100;
    const avgLatencyMs = Math.round((Number(stats.avgLatencyMs) || 0) * 100) / 100;

    const recentLogs = db
      .prepare(
        `SELECT id, module_name, method_name, execution_mode, status, duration_ms, error_message, created_at
         FROM execution_logs ORDER BY created_at DESC LIMIT 12`
      )
      .all() as Array<{
      id: string;
      module_name: string;
      method_name: string;
      execution_mode: string;
      status: string;
      duration_ms: number;
      error_message: string | null;
      created_at: string;
    }>;

    const moduleMetrics = db
      .prepare(
        `SELECT module_name as moduleName,
                COUNT(*) as calls,
                SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) as successes,
                ROUND(AVG(duration_ms), 2) as avgLatencyMs
         FROM execution_logs
         GROUP BY module_name`
      )
      .all();

    const modernizationProgressPct = Math.round(
      ((analysis.extractedModules / analysis.totalModules) * 70 +
        (analysis.remoteModules / analysis.totalModules) * 30)
    );

    res.json({
      kpis: {
        totalModules: analysis.totalModules,
        extractedModules: analysis.extractedModules,
        remoteModules: analysis.remoteModules,
        totalExecutions: totalExec,
        executionSuccessRate: successRate,
        avgLatencyMs,
        modernizationProgressPct,
        dependencyReductionPct: analysis.dependencyReductionPct,
      },
      gatewayReady: graft.readyForRemoteExecution,
      modules: analysis.modules,
      moduleMetrics,
      recentActivity: recentLogs.map((l) => ({
        id: l.id,
        moduleName: l.module_name,
        methodName: l.method_name,
        executionMode: l.execution_mode,
        status: l.status,
        durationMs: l.duration_ms,
        errorMessage: l.error_message,
        createdAt: l.created_at,
      })),
    });
  } catch {
    res.status(500).json({ error: 'Failed to load dashboard overview.' });
  }
});

workspaceRouter.get('/analyzer/structure', (_req, res) => {
  try {
    res.json(AnalyzerService.getMonolithAnalysis());
  } catch {
    res.status(500).json({ error: 'Failed to analyze CoreBiz structure.' });
  }
});

workspaceRouter.get('/modules/:moduleName/state', async (req, res) => {
  const moduleName = req.params.moduleName as ModuleName;
  if (!VALID_MODULE_NAMES.has(moduleName)) {
    res.status(400).json({ error: `Unknown module "${moduleName}".` });
    return;
  }

  try {
    const db = getDb();
    const analysis = AnalyzerService.getMonolithAnalysis();
    const moduleInfo = analysis.modules.find((m) => m.moduleName === moduleName);
    const logs = db
      .prepare(
        `SELECT id, method_name, execution_mode, status, duration_ms, input_json, output_json, error_message, created_at
         FROM execution_logs WHERE module_name = ? ORDER BY created_at DESC LIMIT 15`
      )
      .all(moduleName);

    let domainData: unknown = null;
    if (moduleName === 'BillingModule') {
      const summary = await BillingModule.getRevenueSummary();
      const invoices = db
        .prepare('SELECT id, customer_name, customer_email, subtotal, tax_amount, total_amount, currency, status, created_at FROM invoices ORDER BY created_at DESC LIMIT 10')
        .all();
      domainData = { summary, invoices };
    } else if (moduleName === 'InventoryModule') {
      domainData = await InventoryModule.getInventoryReport();
    } else if (moduleName === 'NotificationModule') {
      const history = await NotificationModule.getNotificationHistory(15);
      domainData = { history };
    }

    res.json({
      moduleInfo,
      domainData,
      recentLogs: logs,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load module state.',
    });
  }
});

workspaceRouter.post('/execute', async (req, res) => {
  try {
    const moduleName = req.body?.moduleName as ModuleName;
    const methodName = String(req.body?.methodName ?? '').trim();
    const args = Array.isArray(req.body?.args) ? (req.body.args as unknown[]) : [];
    const modeOverride = req.body?.mode as ExecutionMode | undefined;

    if (!VALID_MODULE_NAMES.has(moduleName)) {
      res.status(400).json({ error: 'Invalid moduleName specified.' });
      return;
    }
    if (!methodName) {
      res.status(400).json({ error: 'methodName is required.' });
      return;
    }
    if (modeOverride !== undefined && modeOverride !== 'local' && modeOverride !== 'remote') {
      res.status(400).json({ error: 'mode must be "local" or "remote".' });
      return;
    }

    const result = await ExecutionRouter.execute(moduleName, methodName, args, modeOverride);
    res.status(result.ok ? 200 : 422).json(result);
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Execution failed.',
    });
  }
});

workspaceRouter.post('/execute/compare', async (req, res) => {
  try {
    const moduleName = req.body?.moduleName as ModuleName;
    const methodName = String(req.body?.methodName ?? '').trim();
    const args = Array.isArray(req.body?.args) ? (req.body.args as unknown[]) : [];

    if (!VALID_MODULE_NAMES.has(moduleName)) {
      res.status(400).json({ error: 'Invalid moduleName specified.' });
      return;
    }
    if (!methodName) {
      res.status(400).json({ error: 'methodName is required.' });
      return;
    }

    const comparison = await ExecutionRouter.compareLocalAndRemote(moduleName, methodName, args);
    res.json(comparison);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Comparison failed.',
    });
  }
});

workspaceRouter.get('/execute/history', (req, res) => {
  try {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
    const moduleFilter = typeof req.query.module === 'string' ? req.query.module.trim() : '';
    const db = getDb();

    const rows =
      moduleFilter && VALID_MODULE_NAMES.has(moduleFilter as ModuleName)
        ? db
            .prepare('SELECT * FROM execution_logs WHERE module_name = ? ORDER BY created_at DESC LIMIT ?')
            .all(moduleFilter, limit)
        : db.prepare('SELECT * FROM execution_logs ORDER BY created_at DESC LIMIT ?').all(limit);

    res.json({ logs: rows });
  } catch {
    res.status(500).json({ error: 'Failed to load execution history.' });
  }
});

workspaceRouter.get('/graft/status', (_req, res) => {
  try {
    res.json(getGraftConfigSnapshot());
  } catch {
    res.status(500).json({ error: 'Failed to inspect GraftConfig status.' });
  }
});

workspaceRouter.post('/graft/config', (req, res) => {
  try {
    const { moduleName, extracted, executionMode, defaultMode, gatewayUrl, packageName } = req.body ?? {};
    const updated = updateGraftConfiguration({
      moduleName,
      extracted,
      executionMode,
      defaultMode,
      gatewayUrl,
      packageName,
    });
    res.json(updated);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Invalid GraftConfig update.',
    });
  }
});

workspaceRouter.post('/graft/test-connection', async (_req, res) => {
  try {
    const result = await RemoteGraftExecutionAdapter.testGatewayConnection();
    res.json(result);
  } catch (err) {
    res.status(500).json({
      connected: false,
      error: err instanceof Error ? err.message : 'Gateway test failed.',
    });
  }
});

workspaceRouter.post('/advisor/analyze', async (req, res) => {
  try {
    const focusArea = typeof req.body?.focusArea === 'string' ? req.body.focusArea.trim() : undefined;
    const analysis = await AdvisorService.generateArchitectureAnalysis(focusArea);
    res.json(analysis);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI Advisor analysis failed.';
    const status = message.includes('GEMINI_API_KEY') ? 400 : 502;
    res.status(status).json({ error: message });
  }
});

workspaceRouter.post('/advisor/ask', async (req, res) => {
  try {
    const question = String(req.body?.question ?? '').trim();
    if (!question) {
      res.status(400).json({ error: 'Question is required.' });
      return;
    }
    const answer = await AdvisorService.askArchitectQuestion(question);
    res.json(answer);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI Advisor query failed.';
    const status = message.includes('GEMINI_API_KEY') ? 400 : 502;
    res.status(status).json({ error: message });
  }
});

workspaceRouter.get('/advisor/reports', (_req, res) => {
  try {
    res.json({ reports: AdvisorService.listReports() });
  } catch {
    res.status(500).json({ error: 'Failed to retrieve AI architecture reports.' });
  }
});

workspaceRouter.get('/reports/modernization', (_req, res) => {
  try {
    const db = getDb();
    const analysis = AnalyzerService.getMonolithAnalysis();
    const graft = getGraftConfigSnapshot();

    const modeBreakdown = db
      .prepare(
        `SELECT execution_mode as mode,
                COUNT(*) as totalCalls,
                SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) as successes,
                SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) as errors,
                ROUND(AVG(duration_ms), 2) as avgLatencyMs,
                ROUND(MIN(duration_ms), 2) as minLatencyMs,
                ROUND(MAX(duration_ms), 2) as maxLatencyMs
         FROM execution_logs
         GROUP BY execution_mode`
      )
      .all();

    const latestAiReport = AdvisorService.listReports()[0] ?? null;

    res.json({
      generatedAt: new Date().toISOString(),
      applicationName: 'CoreBiz',
      targetPlatform: 'GraftCode Gateway + GraftConfig',
      beforeArchitecture: {
        style: 'Single-process tightly coupled monolith',
        entryPoint: 'CoreBizMonolith.processOrder',
        couplings: 6,
      },
      afterArchitecture: {
        style: 'GraftConfig-routed modular architecture',
        gatewayHost: graft.host,
        readyForRemoteExecution: graft.readyForRemoteExecution,
        extractedModules: analysis.extractedModules,
        remoteModules: analysis.remoteModules,
      },
      modules: analysis.modules,
      dependencyReductionPct: analysis.dependencyReductionPct,
      performanceObservations: modeBreakdown,
      latestAiAdvisory: latestAiReport,
    });
  } catch {
    res.status(500).json({ error: 'Failed to generate modernization report.' });
  }
});

import crypto from 'node:crypto';
import { GoogleGenAI, Type } from '@google/genai';
import { getDb } from '../database/db.ts';
import { getGraftConfigSnapshot } from '../core/config/graftConfig.ts';
import { AnalyzerService } from './AnalyzerService.ts';

export interface AiAdvisorAnalysis {
  id: string;
  title: string;
  executiveSummary: string;
  couplingAnalysis: string;
  recommendedExtractionOrder: Array<{
    step: number;
    moduleName: string;
    rationale: string;
    riskLevel: string;
    estimatedEffort: string;
  }>;
  modernizationRisks: Array<{
    risk: string;
    impact: string;
    mitigation: string;
  }>;
  graftCodeStrategy: string;
  modelUsed: string;
  advisoryOnly: true;
  createdAt: string;
}

function getGenAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Configure it in Settings > Secrets to run AI architecture analysis.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export class AdvisorService {
  private static readonly MODEL = 'gemini-4-hydrogen';

  public static async generateArchitectureAnalysis(focusArea?: string): Promise<AiAdvisorAnalysis> {
    const ai = getGenAiClient();
    const analysis = AnalyzerService.getMonolithAnalysis();
    const graft = getGraftConfigSnapshot();
    const db = getDb();

    const logStats = db
      .prepare(
        `SELECT execution_mode, status, COUNT(*) as count, AVG(duration_ms) as avgMs
         FROM execution_logs GROUP BY execution_mode, status`
      )
      .all();

    const prompt = [
      'You are an enterprise software architect advising on PS31 Application Modernization using GraftCode.',
      'Analyze the real CoreBiz monolith structure and telemetry below.',
      'Explain clearly how GraftCode eliminates hand-written REST/gRPC boilerplate by exposing public static methods through GraftCode Gateway and switching execution modes via GraftConfig without rewriting business logic.',
      focusArea ? `Special focus requested by architect: ${focusArea}` : '',
      `CoreBiz Structure: ${JSON.stringify(analysis)}`,
      `GraftConfig Status: ${JSON.stringify({
        defaultMode: graft.defaultMode,
        hostConfigured: graft.hostConfigured,
        hasProjectKey: graft.hasProjectKey,
        readyForRemoteExecution: graft.readyForRemoteExecution,
        modules: graft.modules,
      })}`,
      `Execution Telemetry: ${JSON.stringify(logStats)}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const response = await ai.models.generateContent({
      model: AdvisorService.MODEL,
      contents: prompt,
      config: {
        systemInstruction:
          'Return grounded, pragmatic software architecture guidance tailored strictly to CoreBiz and GraftCode. Never fabricate runtime metrics not present in the context.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            executiveSummary: { type: Type.STRING },
            couplingAnalysis: { type: Type.STRING },
            recommendedExtractionOrder: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  step: { type: Type.INTEGER },
                  moduleName: { type: Type.STRING },
                  rationale: { type: Type.STRING },
                  riskLevel: { type: Type.STRING },
                  estimatedEffort: { type: Type.STRING },
                },
              },
            },
            modernizationRisks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  risk: { type: Type.STRING },
                  impact: { type: Type.STRING },
                  mitigation: { type: Type.STRING },
                },
              },
            },
            graftCodeStrategy: { type: Type.STRING },
          },
        },
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const cleanedJson = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleanedJson) as Partial<
      Omit<AiAdvisorAnalysis, 'id' | 'modelUsed' | 'advisoryOnly' | 'createdAt'>
    >;

    const id = `ADV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const createdAt = new Date().toISOString();

    const record: AiAdvisorAnalysis = {
      id,
      title: parsed.title || 'CoreBiz Modularization Strategy',
      executiveSummary: parsed.executiveSummary || '',
      couplingAnalysis: parsed.couplingAnalysis || '',
      recommendedExtractionOrder: Array.isArray(parsed.recommendedExtractionOrder)
        ? parsed.recommendedExtractionOrder
        : [],
      modernizationRisks: Array.isArray(parsed.modernizationRisks)
        ? parsed.modernizationRisks
        : [],
      graftCodeStrategy: parsed.graftCodeStrategy || '',
      modelUsed: AdvisorService.MODEL,
      advisoryOnly: true,
      createdAt,
    };

    db.prepare(
      'INSERT INTO ai_reports (id, title, summary, analysis_json, model_used, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, record.title, record.executiveSummary, JSON.stringify(record), AdvisorService.MODEL, createdAt);

    return record;
  }

  public static async askArchitectQuestion(question: string): Promise<{
    answer: string;
    modelUsed: string;
    advisoryOnly: true;
    answeredAt: string;
  }> {
    const cleanQ = String(question ?? '').trim();
    if (!cleanQ) {
      throw new Error('Question text is required.');
    }

    const ai = getGenAiClient();
    const analysis = AnalyzerService.getMonolithAnalysis();
    const graft = getGraftConfigSnapshot();

    const response = await ai.models.generateContent({
      model: AdvisorService.MODEL,
      contents: `Context:\nCoreBiz Modules: ${JSON.stringify(analysis.modules)}\nGraftConfig Ready: ${graft.readyForRemoteExecution}\n\nArchitect Question: ${cleanQ}`,
      config: {
        systemInstruction:
          'You are the MonoShift AI Architecture Advisor. Answer concisely in plain engineering prose. Clearly separate architectural recommendations from live code execution.',
      },
    });

    return {
      answer: (response.text ?? '').trim() || 'No response generated.',
      modelUsed: AdvisorService.MODEL,
      advisoryOnly: true,
      answeredAt: new Date().toISOString(),
    };
  }

  public static listReports(): AiAdvisorAnalysis[] {
    const db = getDb();
    const rows = db
      .prepare('SELECT analysis_json FROM ai_reports ORDER BY created_at DESC LIMIT 20')
      .all() as Array<{ analysis_json: string }>;

    return rows.map((r) => {
      const parsed = JSON.parse(r.analysis_json) as Partial<AiAdvisorAnalysis>;
      return {
        id: parsed.id ?? 'ADV-UNKNOWN',
        title: parsed.title ?? 'CoreBiz Modularization Strategy',
        executiveSummary: parsed.executiveSummary ?? '',
        couplingAnalysis: parsed.couplingAnalysis ?? '',
        recommendedExtractionOrder: Array.isArray(parsed.recommendedExtractionOrder)
          ? parsed.recommendedExtractionOrder
          : [],
        modernizationRisks: Array.isArray(parsed.modernizationRisks)
          ? parsed.modernizationRisks
          : [],
        graftCodeStrategy: parsed.graftCodeStrategy ?? '',
        modelUsed: parsed.modelUsed ?? AdvisorService.MODEL,
        advisoryOnly: true as const,
        createdAt: parsed.createdAt ?? new Date().toISOString(),
      };
    });
  }
}

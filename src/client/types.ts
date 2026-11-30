export type ModuleName = 'BillingModule' | 'InventoryModule' | 'NotificationModule';
export type ExecutionMode = 'local' | 'remote';

export type WorkspaceView =
  | 'dashboard'
  | 'analyzer'
  | 'module:BillingModule'
  | 'module:InventoryModule'
  | 'module:NotificationModule'
  | 'graftcode'
  | 'visualizer'
  | 'playground'
  | 'advisor'
  | 'report';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface ModuleModernizationRecord {
  moduleName: ModuleName;
  extracted: boolean;
  executionMode: ExecutionMode;
  couplingScore: number;
  extractionPriority: number;
  updatedAt: string;
}

export interface GraftConfigSnapshot {
  host: string | null;
  hostConfigured: boolean;
  stateless: boolean;
  defaultMode: ExecutionMode;
  hasProjectKey: boolean;
  packageName: string | null;
  installedGraftPackages: string[];
  readyForRemoteExecution: boolean;
  missingRequirements: string[];
  modules: ModuleModernizationRecord[];
}

export interface MethodDescriptor {
  name: string;
  signature: string;
  description: string;
  sampleArgs: unknown[];
}

export interface ModuleAnalysis {
  moduleName: ModuleName;
  domain: string;
  sourcePath: string;
  extracted: boolean;
  executionMode: ExecutionMode;
  couplingScore: number;
  extractionPriority: number;
  priorityLabel: string;
  rationale: string;
  dependencies: {
    tables: string[];
    internalImports: string[];
    inboundCallers: string[];
  };
  methods: MethodDescriptor[];
}

export interface MonolithAnalysisReport {
  applicationName: string;
  monolithEntry: string;
  totalModules: number;
  extractedModules: number;
  remoteModules: number;
  averageCouplingScore: number;
  dependencyReductionPct: number;
  modules: ModuleAnalysis[];
  edges: Array<{
    id: string;
    source: string;
    target: string;
    relationship: string;
    couplingWeight: number;
  }>;
}

export interface ExecutionResponse<T = unknown> {
  ok: boolean;
  result?: T;
  error?: string;
  errorCode?: string;
  meta: {
    executionId: string;
    moduleName: ModuleName;
    methodName: string;
    mode: ExecutionMode;
    durationMs: number;
    gatewayHost: string | null;
    executedAt: string;
    viaGraftPackage?: string | null;
  };
}

export interface ExecutionLogRow {
  id: string;
  module_name?: string;
  moduleName?: string;
  method_name?: string;
  methodName?: string;
  execution_mode?: string;
  executionMode?: string;
  status: 'success' | 'error';
  duration_ms?: number;
  durationMs?: number;
  input_json?: string;
  output_json?: string | null;
  error_message?: string | null;
  errorMessage?: string | null;
  gateway_host?: string | null;
  created_at?: string;
  createdAt?: string;
}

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

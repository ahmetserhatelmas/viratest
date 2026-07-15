export type TierStatus = "STANDARD" | "GROWTH_ACTIVE" | "ENTERPRISE";
export type ItsmPlatform =
  | "ServiceNow"
  | "Jira"
  | "SMAX"
  | "BMC_Helix"
  | "Other";
export type ProcessName = "Incident" | "Request" | "Change";
export type ChecklistSeverity = "green" | "yellow" | "red";
export type TransactionStatus =
  | "PENDING"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED";

export interface Profile {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  company_name: string;
  itsm_platform: ItsmPlatform | null;
  role: "process_owner" | "cio" | "admin";
  tier_status: TierStatus;
  onboarding_completed: boolean;
  created_at: string;
}

export interface ChecklistItem {
  id: string;
  title: string;
  description: string;
  severity: ChecklistSeverity;
  dimension:
    | "architecture"
    | "governance"
    | "metrics"
    | "integration"
    | "policy";
  doc_url?: string | null;
  reason?: string | null;
}

export interface MaturityScores {
  architecture: number;
  governance: number;
  metrics: number;
  integration: number;
  policy: number;
  overall: number;
  dynamic_evidence_found: boolean;
  phase?: string;
}

export interface DataQualityResult {
  overall_score: number;
  static_fill_pct: number;
  volume_fill_pct: number;
  performance_fill_pct: number;
  issues: Array<{
    severity: ChecklistSeverity;
    category: "Static Data" | "Volume" | "Performance";
    title: string;
    description: string;
    doc_url?: string | null;
  }>;
}

export interface SynthesisResult {
  sla_leakage: Array<{
    ticket_id: string;
    priority: string;
    expected_hours: number;
    actual_hours: number;
    sla_status: string;
  }>;
  unassigned_effort: {
    count: number;
    percentage: number;
    critical: boolean;
  };
  summary: string;
}

export interface AnalysisResultPayload {
  maturity_json: MaturityScores | null;
  validation_matrix_json: ChecklistItem[];
  synthesis_json: SynthesisResult | null;
  data_quality_json: DataQualityResult | null;
}

export const ITSM_PLATFORMS: ItsmPlatform[] = [
  "ServiceNow",
  "Jira",
  "SMAX",
  "BMC_Helix",
  "Other",
];

export const PROCESSES: ProcessName[] = ["Incident", "Request", "Change"];

export const EXCEL_REQUIRED_COLUMNS = [
  "Ticket_ID",
  "Priority",
  "Created_Date",
  "Resolved_Date",
  "Assignment_Group",
  "SLA_Status",
] as const;

export const MAX_DOC_BYTES = 25 * 1024 * 1024;
export const MAX_EXCEL_ROWS = 10_000;

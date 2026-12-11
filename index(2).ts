/** Shared application types aligned with the Master Blueprint. */

export type JobType =
  | "import"
  | "media_archive"
  | "ai_generation"
  | "publishing"
  | "analytics_sync"
  | "maintenance"
  | "system";

export type JobStatus =
  | "pending"
  | "running"
  | "succeeded"
  | "failed"
  | "cancelled"
  | "needs_attention";

export type Severity = "info" | "warning" | "error" | "critical";

/** Authoritative application job record (mirrors public.jobs). */
export interface Job {
  id: string;
  job_type: JobType;
  status: JobStatus;
  correlation_id: string;
  payload: Record<string, unknown>;
  related_entities: Array<{ type: string; id: string }>;
  attempt_count: number;
  max_attempts: number;
  checkpoint: Record<string, unknown> | null;
  last_error: string | null;
  idempotency_key: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditEvent {
  id: number;
  actor: string;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  severity: Severity;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface AppNotification {
  id: string;
  severity: Severity;
  title: string;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
}

export type IntegrationProvider = "meta" | "google_drive" | "gemini" | "groq";

export interface IntegrationConfig {
  id: string;
  provider: IntegrationProvider;
  display_name: string;
  status: "not_configured" | "connected" | "degraded" | "disconnected" | "error";
  config: Record<string, unknown>;
  last_validated_at: string | null;
}

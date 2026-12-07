-- BODYVERSE AI — PostgreSQL / Supabase Compatible Relational Schema

CREATE TABLE IF NOT EXISTS lifestyle_entries (
  id TEXT PRIMARY KEY,
  entry_date TEXT NOT NULL,
  created_at TEXT NOT NULL,
  data_source TEXT NOT NULL,
  payload_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_lifestyle_entries_date
  ON lifestyle_entries (entry_date DESC);

CREATE TABLE IF NOT EXISTS twin_analyses (
  id TEXT PRIMARY KEY,
  entry_id TEXT NOT NULL,
  entry_date TEXT NOT NULL,
  generated_at TEXT NOT NULL,
  execution_mode TEXT NOT NULL,
  overall_coherence REAL NOT NULL,
  payload_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_twin_analyses_entry
  ON twin_analyses (entry_id, generated_at DESC);

CREATE TABLE IF NOT EXISTS ai_reports (
  id TEXT PRIMARY KEY,
  period TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  generated_at TEXT NOT NULL,
  payload_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS simulation_runs (
  id TEXT PRIMARY KEY,
  generated_at TEXT NOT NULL,
  horizon_days INTEGER NOT NULL,
  payload_json TEXT NOT NULL
);

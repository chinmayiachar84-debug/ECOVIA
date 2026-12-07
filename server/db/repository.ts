import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Pool } from 'pg';
import type {
  DigitalTwinAnalysis,
  LifestyleEntry,
  PersonalizedReport,
  WhatIfSimulationResult,
} from '../../shared/types.js';
import { buildDemoBaselineEntries } from './seed.js';

export type DatabaseDriver = 'postgresql' | 'sqlite_local';

class BodyverseRepository {
  private pgPool: Pool | null = null;
  private sqliteDb: DatabaseSync | null = null;
  private driver: DatabaseDriver = 'sqlite_local';
  private initialized = false;

  async init(): Promise<void> {
    if (this.initialized) return;

    const schemaPath = path.resolve(process.cwd(), 'server/db/schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
    const databaseUrl = process.env.DATABASE_URL?.trim();

    if (databaseUrl) {
      try {
        this.pgPool = new Pool({
          connectionString: databaseUrl,
          ssl: databaseUrl.includes('localhost') || databaseUrl.includes('127.0.0.1')
            ? false
            : { rejectUnauthorized: false },
        });
        await this.pgPool.query(schemaSql);
        this.driver = 'postgresql';
        this.initialized = true;
        console.log('[DB] Connected to PostgreSQL / Supabase');
        return;
      } catch (err) {
        console.warn('[DB] PostgreSQL connection failed, falling back to local SQLite:', err);
        this.pgPool = null;
      }
    }

    const dbFile = path.resolve(process.env.SQLITE_PATH?.trim() || 'bodyverse.sqlite');
    this.sqliteDb = new DatabaseSync(dbFile);
    this.sqliteDb.exec(schemaSql);
    this.driver = 'sqlite_local';
    this.initialized = true;
    console.log(`[DB] Connected to local SQLite (${dbFile})`);
  }

  getDriver(): DatabaseDriver {
    return this.driver;
  }

  async ensureSeeded(): Promise<void> {
    await this.init();
    const existing = await this.listLifestyleEntries(1);
    if (existing.length > 0) return;

    const demoEntries = buildDemoBaselineEntries();
    for (const entry of demoEntries) {
      await this.upsertLifestyleEntry(entry);
    }
    console.log(`[DB] Seeded ${demoEntries.length} clearly labeled demo baseline lifestyle entries.`);
  }

  async resetDemoData(): Promise<void> {
    await this.init();
    if (this.pgPool) {
      await this.pgPool.query(
        `DELETE FROM twin_analyses
         WHERE entry_id IN (SELECT id FROM lifestyle_entries WHERE data_source = 'demo_baseline')`,
      );
      await this.pgPool.query("DELETE FROM lifestyle_entries WHERE data_source = 'demo_baseline'");
    } else if (this.sqliteDb) {
      this.sqliteDb.exec(`
        DELETE FROM twin_analyses
        WHERE entry_id IN (SELECT id FROM lifestyle_entries WHERE data_source = 'demo_baseline');
        DELETE FROM lifestyle_entries WHERE data_source = 'demo_baseline';
      `);
    }
    const demoEntries = buildDemoBaselineEntries();
    for (const entry of demoEntries) {
      await this.upsertLifestyleEntry(entry);
    }
  }

  async listLifestyleEntries(limit = 60): Promise<LifestyleEntry[]> {
    await this.init();
    if (this.pgPool) {
      const res = await this.pgPool.query<{ payload_json: string }>(
        `SELECT payload_json FROM lifestyle_entries
         ORDER BY entry_date DESC, CASE WHEN data_source = 'measured' THEN 0 ELSE 1 END ASC, created_at DESC
         LIMIT $1`,
        [limit],
      );
      return res.rows.map((r) => JSON.parse(r.payload_json) as LifestyleEntry);
    }
    const stmt = this.sqliteDb!.prepare(
      `SELECT payload_json FROM lifestyle_entries
       ORDER BY entry_date DESC, CASE WHEN data_source = 'measured' THEN 0 ELSE 1 END ASC, created_at DESC
       LIMIT ?`,
    );
    const rows = stmt.all(limit) as { payload_json: string }[];
    return rows.map((r) => JSON.parse(r.payload_json) as LifestyleEntry);
  }

  async getLifestyleEntryById(id: string): Promise<LifestyleEntry | null> {
    await this.init();
    if (this.pgPool) {
      const res = await this.pgPool.query<{ payload_json: string }>(
        'SELECT payload_json FROM lifestyle_entries WHERE id = $1',
        [id],
      );
      return res.rows[0] ? (JSON.parse(res.rows[0].payload_json) as LifestyleEntry) : null;
    }
    const stmt = this.sqliteDb!.prepare('SELECT payload_json FROM lifestyle_entries WHERE id = ?');
    const row = stmt.get(id) as { payload_json: string } | undefined;
    return row ? (JSON.parse(row.payload_json) as LifestyleEntry) : null;
  }

  async upsertLifestyleEntry(entry: LifestyleEntry): Promise<LifestyleEntry> {
    await this.init();
    const json = JSON.stringify(entry);
    if (this.pgPool) {
      await this.pgPool.query(
        `INSERT INTO lifestyle_entries (id, entry_date, created_at, data_source, payload_json)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET
           entry_date = EXCLUDED.entry_date,
           data_source = EXCLUDED.data_source,
           payload_json = EXCLUDED.payload_json`,
        [entry.id, entry.date, entry.createdAt, entry.dataSource, json],
      );
    } else {
      const stmt = this.sqliteDb!.prepare(
        `INSERT INTO lifestyle_entries (id, entry_date, created_at, data_source, payload_json)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           entry_date = excluded.entry_date,
           data_source = excluded.data_source,
           payload_json = excluded.payload_json`,
      );
      stmt.run(entry.id, entry.date, entry.createdAt, entry.dataSource, json);
    }
    return entry;
  }

  async deleteLifestyleEntry(id: string): Promise<boolean> {
    await this.init();
    if (this.pgPool) {
      const res = await this.pgPool.query('DELETE FROM lifestyle_entries WHERE id = $1', [id]);
      await this.pgPool.query('DELETE FROM twin_analyses WHERE entry_id = $1', [id]);
      return (res.rowCount ?? 0) > 0;
    }
    const res = this.sqliteDb!.prepare('DELETE FROM lifestyle_entries WHERE id = ?').run(id);
    this.sqliteDb!.prepare('DELETE FROM twin_analyses WHERE entry_id = ?').run(id);
    return Number(res.changes) > 0;
  }

  async saveTwinAnalysis(analysis: DigitalTwinAnalysis): Promise<void> {
    await this.init();
    const json = JSON.stringify(analysis);
    if (this.pgPool) {
      await this.pgPool.query(
        `INSERT INTO twin_analyses (id, entry_id, entry_date, generated_at, execution_mode, overall_coherence, payload_json)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          analysis.id,
          analysis.entryId,
          analysis.date,
          analysis.generatedAt,
          analysis.executionMode,
          analysis.overallTwinCoherence,
          json,
        ],
      );
    } else {
      this.sqliteDb!.prepare(
        `INSERT INTO twin_analyses (id, entry_id, entry_date, generated_at, execution_mode, overall_coherence, payload_json)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        analysis.id,
        analysis.entryId,
        analysis.date,
        analysis.generatedAt,
        analysis.executionMode,
        analysis.overallTwinCoherence,
        json,
      );
    }
  }

  async getLatestAnalysisForEntry(entryId: string): Promise<DigitalTwinAnalysis | null> {
    await this.init();
    if (this.pgPool) {
      const res = await this.pgPool.query<{ payload_json: string }>(
        'SELECT payload_json FROM twin_analyses WHERE entry_id = $1 ORDER BY generated_at DESC LIMIT 1',
        [entryId],
      );
      return res.rows[0] ? (JSON.parse(res.rows[0].payload_json) as DigitalTwinAnalysis) : null;
    }
    const row = this.sqliteDb!.prepare(
      'SELECT payload_json FROM twin_analyses WHERE entry_id = ? ORDER BY generated_at DESC LIMIT 1',
    ).get(entryId) as { payload_json: string } | undefined;
    return row ? (JSON.parse(row.payload_json) as DigitalTwinAnalysis) : null;
  }

  async listRecentAnalyses(limit = 20): Promise<DigitalTwinAnalysis[]> {
    await this.init();
    if (this.pgPool) {
      const res = await this.pgPool.query<{ payload_json: string }>(
        'SELECT payload_json FROM twin_analyses ORDER BY generated_at DESC LIMIT $1',
        [limit],
      );
      return res.rows.map((r) => JSON.parse(r.payload_json) as DigitalTwinAnalysis);
    }
    const rows = this.sqliteDb!.prepare(
      'SELECT payload_json FROM twin_analyses ORDER BY generated_at DESC LIMIT ?',
    ).all(limit) as { payload_json: string }[];
    return rows.map((r) => JSON.parse(r.payload_json) as DigitalTwinAnalysis);
  }

  async saveReport(report: PersonalizedReport): Promise<void> {
    await this.init();
    const json = JSON.stringify(report);
    if (this.pgPool) {
      await this.pgPool.query(
        `INSERT INTO ai_reports (id, period, start_date, end_date, generated_at, payload_json)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [report.id, report.period, report.startDate, report.endDate, report.generatedAt, json],
      );
    } else {
      this.sqliteDb!.prepare(
        `INSERT INTO ai_reports (id, period, start_date, end_date, generated_at, payload_json)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).run(report.id, report.period, report.startDate, report.endDate, report.generatedAt, json);
    }
  }

  async listReports(limit = 15): Promise<PersonalizedReport[]> {
    await this.init();
    if (this.pgPool) {
      const res = await this.pgPool.query<{ payload_json: string }>(
        'SELECT payload_json FROM ai_reports ORDER BY generated_at DESC LIMIT $1',
        [limit],
      );
      return res.rows.map((r) => JSON.parse(r.payload_json) as PersonalizedReport);
    }
    const rows = this.sqliteDb!.prepare(
      'SELECT payload_json FROM ai_reports ORDER BY generated_at DESC LIMIT ?',
    ).all(limit) as { payload_json: string }[];
    return rows.map((r) => JSON.parse(r.payload_json) as PersonalizedReport);
  }

  async saveSimulation(sim: WhatIfSimulationResult): Promise<void> {
    await this.init();
    const json = JSON.stringify(sim);
    if (this.pgPool) {
      await this.pgPool.query(
        `INSERT INTO simulation_runs (id, generated_at, horizon_days, payload_json)
         VALUES ($1, $2, $3, $4)`,
        [sim.id, sim.generatedAt, sim.scenario.horizonDays, json],
      );
    } else {
      this.sqliteDb!.prepare(
        `INSERT INTO simulation_runs (id, generated_at, horizon_days, payload_json)
         VALUES (?, ?, ?, ?)`,
      ).run(sim.id, sim.generatedAt, sim.scenario.horizonDays, json);
    }
  }

  async listSimulations(limit = 10): Promise<WhatIfSimulationResult[]> {
    await this.init();
    if (this.pgPool) {
      const res = await this.pgPool.query<{ payload_json: string }>(
        'SELECT payload_json FROM simulation_runs ORDER BY generated_at DESC LIMIT $1',
        [limit],
      );
      return res.rows.map((r) => JSON.parse(r.payload_json) as WhatIfSimulationResult);
    }
    const rows = this.sqliteDb!.prepare(
      'SELECT payload_json FROM simulation_runs ORDER BY generated_at DESC LIMIT ?',
    ).all(limit) as { payload_json: string }[];
    return rows.map((r) => JSON.parse(r.payload_json) as WhatIfSimulationResult);
  }
}

export const repository = new BodyverseRepository();

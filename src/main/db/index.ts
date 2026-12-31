import Database from 'better-sqlite3';
import { drizzle, BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import * as schema from './schema';

let sqliteInstance: Database.Database | null = null;
let dbInstance: BetterSQLite3Database<typeof schema> | null = null;

export function getAppDataRoot(): string {
  const appData = process.env.APPDATA || app.getPath('appData');
  const root = path.join(appData, 'LinkPulseAI');
  if (!fs.existsSync(root)) {
    fs.mkdirSync(root, { recursive: true });
  }
  return root;
}

export function getCapturesDir(runId?: number): string {
  const base = path.join(getAppDataRoot(), 'captures');
  const target = runId !== undefined ? path.join(base, String(runId)) : base;
  if (!fs.existsSync(target)) {
    fs.mkdirSync(target, { recursive: true });
  }
  return target;
}

function runAutoMigrations(sqlite: Database.Database): void {
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      linkedin_handle TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      headline TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      connections_text TEXT NOT NULL DEFAULT '',
      avatar_path TEXT,
      banner_path TEXT,
      last_scanned_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_profiles_handle ON profiles(linkedin_handle);

    CREATE TABLE IF NOT EXISTS capture_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      mode TEXT NOT NULL DEFAULT 'auto_scan',
      status TEXT NOT NULL DEFAULT 'running',
      started_at TEXT NOT NULL,
      completed_at TEXT,
      extracted_dom_json TEXT NOT NULL DEFAULT '{}'
    );
    CREATE INDEX IF NOT EXISTS idx_capture_runs_profile ON capture_runs(profile_id);
    CREATE INDEX IF NOT EXISTS idx_capture_runs_started ON capture_runs(started_at);

    CREATE TABLE IF NOT EXISTS captured_screenshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id INTEGER NOT NULL REFERENCES capture_runs(id) ON DELETE CASCADE,
      section_type TEXT NOT NULL,
      page_url TEXT NOT NULL,
      file_path TEXT NOT NULL,
      dom_text_excerpt TEXT NOT NULL DEFAULT '',
      captured_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_screenshots_run ON captured_screenshots(run_id);

    CREATE TABLE IF NOT EXISTS experience_audits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id INTEGER NOT NULL REFERENCES capture_runs(id) ON DELETE CASCADE,
      company_name TEXT NOT NULL,
      role_title TEXT NOT NULL,
      date_range TEXT NOT NULL DEFAULT '',
      has_company_logo INTEGER NOT NULL DEFAULT 0,
      credibility_status TEXT NOT NULL DEFAULT 'needs_proof',
      red_flags_json TEXT NOT NULL DEFAULT '[]',
      credibility_fix_fa TEXT NOT NULL DEFAULT '',
      rewrite_suggestion TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_exp_audits_run ON experience_audits(run_id);

    CREATE TABLE IF NOT EXISTS post_audits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id INTEGER NOT NULL REFERENCES capture_runs(id) ON DELETE CASCADE,
      post_excerpt TEXT NOT NULL,
      reactions_count INTEGER NOT NULL DEFAULT 0,
      comments_count INTEGER NOT NULL DEFAULT 0,
      hook_score INTEGER NOT NULL DEFAULT 0,
      critique_md TEXT NOT NULL DEFAULT '',
      captured_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_post_audits_run ON post_audits(run_id);

    CREATE TABLE IF NOT EXISTS ai_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      run_id INTEGER NOT NULL REFERENCES capture_runs(id) ON DELETE CASCADE,
      overall_score INTEGER NOT NULL DEFAULT 0,
      credibility_score INTEGER NOT NULL DEFAULT 0,
      scores_breakdown_json TEXT NOT NULL DEFAULT '{}',
      visual_audit_json TEXT,
      strengths_json TEXT NOT NULL DEFAULT '[]',
      fixes_json TEXT NOT NULL DEFAULT '[]',
      rewrites_json TEXT NOT NULL DEFAULT '[]',
      action_plan_json TEXT NOT NULL DEFAULT '[]',
      algorithm_audit_json TEXT,
      model_used TEXT NOT NULL DEFAULT 'antigravity',
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_ai_reports_profile ON ai_reports(profile_id);
    CREATE INDEX IF NOT EXISTS idx_ai_reports_run ON ai_reports(run_id);

    CREATE TABLE IF NOT EXISTS content_ideas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      hook TEXT NOT NULL,
      outline_md TEXT NOT NULL DEFAULT '',
      format_type TEXT NOT NULL DEFAULT 'carousel',
      target_goal TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'backlog',
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_content_ideas_profile ON content_ideas(profile_id);
    CREATE INDEX IF NOT EXISTS idx_content_ideas_status ON content_ideas(status);

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS memory_neurons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      node_type TEXT NOT NULL,
      label TEXT NOT NULL,
      content TEXT NOT NULL,
      activation_weight REAL NOT NULL DEFAULT 1.0,
      access_count INTEGER NOT NULL DEFAULT 1,
      keywords_json TEXT NOT NULL DEFAULT '[]',
      source_ref TEXT,
      last_activated_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_neurons_account ON memory_neurons(account_id);
    CREATE INDEX IF NOT EXISTS idx_neurons_type ON memory_neurons(node_type);
    CREATE INDEX IF NOT EXISTS idx_neurons_source ON memory_neurons(source_ref);

    CREATE TABLE IF NOT EXISTS memory_synapses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_neuron_id INTEGER NOT NULL REFERENCES memory_neurons(id) ON DELETE CASCADE,
      to_neuron_id INTEGER NOT NULL REFERENCES memory_neurons(id) ON DELETE CASCADE,
      relation_type TEXT NOT NULL DEFAULT 'relates_to',
      weight REAL NOT NULL DEFAULT 0.65,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_synapses_from ON memory_synapses(from_neuron_id);
    CREATE INDEX IF NOT EXISTS idx_synapses_to ON memory_synapses(to_neuron_id);

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL DEFAULT 1,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      activated_neuron_ids_json TEXT NOT NULL DEFAULT '[]',
      model_used TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_chat_session ON chat_messages(session_id);

    CREATE TABLE IF NOT EXISTS cloud_backups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider TEXT NOT NULL,
      destination TEXT NOT NULL,
      file_name TEXT NOT NULL,
      remote_url TEXT,
      status TEXT NOT NULL DEFAULT 'completed',
      created_at TEXT NOT NULL
    );
  `);

  const insertSetting = sqlite.prepare(
    'INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)'
  );
  insertSetting.run('timezone', 'America/New_York');
  insertSetting.run('reportLanguage', 'fa');
  insertSetting.run('targetRole', '');
  insertSetting.run('targetIndustry', '');
  insertSetting.run('scanSpeed', 'balanced');
  insertSetting.run('preferredProvider', 'auto');
  insertSetting.run('preferredModel', 'auto');
  insertSetting.run('themeMode', 'dark');
  insertSetting.run('fontScale', 'md');
  insertSetting.run('keepAliveEnabled', 'true');
  insertSetting.run('keepAliveIntervalMin', '10');
}

export function initDatabase(): BetterSQLite3Database<typeof schema> {
  if (dbInstance) return dbInstance;
  const dbPath = path.join(getAppDataRoot(), 'linkpulse.db');
  sqliteInstance = new Database(dbPath);
  runAutoMigrations(sqliteInstance);
  dbInstance = drizzle(sqliteInstance, { schema });
  return dbInstance;
}

export function getDb(): BetterSQLite3Database<typeof schema> {
  if (!dbInstance) {
    return initDatabase();
  }
  return dbInstance;
}

export function closeDatabase(): void {
  if (sqliteInstance) {
    sqliteInstance.close();
    sqliteInstance = null;
    dbInstance = null;
  }
}

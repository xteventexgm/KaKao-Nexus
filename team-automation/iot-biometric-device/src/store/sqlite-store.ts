import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface EnrolledIdentity {
  employee_code: string;
  full_name: string;
  template_b64: string;
  template_hash: string;
  device_id: string;
  enrolled_at: string;
}

export interface QueuedMqttEvent {
  id: number;
  topic: string;
  qos: number;
  payload_json: string;
  created_at: string;
  attempts: number;
}

/**
 * Persistencia local-only en SQLite (Node 24 node:sqlite):
 * - enrolled_identities: plantillas locales para matching 1:N en PC (NUNCA salen por red).
 * - offline_queue: buffer persistente FIFO para reconexion y replay con replayed: true.
 */
export class BiometricSqliteStore {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS enrolled_identities (
        employee_code TEXT PRIMARY KEY,
        full_name     TEXT NOT NULL,
        template_b64  TEXT NOT NULL,
        template_hash TEXT NOT NULL,
        device_id     TEXT NOT NULL,
        enrolled_at   TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS offline_queue (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        topic        TEXT NOT NULL,
        qos          INTEGER NOT NULL,
        payload_json TEXT NOT NULL,
        created_at   TEXT NOT NULL,
        attempts     INTEGER NOT NULL DEFAULT 0
      );
    `);
  }

  upsertIdentity(identity: EnrolledIdentity): void {
    const stmt = this.db.prepare(`
      INSERT INTO enrolled_identities (employee_code, full_name, template_b64, template_hash, device_id, enrolled_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(employee_code) DO UPDATE SET
        full_name     = excluded.full_name,
        template_b64  = excluded.template_b64,
        template_hash = excluded.template_hash,
        device_id     = excluded.device_id,
        enrolled_at   = excluded.enrolled_at
    `);
    stmt.run(
      identity.employee_code,
      identity.full_name,
      identity.template_b64,
      identity.template_hash,
      identity.device_id,
      identity.enrolled_at,
    );
  }

  listIdentities(): EnrolledIdentity[] {
    const stmt = this.db.prepare(`
      SELECT employee_code, full_name, template_b64, template_hash, device_id, enrolled_at
      FROM enrolled_identities
      ORDER BY employee_code ASC
    `);
    return stmt.all() as unknown as EnrolledIdentity[];
  }

  findIdentity(employeeCode: string): EnrolledIdentity | undefined {
    const stmt = this.db.prepare(`
      SELECT employee_code, full_name, template_b64, template_hash, device_id, enrolled_at
      FROM enrolled_identities
      WHERE employee_code = ?
    `);
    return stmt.get(employeeCode) as unknown as EnrolledIdentity | undefined;
  }

  enqueueOfflineEvent(topic: string, qos: number, payloadJson: string): number {
    const stmt = this.db.prepare(`
      INSERT INTO offline_queue (topic, qos, payload_json, created_at, attempts)
      VALUES (?, ?, ?, ?, 0)
    `);
    const result = stmt.run(topic, qos, payloadJson, new Date().toISOString());
    return Number(result.lastInsertRowid);
  }

  listOfflineEvents(limit = 100): QueuedMqttEvent[] {
    const stmt = this.db.prepare(`
      SELECT id, topic, qos, payload_json, created_at, attempts
      FROM offline_queue
      ORDER BY id ASC
      LIMIT ?
    `);
    return stmt.all(limit) as unknown as QueuedMqttEvent[];
  }

  incrementQueueAttempt(id: number): void {
    this.db.prepare(`UPDATE offline_queue SET attempts = attempts + 1 WHERE id = ?`).run(id);
  }

  removeOfflineEvent(id: number): void {
    this.db.prepare(`DELETE FROM offline_queue WHERE id = ?`).run(id);
  }

  countOfflineEvents(): number {
    const row = this.db.prepare(`SELECT COUNT(*) AS cnt FROM offline_queue`).get() as { cnt: number };
    return Number(row?.cnt ?? 0);
  }

  close(): void {
    this.db.close();
  }
}

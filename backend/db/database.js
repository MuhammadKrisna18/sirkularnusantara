import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_PATH = path.join(__dirname, '..', 'sirkularnusantara.sqlite');
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON;');

export function initSchema() {
  const schema = fs.readFileSync(SCHEMA_PATH, 'utf-8');
  db.exec(schema);
}

export function appendAuditLog({ actorRole, actorId, action, entityName, entityId, payload }) {
  const lastRow = db.prepare('SELECT record_hash FROM audit_logs ORDER BY id DESC LIMIT 1').get();
  const prevHash = lastRow ? lastRow.record_hash : 'GENESIS_0000000000000000';
  const payloadJson = JSON.stringify(payload ?? {});
  const raw = `${prevHash}|${actorRole}|${actorId}|${action}|${entityName}|${entityId}|${payloadJson}`;
  const recordHash = crypto.createHash('sha256').update(raw).digest('hex');

  db.prepare(`
    INSERT INTO audit_logs (actor_role, actor_id, action, entity_name, entity_id, payload_json, prev_hash, record_hash)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(actorRole, String(actorId), action, entityName, String(entityId), payloadJson, prevHash, recordHash);

  return recordHash;
}

import express from 'express';
import cors from 'cors';
import { db } from './db/database.js';
import { seedDatabase } from './db/seed.js';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Inisialisasi schema & seed data otomatis jika database kosong
seedDatabase({ force: false });

const GRADE_FACTOR = { A: 1.0, B: 0.8, C: 0.5 };

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'SirkularNusantara API', sqlite: 'node:sqlite' });
});

// Bootstrap data master untuk disimpan ke IndexedDB (Offline-First)
app.get('/api/bootstrap', (_req, res) => {
  const tps3rUnits = db.prepare('SELECT * FROM tps3r_units ORDER BY id').all();
  const households = db.prepare('SELECT * FROM households ORDER BY id').all();
  const priceIndices = db.prepare('SELECT * FROM price_indices ORDER BY id').all();
  const collectors = db.prepare('SELECT * FROM collectors ORDER BY id').all();
  res.json({ tps3rUnits, households, priceIndices, collectors });
});

// Idempotent sync transaksi offline dari IndexedDB
app.post('/api/sync/weighings', (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  const priceRows = db.prepare('SELECT fraction_type, median_price_rp FROM price_indices').all();
  const priceMap = Object.fromEntries(priceRows.map((p) => [p.fraction_type, p.median_price_rp]));

  const results = [];
  const insertStmt = db.prepare(`
    INSERT INTO weighing_transactions (offline_uuid, household_id, tps3r_id, fraction_type, weight_kg, grade, is_sorted_binary, points_earned, photo_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const updateBalance = db.prepare('UPDATE households SET points_balance = points_balance + ? WHERE id = ?');

  for (const item of items) {
    const existing = db.prepare('SELECT id FROM weighing_transactions WHERE offline_uuid = ?').get(item.offline_uuid);
    if (existing) {
      results.push({ offline_uuid: item.offline_uuid, status: 'ALREADY_SYNCED' });
      continue;
    }
    if ((item.grade === 'B' || item.grade === 'C') && !item.photo_url) {
      results.push({ offline_uuid: item.offline_uuid, status: 'REJECTED_NO_PHOTO' });
      continue;
    }
    const factor = GRADE_FACTOR[item.grade] ?? 1.0;
    const refPrice = priceMap[item.fraction_type] ?? 0;
    const points = Math.round(Number(item.weight_kg) * factor * refPrice);

    insertStmt.run(
      item.offline_uuid,
      item.household_id,
      item.tps3r_id,
      item.fraction_type,
      item.weight_kg,
      item.grade,
      item.is_sorted_binary ? 1 : 0,
      points,
      item.photo_url || null
    );
    updateBalance.run(points, item.household_id);
    results.push({ offline_uuid: item.offline_uuid, status: 'SYNCED', points_earned: points });
  }

  res.json({ syncedCount: results.filter((r) => r.status === 'SYNCED').length, results });
});

// Daftar batch QR
app.get('/api/batches', (_req, res) => {
  const rows = db
    .prepare(`
      SELECT b.*, t.name AS tps3r_name
      FROM waste_batches b
      JOIN tps3r_units t ON t.id = b.tps3r_id
      ORDER BY b.id DESC
    `)
    .all();
  res.json(rows);
});

// Indeks harga referensi (Aggregated Price Index)
app.get('/api/price-indices', (_req, res) => {
  const rows = db.prepare('SELECT * FROM price_indices ORDER BY id').all();
  res.json(rows);
});

// Rekonsiliasi Residu TPS3R vs TPA
app.get('/api/disposals', (_req, res) => {
  const rows = db
    .prepare(`
      SELECT d.*, t.name AS tps3r_name
      FROM disposal_records d
      JOIN tps3r_units t ON t.id = d.tps3r_id
      ORDER BY d.id DESC
    `)
    .all();
  res.json(rows);
});

// Ringkasan KPI MOV untuk Dashboard Dinas LH & Koperasi
app.get('/api/dashboard/mov', (_req, res) => {
  const hhStats = db.prepare('SELECT COUNT(*) AS total, SUM(is_active) AS active FROM households').get();
  const txStats = db.prepare('SELECT COUNT(*) AS count, COALESCE(SUM(weight_kg), 0) AS total_kg FROM weighing_transactions').get();
  const dispStats = db.prepare('SELECT COALESCE(AVG(variance_pct), 0) AS avg_var FROM disposal_records').get();

  res.json({
    baseline: { tpaTonPerMonth: 900, contaminationPct: 28, costPerTonRp: 420000, massBalancePct: 75, activeHouseholdPct: 30 },
    current: {
      activeHouseholdPct: hhStats.total ? Math.round((hhStats.active / hhStats.total) * 100) : 0,
      totalCollectedKg: txStats.total_kg,
      transactionCount: txStats.count,
      avgTpaVariancePct: Number(dispStats.avg_var.toFixed(2))
    }
  });
});

// Audit Log SHA-256 (Append-Only)
app.get('/api/audit-logs', (_req, res) => {
  const rows = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 50').all();
  res.json(rows);
});

app.listen(PORT, () => {
  console.log(`SirkularNusantara Backend berjalan di http://localhost:${PORT}`);
});

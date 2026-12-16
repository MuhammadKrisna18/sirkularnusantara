import { db, initSchema, appendAuditLog } from './database.js';
import { fileURLToPath } from 'node:url';

const SAMPLE_PHOTO_PROOF =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">' +
      '<rect width="320" height="200" fill="#fef3c7"/>' +
      '<rect x="16" y="16" width="288" height="168" rx="8" fill="#ffffff" stroke="#d97706" stroke-width="2"/>' +
      '<text x="32" y="54" font-family="sans-serif" font-size="16" font-weight="bold" fill="#92400e">BUKTI FOTO TIMBANGAN</text>' +
      '<text x="32" y="84" font-family="sans-serif" font-size="13" fill="#334155">Grade B (Kontaminasi 8% - Sisa Makanan)</text>' +
      '<text x="32" y="112" font-family="sans-serif" font-size="12" fill="#475569">Lokasi: TPS3R Sukamaju (Pilot 1)</text>' +
      '<text x="32" y="140" font-family="sans-serif" font-size="12" fill="#475569">Nota #SN-2026-002 | Terverifikasi</text>' +
    '</svg>'
  );

export function seedDatabase({ force = false } = {}) {
  initSchema();

  const existing = db.prepare('SELECT COUNT(*) AS cnt FROM tps3r_units').get();
  if (existing.cnt > 0 && !force) {
    return { seeded: false, message: 'Database sudah memiliki data awal.' };
  }

  if (force) {
    db.exec(`
      DELETE FROM audit_logs;
      DELETE FROM disposal_records;
      DELETE FROM collector_transactions;
      DELETE FROM weighing_transactions;
      DELETE FROM waste_batches;
      DELETE FROM price_indices;
      DELETE FROM collectors;
      DELETE FROM households;
      DELETE FROM tps3r_units;
      DELETE FROM sqlite_sequence;
    `);
  }

  const tps3rList = [
    ['TPS-01', 'TPS3R Sukamaju', 'Desa Sukamaju', 6.5, 1, 1],
    ['TPS-02', 'TPS3R Mekarsari', 'Desa Mekarsari', 5.5, 1, 1],
    ['TPS-03', 'TPS3R Sumberrejo', 'Desa Sumberrejo', 6.0, 1, 1],
    ['TPS-04', 'TPS3R Banyubiru', 'Desa Banyubiru', 5.0, 0, 1],
    ['TPS-05', 'TPS3R Kaligede', 'Desa Kaligede', 4.5, 0, 0],
    ['TPS-06', 'TPS3R Karanganyar', 'Desa Karanganyar', 5.0, 0, 1],
    ['TPS-07', 'TPS3R Wonogiri Wetan', 'Desa Wonogiri', 5.5, 0, 1],
    ['TPS-08', 'TPS3R Sidomulyo', 'Desa Sidomulyo', 4.5, 0, 0],
    ['TPS-09', 'TPS3R Ngadirejo', 'Desa Ngadirejo', 5.0, 0, 1],
    ['TPS-10', 'TPS3R Jatisari', 'Desa Jatisari', 5.0, 0, 1],
    ['TPS-11', 'TPS3R Tegalrejo', 'Desa Tegalrejo', 4.0, 0, 0],
    ['TPS-12', 'TPS3R Purwosari', 'Desa Purwosari', 5.5, 0, 1]
  ];
  const insertTps = db.prepare(`
    INSERT INTO tps3r_units (code, name, village_name, capacity_ton, is_pilot, wifi_sync_enabled)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const row of tps3rList) insertTps.run(...row);

  const households = [
    [1, 'KK-001', '101', 'RT 01 / RW 02', 'Bapak Slamet Riyadi', 1, 36250],
    [1, 'KK-002', '102', 'RT 01 / RW 02', 'Ibu Siti Aminah', 1, 23400],
    [2, 'KK-003', '201', 'RT 03 / RW 01', 'Bapak Agus Santoso', 1, 54000]
  ];
  const insertHh = db.prepare(`
    INSERT INTO households (tps3r_id, barcode_id, house_short_code, rt_rw, head_name, is_active, points_balance)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const h of households) insertHh.run(...h);

  const collectors = [
    ['PGP-01', 'Lapak Berkah Jaya (Pak Haryanto)', 'Zona Utara (Sukamaju)'],
    ['PGP-02', 'UD Maju Bersama (Bu Hartini)', 'Zona Tengah (Mekarsari)'],
    ['PGP-03', 'CV Daur Lestari (Pak Joko)', 'Zona Selatan (Sumberrejo)']
  ];
  const insertCol = db.prepare('INSERT INTO collectors (code, name, area) VALUES (?, ?, ?)');
  for (const c of collectors) insertCol.run(...c);

  const prices = [
    ['ORGANIK', 400, 700, 550],
    ['PLASTIK', 2200, 3600, 2900],
    ['LOGAM', 4500, 7500, 6000],
    ['KERTAS', 1500, 2400, 1950],
    ['RESIDU', 0, 0, 0]
  ];
  const insertPrice = db.prepare(`
    INSERT INTO price_indices (fraction_type, min_price_rp, max_price_rp, median_price_rp)
    VALUES (?, ?, ?, ?)
  `);
  for (const p of prices) insertPrice.run(...p);

  const batches = [
    ['SN-QR-2026-001', 1, 'PLASTIK', 12.5, 12.5, 'A', 3.0, null, 'RECEIVED_LOCKED'],
    ['SN-QR-2026-002', 1, 'KERTAS', 15.0, 12.0, 'B', 10.0, SAMPLE_PHOTO_PROOF, 'WEIGHED']
  ];
  const insertBatch = db.prepare(`
    INSERT INTO waste_batches (batch_qr_code, tps3r_id, fraction_type, gross_weight_kg, net_weight_kg, grade, contamination_pct, photo_proof_url, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const b of batches) insertBatch.run(...b);

  const weighings = [
    ['seed-uuid-001', 1, 1, 1, 'PLASTIK', 12.5, 'A', 1, 36250, null],
    ['seed-uuid-002', 2, 1, 2, 'KERTAS', 15.0, 'B', 1, 23400, SAMPLE_PHOTO_PROOF],
    ['seed-uuid-003', 3, 2, null, 'LOGAM', 9.0, 'A', 1, 54000, null]
  ];
  const insertWeighing = db.prepare(`
    INSERT INTO weighing_transactions (offline_uuid, household_id, tps3r_id, batch_id, fraction_type, weight_kg, grade, is_sorted_binary, points_earned, photo_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const w of weighings) insertWeighing.run(...w);

  db.prepare(`
    INSERT INTO collector_transactions (collector_id, batch_id, private_price_per_kg, total_value_private, notes)
    VALUES (?, ?, ?, ?, ?)
  `).run(1, 1, 3250, 40625, 'Sudah dibeli Lapak Berkah Jaya (QR terkunci)');

  const disposals = [
    [1, 1850, 1880, 1.62, 'K 8124 AB'],
    [2, 1420, 1495, 5.28, 'K 8390 CD'],
    [3, 1600, 1625, 1.56, 'K 8511 EF']
  ];
  const insertDisp = db.prepare(`
    INSERT INTO disposal_records (tps3r_id, tps3r_residue_kg, tpa_weighbridge_kg, variance_pct, truck_plate)
    VALUES (?, ?, ?, ?, ?)
  `);
  for (const d of disposals) insertDisp.run(...d);

  appendAuditLog({
    actorRole: 'KOPERASI',
    actorId: 'KOP-ADMIN',
    action: 'SEED_INITIAL_DATA',
    entityName: 'system',
    entityId: '0',
    payload: { tps3rCount: 12, pilotCount: 3, householdsCount: 3 }
  });
  appendAuditLog({
    actorRole: 'PENGEPUL',
    actorId: '1',
    action: 'LOCK_BATCH_QR',
    entityName: 'waste_batches',
    entityId: 'SN-QR-2026-001',
    payload: { status: 'RECEIVED_LOCKED' }
  });

  return { seeded: true, message: 'Seed data berhasil dimuat.' };
}

const isMain = process.argv[1] === fileURLToPath(import.meta.url);
if (isMain) {
  const res = seedDatabase({ force: true });
  console.log(res.message);
}

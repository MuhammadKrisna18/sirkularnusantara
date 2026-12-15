import Dexie from 'dexie';

export const offlineDb = new Dexie('SirkularNusantaraLocalDB');

offlineDb.version(1).stores({
  tps3rUnits: 'id, code, village_name, is_pilot',
  households: 'id, tps3r_id, barcode_id, house_short_code',
  collectors: 'id, code',
  priceIndices: 'id, fraction_type',
  pendingWeighings: '++localId, offline_uuid, household_id, tps3r_id, synced',
  weighingTransactions: '++id, offline_uuid, household_id, tps3r_id, batch_id, fraction_type',
  wasteBatches: '++id, batch_qr_code, tps3r_id, status',
  collectorTransactions: '++id, collector_id, batch_id',
  disposalRecords: '++id, tps3r_id',
  auditLogs: '++id, actor_role, action'
});

const SAMPLE_PHOTO_PROOF =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">' +
      '<rect width="320" height="200" fill="#fef3c7"/>' +
      '<rect x="16" y="16" width="288" height="168" rx="8" fill="#ffffff" stroke="#d97706" stroke-width="2"/>' +
      '<text x="32" y="54" font-family="sans-serif" font-size="16" font-weight="bold" fill="#92400e">BUKTI FOTO TIMBANGAN</text>' +
      '<text x="32" y="84" font-family="sans-serif" font-size="13" fill="#334155">Grade B (Kontaminasi 8% - Sisa Makanan)</text>' +
      '<text x="32" y="112" font-family="sans-serif" font-size="12" fill="#475569">Lokasi: TPS3R Sukamaju (Pilot 1)</text>' +
      '<text x="32" y="140" font-family="sans-serif" font-size="12" fill="#475569">Nota #SN-2026-001 | Terverifikasi</text>' +
    '</svg>'
  );

const SEED_TPS3R = [
  { id: 1, code: 'TPS-01', name: 'TPS3R Sukamaju', village_name: 'Desa Sukamaju', capacity_ton: 6.5, is_pilot: 1, wifi_sync_enabled: 1 },
  { id: 2, code: 'TPS-02', name: 'TPS3R Mekarsari', village_name: 'Desa Mekarsari', capacity_ton: 5.5, is_pilot: 1, wifi_sync_enabled: 1 },
  { id: 3, code: 'TPS-03', name: 'TPS3R Sumberrejo', village_name: 'Desa Sumberrejo', capacity_ton: 6.0, is_pilot: 1, wifi_sync_enabled: 1 },
  { id: 4, code: 'TPS-04', name: 'TPS3R Banyubiru', village_name: 'Desa Banyubiru', capacity_ton: 5.0, is_pilot: 0, wifi_sync_enabled: 1 },
  { id: 5, code: 'TPS-05', name: 'TPS3R Kaligede', village_name: 'Desa Kaligede', capacity_ton: 4.5, is_pilot: 0, wifi_sync_enabled: 0 },
  { id: 6, code: 'TPS-06', name: 'TPS3R Karanganyar', village_name: 'Desa Karanganyar', capacity_ton: 5.0, is_pilot: 0, wifi_sync_enabled: 1 },
  { id: 7, code: 'TPS-07', name: 'TPS3R Wonogiri Wetan', village_name: 'Desa Wonogiri', capacity_ton: 5.5, is_pilot: 0, wifi_sync_enabled: 1 },
  { id: 8, code: 'TPS-08', name: 'TPS3R Sidomulyo', village_name: 'Desa Sidomulyo', capacity_ton: 4.5, is_pilot: 0, wifi_sync_enabled: 0 },
  { id: 9, code: 'TPS-09', name: 'TPS3R Ngadirejo', village_name: 'Desa Ngadirejo', capacity_ton: 5.0, is_pilot: 0, wifi_sync_enabled: 1 },
  { id: 10, code: 'TPS-10', name: 'TPS3R Jatisari', village_name: 'Desa Jatisari', capacity_ton: 5.0, is_pilot: 0, wifi_sync_enabled: 1 },
  { id: 11, code: 'TPS-11', name: 'TPS3R Tegalrejo', village_name: 'Desa Tegalrejo', capacity_ton: 4.0, is_pilot: 0, wifi_sync_enabled: 0 },
  { id: 12, code: 'TPS-12', name: 'TPS3R Purwosari', village_name: 'Desa Purwosari', capacity_ton: 5.5, is_pilot: 0, wifi_sync_enabled: 1 }
];

const SEED_HOUSEHOLDS = [
  { id: 1, tps3r_id: 1, barcode_id: 'KK-001', house_short_code: '101', rt_rw: 'RT 01 / RW 02', head_name: 'Bapak Slamet Riyadi', is_active: 1, points_balance: 48500 },
  { id: 2, tps3r_id: 1, barcode_id: 'KK-002', house_short_code: '102', rt_rw: 'RT 01 / RW 02', head_name: 'Ibu Siti Aminah', is_active: 1, points_balance: 62400 },
  { id: 3, tps3r_id: 1, barcode_id: 'KK-003', house_short_code: '103', rt_rw: 'RT 02 / RW 02', head_name: 'Bapak Hendro Susilo', is_active: 1, points_balance: 21000 },
  { id: 4, tps3r_id: 1, barcode_id: 'KK-004', house_short_code: '104', rt_rw: 'RT 02 / RW 02', head_name: 'Ibu Rina Kartika', is_active: 1, points_balance: 35800 },
  { id: 5, tps3r_id: 2, barcode_id: 'KK-005', house_short_code: '201', rt_rw: 'RT 03 / RW 01', head_name: 'Bapak Agus Santoso', is_active: 1, points_balance: 54000 },
  { id: 6, tps3r_id: 2, barcode_id: 'KK-006', house_short_code: '202', rt_rw: 'RT 03 / RW 01', head_name: 'Ibu Dewi Lestari', is_active: 1, points_balance: 41200 },
  { id: 7, tps3r_id: 2, barcode_id: 'KK-007', house_short_code: '203', rt_rw: 'RT 04 / RW 01', head_name: 'Bapak Wahyu Pratama', is_active: 0, points_balance: 0 },
  { id: 8, tps3r_id: 3, barcode_id: 'KK-008', house_short_code: '301', rt_rw: 'RT 01 / RW 05', head_name: 'Ibu Sri Rahayu', is_active: 1, points_balance: 73500 },
  { id: 9, tps3r_id: 3, barcode_id: 'KK-009', house_short_code: '302', rt_rw: 'RT 01 / RW 05', head_name: 'Bapak Bambang Wijaya', is_active: 1, points_balance: 29000 },
  { id: 10, tps3r_id: 3, barcode_id: 'KK-010', house_short_code: '303', rt_rw: 'RT 02 / RW 05', head_name: 'Ibu Yulianti', is_active: 1, points_balance: 51200 }
];

const SEED_COLLECTORS = [
  { id: 1, code: 'PGP-01', name: 'Lapak Berkah Jaya (Pak Haryanto)', area: 'Zona Utara (Sukamaju)' },
  { id: 2, code: 'PGP-02', name: 'UD Maju Bersama (Bu Hartini)', area: 'Zona Tengah (Mekarsari)' },
  { id: 3, code: 'PGP-03', name: 'CV Daur Lestari (Pak Joko)', area: 'Zona Selatan (Sumberrejo)' }
];

const SEED_PRICES = [
  { id: 1, fraction_type: 'ORGANIK', min_price_rp: 400, max_price_rp: 700, median_price_rp: 550, effective_date: '2026-12-15' },
  { id: 2, fraction_type: 'PLASTIK', min_price_rp: 2200, max_price_rp: 3600, median_price_rp: 2900, effective_date: '2026-12-15' },
  { id: 3, fraction_type: 'LOGAM', min_price_rp: 4500, max_price_rp: 7500, median_price_rp: 6000, effective_date: '2026-12-15' },
  { id: 4, fraction_type: 'KERTAS', min_price_rp: 1500, max_price_rp: 2400, median_price_rp: 1950, effective_date: '2026-12-15' },
  { id: 5, fraction_type: 'RESIDU', min_price_rp: 0, max_price_rp: 0, median_price_rp: 0, effective_date: '2026-12-15' }
];

const SEED_BATCHES = [
  { id: 1, batch_qr_code: 'SN-QR-2026-001', tps3r_id: 1, fraction_type: 'PLASTIK', gross_weight_kg: 120, net_weight_kg: 114, grade: 'A', contamination_pct: 4, photo_proof_url: null, status: 'RECEIVED_LOCKED', created_at: '2026-12-14 08:00:00' },
  { id: 2, batch_qr_code: 'SN-QR-2026-002', tps3r_id: 1, fraction_type: 'KERTAS', gross_weight_kg: 85, net_weight_kg: 76.5, grade: 'B', contamination_pct: 10, photo_proof_url: SAMPLE_PHOTO_PROOF, status: 'WEIGHED', created_at: '2026-12-14 09:00:00' },
  { id: 3, batch_qr_code: 'SN-QR-2026-003', tps3r_id: 2, fraction_type: 'LOGAM', gross_weight_kg: 45, net_weight_kg: 44, grade: 'A', contamination_pct: 2, photo_proof_url: null, status: 'DISPATCHED', created_at: '2026-12-14 10:00:00' },
  { id: 4, batch_qr_code: 'SN-QR-2026-004', tps3r_id: 3, fraction_type: 'ORGANIK', gross_weight_kg: 210, net_weight_kg: 189, grade: 'B', contamination_pct: 10, photo_proof_url: SAMPLE_PHOTO_PROOF, status: 'CREATED', created_at: '2026-12-14 11:00:00' }
];

const SEED_WEIGHINGS = [
  { id: 1, offline_uuid: 'seed-uuid-001', household_id: 1, tps3r_id: 1, batch_id: 1, fraction_type: 'PLASTIK', weight_kg: 12.5, grade: 'A', is_sorted_binary: 1, points_earned: 36250, photo_url: null },
  { id: 2, offline_uuid: 'seed-uuid-002', household_id: 2, tps3r_id: 1, batch_id: 2, fraction_type: 'KERTAS', weight_kg: 15.0, grade: 'B', is_sorted_binary: 1, points_earned: 23400, photo_url: SAMPLE_PHOTO_PROOF },
  { id: 3, offline_uuid: 'seed-uuid-003', household_id: 5, tps3r_id: 2, batch_id: 3, fraction_type: 'LOGAM', weight_kg: 9.0, grade: 'A', is_sorted_binary: 1, points_earned: 54000, photo_url: null },
  { id: 4, offline_uuid: 'seed-uuid-004', household_id: 8, tps3r_id: 3, batch_id: 4, fraction_type: 'ORGANIK', weight_kg: 22.0, grade: 'B', is_sorted_binary: 1, points_earned: 9680, photo_url: SAMPLE_PHOTO_PROOF }
];

const SEED_COLLECTOR_TX = [
  { id: 1, collector_id: 1, batch_id: 1, private_price_per_kg: 3250, total_value_private: 370500, notes: 'Harga beli privat Lapak Berkah Jaya' }
];

const SEED_DISPOSALS = [
  { id: 1, tps3r_id: 1, tps3r_residue_kg: 1850, tpa_weighbridge_kg: 1880, variance_pct: 1.62, truck_plate: 'K 8124 AB' },
  { id: 2, tps3r_id: 2, tps3r_residue_kg: 1420, tpa_weighbridge_kg: 1495, variance_pct: 5.28, truck_plate: 'K 8390 CD' },
  { id: 3, tps3r_id: 3, tps3r_residue_kg: 1600, tpa_weighbridge_kg: 1625, variance_pct: 1.56, truck_plate: 'K 8511 EF' }
];

async function sha256Hex(text) {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = new TextEncoder().encode(text);
    const hash = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 0;
  for (let i = 0; i < text.length; i++) {
    h = (h * 31 + text.charCodeAt(i)) >>> 0;
  }
  return h.toString(16).padStart(64, '0');
}

export async function appendLocalAuditLog({ actorRole, actorId, action, entityName, entityId, payload }) {
  const all = await offlineDb.auditLogs.orderBy('id').reverse().limit(1).toArray();
  const prevHash = all.length > 0 ? all[0].record_hash : 'GENESIS_0000000000000000';
  const payloadJson = JSON.stringify(payload ?? {});
  const recordHash = await sha256Hex(`${prevHash}|${actorRole}|${actorId}|${action}|${entityName}|${entityId}|${payloadJson}`);
  await offlineDb.auditLogs.add({
    actor_role: actorRole,
    actor_id: String(actorId),
    action,
    entity_name: entityName,
    entity_id: String(entityId),
    payload_json: payloadJson,
    prev_hash: prevHash,
    record_hash: recordHash,
    created_at: new Date().toISOString()
  });
  return recordHash;
}

export async function seedLocalFallbackIfEmpty() {
  const count = await offlineDb.tps3rUnits.count();
  if (count > 0) return;
  await offlineDb.transaction(
    'rw',
    [
      offlineDb.tps3rUnits,
      offlineDb.households,
      offlineDb.collectors,
      offlineDb.priceIndices,
      offlineDb.wasteBatches,
      offlineDb.weighingTransactions,
      offlineDb.collectorTransactions,
      offlineDb.disposalRecords,
      offlineDb.auditLogs
    ],
    async () => {
      await offlineDb.tps3rUnits.bulkPut(SEED_TPS3R);
      await offlineDb.households.bulkPut(SEED_HOUSEHOLDS);
      await offlineDb.collectors.bulkPut(SEED_COLLECTORS);
      await offlineDb.priceIndices.bulkPut(SEED_PRICES);
      await offlineDb.wasteBatches.bulkPut(SEED_BATCHES);
      await offlineDb.weighingTransactions.bulkPut(SEED_WEIGHINGS);
      await offlineDb.collectorTransactions.bulkPut(SEED_COLLECTOR_TX);
      await offlineDb.disposalRecords.bulkPut(SEED_DISPOSALS);
    }
  );
  await appendLocalAuditLog({
    actorRole: 'KOPERASI',
    actorId: 'KOP-ADMIN',
    action: 'SEED_INITIAL_DATA',
    entityName: 'system',
    entityId: '0',
    payload: { tps3rCount: 12, pilotCount: 3, householdsCount: 10 }
  });
  await appendLocalAuditLog({
    actorRole: 'PENGEPUL',
    actorId: '1',
    action: 'LOCK_BATCH_QR',
    entityName: 'waste_batches',
    entityId: 'SN-QR-2026-001',
    payload: { status: 'RECEIVED_LOCKED' }
  });
}

export async function cacheBootstrapData(data) {
  return data;
}

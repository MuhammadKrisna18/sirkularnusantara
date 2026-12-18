import { offlineDb, seedLocalFallbackIfEmpty, appendLocalAuditLog } from '../db/offlineDb';

const GRADE_FACTOR = { A: 1.0, B: 0.8, C: 0.5 };

async function ensureSeeded() {
  await seedLocalFallbackIfEmpty();
}

export async function fetchBootstrap() {
  await ensureSeeded();
  const [tps3rUnits, households, priceIndices, collectors] = await Promise.all([
    offlineDb.tps3rUnits.orderBy('id').toArray(),
    offlineDb.households.orderBy('id').toArray(),
    offlineDb.priceIndices.orderBy('id').toArray(),
    offlineDb.collectors.orderBy('id').toArray()
  ]);
  return { tps3rUnits, households, priceIndices, collectors };
}

export async function syncPendingWeighings(role = 'OPERATOR', actorId = 'TPS3R-OP') {
  await ensureSeeded();
  const pending = await offlineDb.pendingWeighings.where('synced').equals(0).toArray();
  if (pending.length === 0) return { syncedCount: 0, results: [] };

  const prices = await offlineDb.priceIndices.toArray();
  const priceMap = Object.fromEntries(prices.map((p) => [p.fraction_type, p.median_price_rp]));
  const results = [];

  for (const item of pending) {
    const existing = await offlineDb.weighingTransactions.where('offline_uuid').equals(item.offline_uuid).first();
    if (existing) {
      await offlineDb.pendingWeighings.where('offline_uuid').equals(item.offline_uuid).modify({ synced: 1 });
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

    await offlineDb.weighingTransactions.add({
      offline_uuid: item.offline_uuid,
      household_id: Number(item.household_id),
      tps3r_id: Number(item.tps3r_id),
      batch_id: null,
      fraction_type: item.fraction_type,
      weight_kg: Number(item.weight_kg),
      grade: item.grade,
      is_sorted_binary: item.is_sorted_binary ? 1 : 0,
      points_earned: points,
      photo_url: item.photo_url || null
    });

    const hh = await offlineDb.households.get(Number(item.household_id));
    if (hh) {
      await offlineDb.households.update(hh.id, {
        points_balance: Number(hh.points_balance || 0) + points,
        is_active: 1
      });
    }

    await offlineDb.pendingWeighings.where('offline_uuid').equals(item.offline_uuid).modify({ synced: 1 });
    await appendLocalAuditLog({
      actorRole: role,
      actorId,
      action: 'SYNC_WEIGHING',
      entityName: 'weighing_transactions',
      entityId: item.offline_uuid,
      payload: {
        household_id: item.household_id,
        fraction_type: item.fraction_type,
        weight_kg: item.weight_kg,
        grade: item.grade,
        points_earned: points
      }
    });

    results.push({ offline_uuid: item.offline_uuid, status: 'SYNCED', points_earned: points });
  }

  return { syncedCount: results.filter((r) => r.status === 'SYNCED').length, results };
}

export async function fetchDashboardMov() {
  await ensureSeeded();
  const [households, weighings, disposals] = await Promise.all([
    offlineDb.households.toArray(),
    offlineDb.weighingTransactions.toArray(),
    offlineDb.disposalRecords.toArray()
  ]);

  const activeCount = households.filter((h) => h.is_active).length;
  const totalCollectedKg = weighings.reduce((s, w) => s + Number(w.weight_kg || 0), 0);
  const avgVar = disposals.length
    ? disposals.reduce((s, d) => s + Number(d.variance_pct || 0), 0) / disposals.length
    : 0;

  return {
    baseline: { tpaTonPerMonth: 900, contaminationPct: 28, costPerTonRp: 420000, massBalancePct: 75, activeHouseholdPct: 30 },
    current: {
      activeHouseholdPct: households.length ? Math.round((activeCount / households.length) * 100) : 0,
      totalCollectedKg: Number(totalCollectedKg.toFixed(2)),
      transactionCount: weighings.length,
      avgTpaVariancePct: Number(avgVar.toFixed(2))
    }
  };
}

export async function fetchUnbatchedWeighings(tps3rId, fraction) {
  await ensureSeeded();
  const [weighings, households, units] = await Promise.all([
    offlineDb.weighingTransactions.toArray(),
    offlineDb.households.toArray(),
    offlineDb.tps3rUnits.toArray()
  ]);
  const hhMap = Object.fromEntries(households.map((h) => [h.id, h]));
  const unitMap = Object.fromEntries(units.map((u) => [u.id, u]));

  return weighings
    .filter((w) => {
      if (w.batch_id !== null && w.batch_id !== undefined) return false;
      if (tps3rId && Number(w.tps3r_id) !== Number(tps3rId)) return false;
      if (fraction && w.fraction_type !== fraction) return false;
      return true;
    })
    .reverse()
    .map((w) => {
      const hh = hhMap[w.household_id] || {};
      const u = unitMap[w.tps3r_id] || {};
      return {
        ...w,
        barcode_id: hh.barcode_id || '-',
        house_short_code: hh.house_short_code || '-',
        head_name: hh.head_name || 'Warga',
        tps3r_name: u.name || 'TPS3R'
      };
    });
}

export async function fetchBatches() {
  await ensureSeeded();
  const [batches, units] = await Promise.all([
    offlineDb.wasteBatches.orderBy('id').reverse().toArray(),
    offlineDb.tps3rUnits.toArray()
  ]);
  const unitMap = Object.fromEntries(units.map((u) => [u.id, u]));
  return batches.map((b) => ({ ...b, tps3r_name: unitMap[b.tps3r_id]?.name || 'TPS3R' }));
}

export async function createBatchQr(payload, role = 'OPERATOR') {
  await ensureSeeded();
  const gross = Number(payload.gross_weight_kg);
  if (!Number.isFinite(gross) || gross <= 0) {
    throw new Error('Berat kotor harus lebih dari 0 kg.');
  }
  if ((payload.grade === 'B' || payload.grade === 'C') && !payload.photo_proof_url) {
    throw new Error('Wajib lampirkan foto bukti untuk Grade B atau C.');
  }
  const factor = GRADE_FACTOR[payload.grade] ?? 1.0;
  const contaminationPct = payload.grade === 'A' ? 3 : payload.grade === 'B' ? 10 : 20;
  const netWeightKg = Number((gross * factor).toFixed(2));
  const qrCode = `SN-QR-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 900))}-${Date.now().toString().slice(-3)}`;

  const batchId = await offlineDb.wasteBatches.add({
    batch_qr_code: qrCode,
    tps3r_id: Number(payload.tps3r_id),
    fraction_type: payload.fraction_type,
    gross_weight_kg: gross,
    net_weight_kg: netWeightKg,
    grade: payload.grade,
    contamination_pct: contaminationPct,
    photo_proof_url: payload.photo_proof_url || null,
    status: 'CREATED',
    created_at: new Date().toISOString()
  });

  if (Array.isArray(payload.weighing_ids) && payload.weighing_ids.length > 0) {
    for (const wid of payload.weighing_ids) {
      await offlineDb.weighingTransactions.update(Number(wid), { batch_id: batchId });
    }
  }

  const unit = await offlineDb.tps3rUnits.get(Number(payload.tps3r_id));
  const batch = await offlineDb.wasteBatches.get(batchId);
  await appendLocalAuditLog({
    actorRole: role,
    actorId: 'TPS3R-OP',
    action: 'CREATE_BATCH_QR',
    entityName: 'waste_batches',
    entityId: qrCode,
    payload: { tps3r_id: payload.tps3r_id, fraction_type: payload.fraction_type, gross_weight_kg: gross, grade: payload.grade }
  });

  return { ok: true, batch: { ...batch, tps3r_name: unit?.name || 'TPS3R' } };
}

export async function scanBatchQr(batchQrCode, nextStatus = 'RECEIVED_LOCKED', role = 'OPERATOR') {
  await ensureSeeded();
  const code = String(batchQrCode || '').trim();
  const batch = await offlineDb.wasteBatches.where('batch_qr_code').equals(code).first();
  if (!batch) {
    return { status: 404, ok: false, reason: 'BATCH_NOT_FOUND', message: `Batch QR ${code} tidak ditemukan.` };
  }
  if (batch.status === 'RECEIVED_LOCKED') {
    await appendLocalAuditLog({
      actorRole: role,
      actorId: 'TPS3R-OP',
      action: 'REJECT_DOUBLE_SCAN',
      entityName: 'waste_batches',
      entityId: code,
      payload: { current_status: batch.status }
    });
    return {
      status: 409,
      ok: false,
      reason: 'BATCH_ALREADY_LOCKED',
      message: `DITOLAK: Batch ${code} sudah berstatus RECEIVED_LOCKED. Klaim ganda diblokir sistem.`
    };
  }
  await offlineDb.wasteBatches.update(batch.id, { status: nextStatus });
  await appendLocalAuditLog({
    actorRole: role,
    actorId: 'TPS3R-OP',
    action: 'SCAN_BATCH_QR',
    entityName: 'waste_batches',
    entityId: code,
    payload: { from_status: batch.status, to_status: nextStatus }
  });
  const updated = await offlineDb.wasteBatches.get(batch.id);
  return { status: 200, ok: true, batch: updated, message: `Batch ${code} berhasil diproses menjadi ${nextStatus}.` };
}

export async function fetchMassBalance() {
  await ensureSeeded();
  const [units, weighings, batches, disposals] = await Promise.all([
    offlineDb.tps3rUnits.orderBy('id').toArray(),
    offlineDb.weighingTransactions.toArray(),
    offlineDb.wasteBatches.toArray(),
    offlineDb.disposalRecords.toArray()
  ]);

  return units
    .filter((u) => u.is_pilot === 1 || weighings.some((w) => w.tps3r_id === u.id))
    .map((u) => {
      const input_kg = weighings.filter((w) => w.tps3r_id === u.id).reduce((s, w) => s + Number(w.weight_kg), 0);
      const sorted_output_kg = batches
        .filter((b) => b.tps3r_id === u.id && b.fraction_type !== 'RESIDU')
        .reduce((s, b) => s + Number(b.gross_weight_kg), 0);
      const residue_kg = disposals.filter((d) => d.tps3r_id === u.id).reduce((s, d) => s + Number(d.tps3r_residue_kg), 0);
      return {
        tps3r_id: u.id,
        code: u.code,
        name: u.name,
        is_pilot: u.is_pilot,
        input_kg: Number(input_kg.toFixed(2)),
        sorted_output_kg: Number(sorted_output_kg.toFixed(2)),
        residue_kg: Number(residue_kg.toFixed(2))
      };
    });
}

export async function fetchDisposals() {
  await ensureSeeded();
  const [disposals, units] = await Promise.all([
    offlineDb.disposalRecords.orderBy('id').reverse().toArray(),
    offlineDb.tps3rUnits.toArray()
  ]);
  const unitMap = Object.fromEntries(units.map((u) => [u.id, u]));
  return disposals.map((d) => ({ ...d, tps3r_name: unitMap[d.tps3r_id]?.name || 'TPS3R' }));
}

export async function recordDisposal(payload, role = 'OPERATOR') {
  await ensureSeeded();
  const tps = Number(payload.tps3r_residue_kg);
  const tpa = Number(payload.tpa_weighbridge_kg);
  if (!Number.isFinite(tps) || tps <= 0 || !Number.isFinite(tpa) || tpa < 0) {
    throw new Error('Data berat residu tidak valid.');
  }
  const variance_pct = Number(((Math.abs(tpa - tps) / tps) * 100).toFixed(2));
  const isAlert = variance_pct > 3.0;
  const id = await offlineDb.disposalRecords.add({
    tps3r_id: Number(payload.tps3r_id),
    tps3r_residue_kg: tps,
    tpa_weighbridge_kg: tpa,
    variance_pct,
    truck_plate: String(payload.truck_plate || 'K 8000 SN').toUpperCase()
  });
  const unit = await offlineDb.tps3rUnits.get(Number(payload.tps3r_id));
  const record = await offlineDb.disposalRecords.get(id);
  await appendLocalAuditLog({
    actorRole: role,
    actorId: 'TPS3R-OP',
    action: 'RECORD_DISPOSAL_TPA',
    entityName: 'disposal_records',
    entityId: String(id),
    payload: { variance_pct, is_alert: isAlert }
  });
  return { ok: true, record: { ...record, tps3r_name: unit?.name || 'TPS3R' }, isAlert };
}

export async function fetchCollectorTransactions(collectorId, role = 'PENGEPUL') {
  if (role !== 'PENGEPUL') {
    throw new Error('Akses ditolak: harga beli pribadi pengepul bersifat privat.');
  }
  await ensureSeeded();
  const [txs, batches, units] = await Promise.all([
    offlineDb.collectorTransactions.where('collector_id').equals(Number(collectorId)).reverse().toArray(),
    offlineDb.wasteBatches.toArray(),
    offlineDb.tps3rUnits.toArray()
  ]);
  const batchMap = Object.fromEntries(batches.map((b) => [b.id, b]));
  const unitMap = Object.fromEntries(units.map((u) => [u.id, u]));
  return txs.map((tx) => {
    const b = batchMap[tx.batch_id] || {};
    return {
      ...tx,
      batch_qr_code: b.batch_qr_code || '-',
      fraction_type: b.fraction_type || '-',
      net_weight_kg: b.net_weight_kg || 0,
      grade: b.grade || 'A',
      tps3r_name: unitMap[b.tps3r_id]?.name || 'TPS3R'
    };
  });
}

export async function createCollectorPurchase(payload, role = 'PENGEPUL') {
  if (role !== 'PENGEPUL') {
    throw new Error('Hanya peran Pengepul yang dapat mencatat pembelian privat.');
  }
  await ensureSeeded();
  const batch = await offlineDb.wasteBatches.where('batch_qr_code').equals(String(payload.batch_qr_code || '').trim()).first();
  if (!batch) {
    throw new Error(`Batch QR ${payload.batch_qr_code} tidak ditemukan.`);
  }
  if (batch.status === 'RECEIVED_LOCKED') {
    throw new Error(`Batch ${batch.batch_qr_code} sudah berstatus RECEIVED_LOCKED dan tidak dapat dibeli ulang.`);
  }
  const price = Number(payload.private_price_per_kg);
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error('Harga beli pengepul harus lebih dari 0.');
  }
  const priceRule = await offlineDb.priceIndices.where('fraction_type').equals(batch.fraction_type).first();
  if (priceRule && Number(priceRule.min_price_rp) > 0 && price < Number(priceRule.min_price_rp)) {
    throw new Error(
      `Harga beli ${batch.fraction_type} tidak boleh di bawah batas bawah acuan (Rp ${Number(priceRule.min_price_rp).toLocaleString('id-ID')}/kg).`
    );
  }
  const total_value_private = Math.round(Number(batch.net_weight_kg) * price);
  const id = await offlineDb.collectorTransactions.add({
    collector_id: Number(payload.collector_id),
    batch_id: batch.id,
    private_price_per_kg: price,
    total_value_private,
    notes: payload.notes || null
  });
  await offlineDb.wasteBatches.update(batch.id, { status: 'RECEIVED_LOCKED' });
  await appendLocalAuditLog({
    actorRole: role,
    actorId: String(payload.collector_id),
    action: 'COLLECTOR_HANDOVER_LOCK',
    entityName: 'waste_batches',
    entityId: batch.batch_qr_code,
    payload: { collector_id: Number(payload.collector_id), status: 'RECEIVED_LOCKED', price_privacy: 'ISOLATED' }
  });
  return { ok: true, transaction: await offlineDb.collectorTransactions.get(id) };
}

export async function fetchHouseholdLedger(householdId) {
  await ensureSeeded();
  const hh = await offlineDb.households.get(Number(householdId));
  if (!hh) throw new Error('Data KK tidak ditemukan.');
  const [units, weighings] = await Promise.all([
    offlineDb.tps3rUnits.toArray(),
    offlineDb.weighingTransactions.where('household_id').equals(Number(householdId)).reverse().toArray()
  ]);
  const unitMap = Object.fromEntries(units.map((u) => [u.id, u]));
  return {
    household: { ...hh, tps3r_name: unitMap[hh.tps3r_id]?.name || 'TPS3R' },
    transactions: weighings.map((w) => ({ ...w, tps3r_name: unitMap[w.tps3r_id]?.name || 'TPS3R' }))
  };
}

export async function fetchPriceIndices() {
  await ensureSeeded();
  return offlineDb.priceIndices.orderBy('id').toArray();
}

export async function updatePriceIndex(fraction, payload, role = 'KOPERASI') {
  if (role !== 'KOPERASI') {
    throw new Error('Hanya Koperasi yang berwenang memperbarui Indeks Harga Referensi.');
  }
  await ensureSeeded();
  const item = await offlineDb.priceIndices.where('fraction_type').equals(String(fraction).toUpperCase()).first();
  if (!item) throw new Error('Fraksi tidak ditemukan.');
  const updated = {
    min_price_rp: Number(payload.min_price_rp),
    max_price_rp: Number(payload.max_price_rp),
    median_price_rp: Number(payload.median_price_rp),
    effective_date: new Date().toISOString().slice(0, 10)
  };
  await offlineDb.priceIndices.update(item.id, updated);
  await appendLocalAuditLog({
    actorRole: role,
    actorId: 'KOP-ADMIN',
    action: 'UPDATE_PRICE_INDEX',
    entityName: 'price_indices',
    entityId: item.fraction_type,
    payload: updated
  });
  return offlineDb.priceIndices.get(item.id);
}

export async function fetchAuditLogs() {
  await ensureSeeded();
  return offlineDb.auditLogs.orderBy('id').reverse().limit(50).toArray();
}

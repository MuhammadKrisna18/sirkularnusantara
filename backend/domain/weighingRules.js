// Domain Layer Murni (KPL: Clean Architecture & DDD Invariants)
// Tidak bergantung pada Express maupun SQLite sehingga mudah diuji (unit test).

export const GRADE_FACTOR = Object.freeze({
  A: 1.0,
  B: 0.8,
  C: 0.5
});

export const VALID_FRACTIONS = Object.freeze(['ORGANIK', 'PLASTIK', 'LOGAM', 'KERTAS', 'RESIDU']);

export const BATCH_STATUS = Object.freeze({
  CREATED: 'CREATED',
  WEIGHED: 'WEIGHED',
  DISPATCHED: 'DISPATCHED',
  RECEIVED_LOCKED: 'RECEIVED_LOCKED'
});

/**
 * Menghitung poin Quality-Adjusted Net Weight (ADR-03):
 * Poin = Berat (kg) x Faktor Mutu (Grade A/B/C) x Harga Referensi
 */
export function calculateQualityAdjustedPoints(weightKg, grade, referencePriceRp) {
  const weight = Number(weightKg);
  const price = Number(referencePriceRp ?? 0);
  if (!Number.isFinite(weight) || weight <= 0) {
    throw new Error('Berat timbangan harus lebih dari 0 kg.');
  }
  const factor = GRADE_FACTOR[grade];
  if (factor === undefined) {
    throw new Error(`Grade tidak valid: ${grade}`);
  }
  return Math.round(weight * factor * price);
}

/**
 * Validasi aturan bisnis transaksi penimbangan:
 * - Berat > 0
 * - Fraksi valid
 * - Grade B atau C wajib melampirkan foto bukti (perlindungan pihak lemah)
 */
export function validateWeighingInput(item) {
  if (!item || !item.offline_uuid) {
    return { valid: false, reason: 'MISSING_OFFLINE_UUID' };
  }
  if (!VALID_FRACTIONS.includes(item.fraction_type)) {
    return { valid: false, reason: 'INVALID_FRACTION' };
  }
  const weight = Number(item.weight_kg);
  if (!Number.isFinite(weight) || weight <= 0) {
    return { valid: false, reason: 'INVALID_WEIGHT' };
  }
  if (!GRADE_FACTOR[item.grade]) {
    return { valid: false, reason: 'INVALID_GRADE' };
  }
  if ((item.grade === 'B' || item.grade === 'C') && !item.photo_url) {
    return { valid: false, reason: 'REJECTED_NO_PHOTO' };
  }
  return { valid: true, reason: null };
}

/**
 * Invariant WasteBatch (Anti-Double Counting):
 * Batch yang sudah berstatus RECEIVED_LOCKED tidak boleh dipindai ulang.
 */
export function canScanBatch(batchStatus) {
  if (batchStatus === BATCH_STATUS.RECEIVED_LOCKED) {
    return { allowed: false, reason: 'BATCH_ALREADY_LOCKED' };
  }
  return { allowed: true, reason: null };
}

/**
 * Menghitung persentase selisih residu TPS3R vs jembatan timbang TPA (DLH).
 * Memicu peringatan jika selisih > 3%.
 */
export function calculateTpaVariance(tps3rResidueKg, tpaWeighbridgeKg) {
  const tps = Number(tps3rResidueKg);
  const tpa = Number(tpaWeighbridgeKg);
  if (!Number.isFinite(tps) || tps <= 0 || !Number.isFinite(tpa) || tpa < 0) {
    throw new Error('Data berat residu tidak valid.');
  }
  const variancePct = Number(((Math.abs(tpa - tps) / tps) * 100).toFixed(2));
  return {
    variancePct,
    isAlert: variancePct > 3.0
  };
}

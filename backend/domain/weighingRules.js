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

export function validateBatchInput(input) {
  if (!input || !input.tps3r_id) {
    return { valid: false, reason: 'MISSING_TPS3R' };
  }
  if (!VALID_FRACTIONS.includes(input.fraction_type)) {
    return { valid: false, reason: 'INVALID_FRACTION' };
  }
  const gross = Number(input.gross_weight_kg);
  if (!Number.isFinite(gross) || gross <= 0) {
    return { valid: false, reason: 'INVALID_WEIGHT' };
  }
  if (!GRADE_FACTOR[input.grade]) {
    return { valid: false, reason: 'INVALID_GRADE' };
  }
  if ((input.grade === 'B' || input.grade === 'C') && !input.photo_proof_url) {
    return { valid: false, reason: 'REJECTED_NO_PHOTO' };
  }
  return { valid: true, reason: null };
}

export function calculateBatchNetWeight(grossWeightKg, grade) {
  const gross = Number(grossWeightKg);
  const factor = GRADE_FACTOR[grade] ?? 1.0;
  const contaminationPct = grade === 'A' ? 3.0 : grade === 'B' ? 10.0 : 20.0;
  return {
    netWeightKg: Number((gross * factor).toFixed(2)),
    contaminationPct
  };
}

export function canScanBatch(batchStatus) {
  if (batchStatus === BATCH_STATUS.RECEIVED_LOCKED) {
    return { allowed: false, reason: 'BATCH_ALREADY_LOCKED' };
  }
  return { allowed: true, reason: null };
}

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

export function calculatePrivatePurchaseTotal(netWeightKg, pricePerKg) {
  const weight = Number(netWeightKg);
  const price = Number(pricePerKg);
  if (!Number.isFinite(weight) || weight <= 0 || !Number.isFinite(price) || price <= 0) {
    throw new Error('Berat dan harga beli pengepul harus lebih dari 0.');
  }
  return Math.round(weight * price);
}

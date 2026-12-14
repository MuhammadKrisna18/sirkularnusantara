import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateQualityAdjustedPoints,
  validateWeighingInput,
  validateBatchInput,
  calculateBatchNetWeight,
  canScanBatch,
  calculateTpaVariance,
  calculatePrivatePurchaseTotal,
  BATCH_STATUS
} from '../domain/weighingRules.js';

describe('Domain Layer — Aturan Bisnis SirkularNusantara', () => {
  it('menghitung poin Grade A (100%), Grade B (80%), dan Grade C (50%) dengan benar', () => {
    assert.equal(calculateQualityAdjustedPoints(10, 'A', 2000), 20000);
    assert.equal(calculateQualityAdjustedPoints(10, 'B', 2000), 16000);
    assert.equal(calculateQualityAdjustedPoints(10, 'C', 2000), 10000);
  });

  it('menolak transaksi Grade B atau C tanpa foto bukti (perlindungan warga)', () => {
    const resB = validateWeighingInput({
      offline_uuid: 'u-1',
      fraction_type: 'PLASTIK',
      weight_kg: 5,
      grade: 'B',
      photo_url: null
    });
    assert.equal(resB.valid, false);
    assert.equal(resB.reason, 'REJECTED_NO_PHOTO');

    const resBWithPhoto = validateWeighingInput({
      offline_uuid: 'u-2',
      fraction_type: 'PLASTIK',
      weight_kg: 5,
      grade: 'B',
      photo_url: 'data:image/png;base64,abc'
    });
    assert.equal(resBWithPhoto.valid, true);
  });

  it('menolak pembuatan Batch QR Grade B/C tanpa foto bukti dan menghitung berat bersih', () => {
    const invalidBatch = validateBatchInput({
      tps3r_id: 1,
      fraction_type: 'KERTAS',
      gross_weight_kg: 50,
      grade: 'C',
      photo_proof_url: null
    });
    assert.equal(invalidBatch.valid, false);
    assert.equal(invalidBatch.reason, 'REJECTED_NO_PHOTO');

    const net = calculateBatchNetWeight(100, 'B');
    assert.equal(net.netWeightKg, 80);
    assert.equal(net.contaminationPct, 10);
  });

  it('menolak scan ulang Batch QR yang sudah berstatus RECEIVED_LOCKED (anti-double counting)', () => {
    const locked = canScanBatch(BATCH_STATUS.RECEIVED_LOCKED);
    assert.equal(locked.allowed, false);
    assert.equal(locked.reason, 'BATCH_ALREADY_LOCKED');

    const weighed = canScanBatch(BATCH_STATUS.WEIGHED);
    assert.equal(weighed.allowed, true);
  });

  it('mendeteksi peringatan jika selisih residu TPS3R vs TPA melebihi 3%', () => {
    const normal = calculateTpaVariance(1000, 1020);
    assert.equal(normal.variancePct, 2);
    assert.equal(normal.isAlert, false);

    const alert = calculateTpaVariance(1000, 1050);
    assert.equal(alert.variancePct, 5);
    assert.equal(alert.isAlert, true);
  });

  it('menghitung total nilai pembelian privat pengepul dengan validasi > 0', () => {
    assert.equal(calculatePrivatePurchaseTotal(114, 3250), 370500);
    assert.throws(() => calculatePrivatePurchaseTotal(100, 0));
  });
});

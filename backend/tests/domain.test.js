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

describe('Domain Layer — Specification-Based & Design by Contract', () => {
  it('menghitung poin Grade A (100%), Grade B (80%), dan Grade C (50%) dengan benar', () => {
    assert.equal(calculateQualityAdjustedPoints(10, 'A', 2000), 20000);
    assert.equal(calculateQualityAdjustedPoints(10, 'B', 2000), 16000);
    assert.equal(calculateQualityAdjustedPoints(10, 'C', 2000), 10000);
  });

  it('menguji boundary berat timbangan: <= 0 ditolak, 0.1 diterima', () => {
    assert.throws(() => calculateQualityAdjustedPoints(0, 'A', 2000));
    assert.throws(() => calculateQualityAdjustedPoints(-1, 'A', 2000));
    assert.equal(calculateQualityAdjustedPoints(0.1, 'A', 2000), 200);
  });

  it('menguji partisi grade dan fraksi tidak valid', () => {
    assert.throws(() => calculateQualityAdjustedPoints(5, 'D', 2000));
    const badFraction = validateWeighingInput({
      offline_uuid: 'u-bad-frac',
      fraction_type: 'KACA',
      weight_kg: 5,
      grade: 'A'
    });
    assert.equal(badFraction.valid, false);
    assert.equal(badFraction.reason, 'INVALID_FRACTION');
  });

  it('menolak transaksi Grade B atau C tanpa foto bukti (precondition)', () => {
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

  it('menjaga invariant Batch QR berstatus RECEIVED_LOCKED tidak boleh scan ulang', () => {
    const locked = canScanBatch(BATCH_STATUS.RECEIVED_LOCKED);
    assert.equal(locked.allowed, false);
    assert.equal(locked.reason, 'BATCH_ALREADY_LOCKED');

    const weighed = canScanBatch(BATCH_STATUS.WEIGHED);
    assert.equal(weighed.allowed, true);
  });

  it('menguji boundary selisih residu TPA: tepat 3.0% normal, 3.01% alert', () => {
    const exactBoundary = calculateTpaVariance(1000, 1030);
    assert.equal(exactBoundary.variancePct, 3);
    assert.equal(exactBoundary.isAlert, false);

    const justOver = calculateTpaVariance(10000, 10301);
    assert.equal(justOver.variancePct, 3.01);
    assert.equal(justOver.isAlert, true);
  });

  it('menghitung total nilai pembelian privat pengepul dengan validasi > 0', () => {
    assert.equal(calculatePrivatePurchaseTotal(114, 3250), 370500);
    assert.throws(() => calculatePrivatePurchaseTotal(100, 0));
  });
});

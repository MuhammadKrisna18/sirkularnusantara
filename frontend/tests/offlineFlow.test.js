import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { offlineDb } from '../src/db/offlineDb';
import {
  fetchBootstrap,
  syncPendingWeighings,
  fetchUnbatchedWeighings,
  fetchBatches,
  createBatchQr,
  scanBatchQr,
  createCollectorPurchase,
  fetchCollectorTransactions,
  updatePriceIndex,
  recordDisposal
} from '../src/services/api';

describe('Frontend Local IndexedDB — Integration & Unit Tests (PPL)', () => {
  beforeEach(async () => {
    await offlineDb.delete();
    await offlineDb.open();
  });

  it('memuat 12 TPS3R, 24 KK warga tersebar merata, dan 2 pengepul saat bootstrap', async () => {
    const boot = await fetchBootstrap();
    expect(boot.tps3rUnits).toHaveLength(12);
    expect(boot.households).toHaveLength(24);
    expect(boot.collectors).toHaveLength(2);
  });

  it('menyimpan timbangan luring dan melakukan sync ke saldo warga secara idempoten', async () => {
    await fetchBootstrap();
    const beforeHh = await offlineDb.households.get(3);

    await offlineDb.pendingWeighings.add({
      offline_uuid: 'vitest-uuid-001',
      household_id: 3,
      tps3r_id: 2,
      fraction_type: 'PLASTIK',
      weight_kg: 10,
      grade: 'A',
      is_sorted_binary: true,
      photo_url: null,
      synced: 0
    });

    const res = await syncPendingWeighings('OPERATOR', 'OP-TEST');
    expect(res.syncedCount).toBe(1);
    expect(res.results[0].points_earned).toBe(29000);

    const afterHh = await offlineDb.households.get(3);
    expect(afterHh.points_balance).toBe(beforeHh.points_balance + 29000);
  });

  it('mengaitkan timbangan warga ke Batch QR dan menolak scan QR RECEIVED_LOCKED', async () => {
    const unbatchedBefore = await fetchUnbatchedWeighings(2, 'LOGAM');
    expect(unbatchedBefore).toHaveLength(1);

    const batchRes = await createBatchQr({
      tps3r_id: 2,
      fraction_type: 'LOGAM',
      gross_weight_kg: 9,
      grade: 'A',
      weighing_ids: [unbatchedBefore[0].id]
    });
    expect(batchRes.ok).toBe(true);

    const unbatchedAfter = await fetchUnbatchedWeighings(2, 'LOGAM');
    expect(unbatchedAfter).toHaveLength(0);

    const scanLocked = await scanBatchQr('SN-QR-2026-001', 'RECEIVED_LOCKED', 'OPERATOR');
    expect(scanLocked.ok).toBe(false);
    expect(scanLocked.reason).toBe('BATCH_ALREADY_LOCKED');
  });

  it('menjaga RBAC privasi pengepul dan deteksi selisih TPA > 3%', async () => {
    await expect(fetchCollectorTransactions(1, 'PENGELOLA')).rejects.toThrow();
    await expect(
      updatePriceIndex('PLASTIK', { min_price_rp: 1000, max_price_rp: 2000, median_price_rp: 1500 }, 'PENGELOLA')
    ).rejects.toThrow();

    const disp = await recordDisposal({
      tps3r_id: 1,
      tps3r_residue_kg: 1000,
      tpa_weighbridge_kg: 1040,
      truck_plate: 'K 1234 XY'
    });
    expect(disp.isAlert).toBe(true);
    expect(disp.record.variance_pct).toBe(4);
  });

  it('menyembunyikan QR RECEIVED_LOCKED dari daftar beli pengepul setelah transaksi selesai', async () => {
    const before = await fetchBatches();
    const availableBefore = before.filter((b) => b.status !== 'RECEIVED_LOCKED');
    expect(availableBefore.some((b) => b.batch_qr_code === 'SN-QR-2026-001')).toBe(false);
    expect(availableBefore.some((b) => b.batch_qr_code === 'SN-QR-2026-002')).toBe(true);

    await expect(
      createCollectorPurchase(
        { collector_id: 2, batch_qr_code: 'SN-QR-2026-002', private_price_per_kg: 1000 },
        'PENGEPUL'
      )
    ).rejects.toThrow(/batas bawah acuan/i);

    await createCollectorPurchase(
      { collector_id: 2, batch_qr_code: 'SN-QR-2026-002', private_price_per_kg: 2100 },
      'PENGEPUL'
    );

    const after = await fetchBatches();
    const availableAfter = after.filter((b) => b.status !== 'RECEIVED_LOCKED');
    expect(availableAfter.some((b) => b.batch_qr_code === 'SN-QR-2026-002')).toBe(false);
  });
});

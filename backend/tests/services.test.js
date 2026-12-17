import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as rules from '../domain/weighingRules.js';
import { createSyncService } from '../services/syncService.js';
import { createBatchService } from '../services/batchService.js';
import { createCollectorService } from '../services/collectorService.js';

function createFakeRepo() {
  const weighings = new Map();
  const batches = new Map([
    ['SN-QR-LOCKED', { id: 1, batch_qr_code: 'SN-QR-LOCKED', net_weight_kg: 50, status: 'RECEIVED_LOCKED' }],
    ['SN-QR-OPEN', { id: 2, batch_qr_code: 'SN-QR-OPEN', net_weight_kg: 40, status: 'WEIGHED' }]
  ]);
  const collectorTxs = [];
  const audits = [];

  return {
    audits,
    collectorTxs,
    getPriceMap: () => ({ PLASTIK: 2900, KERTAS: 1950 }),
    findWeighingByOfflineUuid: (uuid) => weighings.get(uuid) || null,
    insertWeighingAndAddPoints: (item, points) => {
      weighings.set(item.offline_uuid, { ...item, points });
    },
    findBatchByQr: (qr) => batches.get(qr) || null,
    createBatch: (batch) => {
      const created = { id: batches.size + 1, ...batch };
      batches.set(batch.batch_qr_code, created);
      return created;
    },
    linkWeighingsToBatch: () => {},
    updateBatchStatus: (qr, status) => {
      const b = batches.get(qr);
      b.status = status;
      return b;
    },
    insertCollectorTransaction: (tx) => {
      const saved = { id: collectorTxs.length + 1, ...tx };
      collectorTxs.push(saved);
      return saved;
    },
    logAudit: (entry) => {
      audits.push(entry);
    }
  };
}

describe('Service Layer — Test Doubles (Fake Repository & Spy Audit)', () => {
  it('syncOfflineWeighings bersifat idempoten dan mencatat audit log', () => {
    const repo = createFakeRepo();
    const syncService = createSyncService({ repo, rules });

    const payload = [
      { offline_uuid: 'u-100', household_id: 1, tps3r_id: 1, fraction_type: 'PLASTIK', weight_kg: 5, grade: 'A' },
      { offline_uuid: 'u-100', household_id: 1, tps3r_id: 1, fraction_type: 'PLASTIK', weight_kg: 5, grade: 'A' }
    ];

    const res = syncService.syncOfflineWeighings(payload);
    assert.equal(res.syncedCount, 1);
    assert.equal(res.results[0].status, 'SYNCED');
    assert.equal(res.results[1].status, 'ALREADY_SYNCED');
    assert.equal(repo.audits.length, 1);
  });

  it('batchService menolak scan ulang QR berstatus RECEIVED_LOCKED', () => {
    const repo = createFakeRepo();
    const batchService = createBatchService({ repo, rules });

    const res = batchService.scanBatch('SN-QR-LOCKED', 'RECEIVED_LOCKED');
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'BATCH_ALREADY_LOCKED');
    assert.equal(repo.audits[0].action, 'REJECT_DOUBLE_SCAN');
  });

  it('collectorService mengunci QR setelah pembelian dan tidak membocorkan harga ke audit log', () => {
    const repo = createFakeRepo();
    const collectorService = createCollectorService({ repo, rules });

    const res = collectorService.recordPrivatePurchase(
      { collector_id: 1, batch_qr_code: 'SN-QR-OPEN', private_price_per_kg: 3000 },
      { role: 'PENGEPUL', id: '1' }
    );

    assert.equal(res.ok, true);
    assert.equal(res.transaction.total_value_private, 120000);
    assert.equal(repo.findBatchByQr('SN-QR-OPEN').status, 'RECEIVED_LOCKED');
    assert.equal(repo.audits[0].payload.price_privacy, 'ENCRYPTED_ISOLATED');
    assert.equal('private_price_per_kg' in repo.audits[0].payload, false);
  });
});

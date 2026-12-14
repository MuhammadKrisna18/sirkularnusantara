export function createCollectorService({ repo, rules }) {
  return {
    recordPrivatePurchase({ collector_id, batch_qr_code, private_price_per_kg, notes }, actor) {
      const batch = repo.findBatchByQr(batch_qr_code);
      if (!batch) {
        return { ok: false, reason: 'BATCH_NOT_FOUND', message: `Batch QR ${batch_qr_code} tidak ditemukan.` };
      }

      const check = rules.canScanBatch(batch.status);
      if (!check.allowed) {
        return {
          ok: false,
          reason: check.reason,
          message: `Batch ${batch_qr_code} sudah berstatus RECEIVED_LOCKED dan tidak dapat dibeli ulang.`
        };
      }

      const totalValue = rules.calculatePrivatePurchaseTotal(batch.net_weight_kg, private_price_per_kg);
      const tx = repo.insertCollectorTransaction({
        collector_id: Number(collector_id),
        batch_id: batch.id,
        private_price_per_kg: Number(private_price_per_kg),
        total_value_private: totalValue,
        notes
      });

      repo.updateBatchStatus(batch_qr_code, rules.BATCH_STATUS.RECEIVED_LOCKED);
      repo.logAudit({
        actorRole: actor.role,
        actorId: String(collector_id),
        action: 'COLLECTOR_HANDOVER_LOCK',
        entityName: 'waste_batches',
        entityId: batch_qr_code,
        payload: {
          collector_id: Number(collector_id),
          status: 'RECEIVED_LOCKED',
          price_privacy: 'ENCRYPTED_ISOLATED'
        }
      });

      return { ok: true, transaction: tx };
    }
  };
}

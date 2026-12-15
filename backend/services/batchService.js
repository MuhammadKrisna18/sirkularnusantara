export function createBatchService({ repo, rules }) {
  return {
    createBatch(input, actor = { role: 'OPERATOR', id: 'TPS3R-OP' }) {
      const validation = rules.validateBatchInput(input);
      if (!validation.valid) {
        return { ok: false, reason: validation.reason };
      }

      const { netWeightKg, contaminationPct } = rules.calculateBatchNetWeight(input.gross_weight_kg, input.grade);
      const qrCode = `SN-QR-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 900))}-${Date.now().toString().slice(-3)}`;

      const created = repo.createBatch({
        batch_qr_code: qrCode,
        tps3r_id: Number(input.tps3r_id),
        fraction_type: input.fraction_type,
        gross_weight_kg: Number(input.gross_weight_kg),
        net_weight_kg: netWeightKg,
        grade: input.grade,
        contamination_pct: contaminationPct,
        photo_proof_url: input.photo_proof_url || null,
        status: rules.BATCH_STATUS.CREATED
      });

      if (Array.isArray(input.weighing_ids) && input.weighing_ids.length > 0) {
        repo.linkWeighingsToBatch(created.id, input.weighing_ids);
      }

      repo.logAudit({
        actorRole: actor.role,
        actorId: actor.id,
        action: 'CREATE_BATCH_QR',
        entityName: 'waste_batches',
        entityId: created.batch_qr_code,
        payload: {
          tps3r_id: created.tps3r_id,
          fraction_type: created.fraction_type,
          gross_weight_kg: created.gross_weight_kg,
          grade: created.grade
        }
      });

      return { ok: true, batch: created };
    },

    scanBatch(qrCode, nextStatus = rules.BATCH_STATUS.RECEIVED_LOCKED, actor = { role: 'OPERATOR', id: 'TPS3R-OP' }) {
      const batch = repo.findBatchByQr(qrCode);
      if (!batch) {
        return { ok: false, reason: 'BATCH_NOT_FOUND', message: `Batch QR ${qrCode} tidak ditemukan.` };
      }

      const check = rules.canScanBatch(batch.status);
      if (!check.allowed) {
        repo.logAudit({
          actorRole: actor.role,
          actorId: actor.id,
          action: 'REJECT_DOUBLE_SCAN',
          entityName: 'waste_batches',
          entityId: qrCode,
          payload: { current_status: batch.status }
        });
        return {
          ok: false,
          reason: check.reason,
          message: `DITOLAK: Batch ${qrCode} sudah berstatus RECEIVED_LOCKED. Klaim ganda diblokir sistem.`
        };
      }

      const updated = repo.updateBatchStatus(qrCode, nextStatus);
      repo.logAudit({
        actorRole: actor.role,
        actorId: actor.id,
        action: 'SCAN_BATCH_QR',
        entityName: 'waste_batches',
        entityId: qrCode,
        payload: { from_status: batch.status, to_status: nextStatus }
      });

      return { ok: true, batch: updated, message: `Batch ${qrCode} berhasil diproses menjadi ${nextStatus}.` };
    },

    recordDisposal(input, actor = { role: 'OPERATOR', id: 'TPS3R-OP' }) {
      const { variancePct, isAlert } = rules.calculateTpaVariance(input.tps3r_residue_kg, input.tpa_weighbridge_kg);
      const record = repo.insertDisposalRecord({
        tps3r_id: Number(input.tps3r_id),
        tps3r_residue_kg: Number(input.tps3r_residue_kg),
        tpa_weighbridge_kg: Number(input.tpa_weighbridge_kg),
        variance_pct: variancePct,
        truck_plate: String(input.truck_plate || 'K 8000 SN').toUpperCase()
      });

      repo.logAudit({
        actorRole: actor.role,
        actorId: actor.id,
        action: 'RECORD_DISPOSAL_TPA',
        entityName: 'disposal_records',
        entityId: String(record.id),
        payload: { variance_pct: variancePct, is_alert: isAlert }
      });

      return { ok: true, record, isAlert };
    }
  };
}

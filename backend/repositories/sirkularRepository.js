export function createSirkularRepository(db, appendAuditLog) {
  return {
    getBootstrapData() {
      const tps3rUnits = db.prepare('SELECT * FROM tps3r_units ORDER BY id').all();
      const households = db.prepare('SELECT * FROM households ORDER BY id').all();
      const priceIndices = db.prepare('SELECT * FROM price_indices ORDER BY id').all();
      const collectors = db.prepare('SELECT * FROM collectors ORDER BY id').all();
      return { tps3rUnits, households, priceIndices, collectors };
    },

    getPriceMap() {
      const rows = db.prepare('SELECT fraction_type, median_price_rp FROM price_indices').all();
      return Object.fromEntries(rows.map((p) => [p.fraction_type, p.median_price_rp]));
    },

    findWeighingByOfflineUuid(offlineUuid) {
      return db.prepare('SELECT id FROM weighing_transactions WHERE offline_uuid = ?').get(offlineUuid);
    },

    insertWeighingAndAddPoints(item, points) {
      db.prepare(`
        INSERT INTO weighing_transactions (offline_uuid, household_id, tps3r_id, fraction_type, weight_kg, grade, is_sorted_binary, points_earned, photo_url)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        item.offline_uuid,
        item.household_id,
        item.tps3r_id,
        item.fraction_type,
        item.weight_kg,
        item.grade,
        item.is_sorted_binary ? 1 : 0,
        points,
        item.photo_url || null
      );
      db.prepare('UPDATE households SET points_balance = points_balance + ? WHERE id = ?').run(points, item.household_id);
    },

    logAudit(entry) {
      return appendAuditLog(entry);
    },

    getUnbatchedWeighings(tps3rId, fractionType) {
      let sql = `
        SELECT w.*, h.barcode_id, h.house_short_code, h.head_name, t.name AS tps3r_name
        FROM weighing_transactions w
        JOIN households h ON h.id = w.household_id
        JOIN tps3r_units t ON t.id = w.tps3r_id
        WHERE w.batch_id IS NULL
      `;
      const params = [];
      if (tps3rId) {
        sql += ' AND w.tps3r_id = ?';
        params.push(Number(tps3rId));
      }
      if (fractionType) {
        sql += ' AND w.fraction_type = ?';
        params.push(fractionType);
      }
      sql += ' ORDER BY w.id DESC';
      return db.prepare(sql).all(...params);
    },

    linkWeighingsToBatch(batchId, weighingIds = []) {
      const stmt = db.prepare('UPDATE weighing_transactions SET batch_id = ? WHERE id = ? AND batch_id IS NULL');
      for (const wid of weighingIds) {
        stmt.run(batchId, Number(wid));
      }
    },

    getAllBatches() {
      return db
        .prepare(`
          SELECT b.*, t.name AS tps3r_name
          FROM waste_batches b
          JOIN tps3r_units t ON t.id = b.tps3r_id
          ORDER BY b.id DESC
        `)
        .all();
    },

    findBatchByQr(qrCode) {
      return db
        .prepare(`
          SELECT b.*, t.name AS tps3r_name
          FROM waste_batches b
          JOIN tps3r_units t ON t.id = b.tps3r_id
          WHERE b.batch_qr_code = ?
        `)
        .get(qrCode);
    },

    createBatch(batch) {
      const info = db
        .prepare(`
          INSERT INTO waste_batches (batch_qr_code, tps3r_id, fraction_type, gross_weight_kg, net_weight_kg, grade, contamination_pct, photo_proof_url, status)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          batch.batch_qr_code,
          batch.tps3r_id,
          batch.fraction_type,
          batch.gross_weight_kg,
          batch.net_weight_kg,
          batch.grade,
          batch.contamination_pct,
          batch.photo_proof_url || null,
          batch.status
        );
      return this.findBatchByQr(batch.batch_qr_code) || { id: info.lastInsertRowid, ...batch };
    },

    updateBatchStatus(qrCode, status) {
      if (status === 'RECEIVED_LOCKED') {
        db.prepare(`UPDATE waste_batches SET status = ?, locked_at = datetime('now') WHERE batch_qr_code = ?`).run(status, qrCode);
      } else {
        db.prepare('UPDATE waste_batches SET status = ? WHERE batch_qr_code = ?').run(status, qrCode);
      }
      return this.findBatchByQr(qrCode);
    },

    getPriceIndices() {
      return db.prepare('SELECT * FROM price_indices ORDER BY id').all();
    },

    updatePriceIndex({ fraction_type, min_price_rp, max_price_rp, median_price_rp }) {
      db.prepare(`
        UPDATE price_indices
        SET min_price_rp = ?, max_price_rp = ?, median_price_rp = ?, effective_date = date('now')
        WHERE fraction_type = ?
      `).run(min_price_rp, max_price_rp, median_price_rp, fraction_type);
      return db.prepare('SELECT * FROM price_indices WHERE fraction_type = ?').get(fraction_type);
    },

    getCollectorTransactions(collectorId) {
      return db
        .prepare(`
          SELECT ct.*, b.batch_qr_code, b.fraction_type, b.net_weight_kg, b.grade, t.name AS tps3r_name
          FROM collector_transactions ct
          JOIN waste_batches b ON b.id = ct.batch_id
          JOIN tps3r_units t ON t.id = b.tps3r_id
          WHERE ct.collector_id = ?
          ORDER BY ct.id DESC
        `)
        .all(collectorId);
    },

    insertCollectorTransaction({ collector_id, batch_id, private_price_per_kg, total_value_private, notes }) {
      const info = db
        .prepare(`
          INSERT INTO collector_transactions (collector_id, batch_id, private_price_per_kg, total_value_private, notes)
          VALUES (?, ?, ?, ?, ?)
        `)
        .run(collector_id, batch_id, private_price_per_kg, total_value_private, notes || null);
      return db.prepare('SELECT * FROM collector_transactions WHERE id = ?').get(info.lastInsertRowid);
    },

    getHouseholdLedger(householdId) {
      const household = db
        .prepare(`
          SELECT h.*, t.name AS tps3r_name
          FROM households h
          JOIN tps3r_units t ON t.id = h.tps3r_id
          WHERE h.id = ?
        `)
        .get(householdId);
      if (!household) return null;
      const transactions = db
        .prepare(`
          SELECT w.*, t.name AS tps3r_name
          FROM weighing_transactions w
          JOIN tps3r_units t ON t.id = w.tps3r_id
          WHERE w.household_id = ?
          ORDER BY w.id DESC
        `)
        .all(householdId);
      return { household, transactions };
    },

    getAllDisposals() {
      return db
        .prepare(`
          SELECT d.*, t.name AS tps3r_name
          FROM disposal_records d
          JOIN tps3r_units t ON t.id = d.tps3r_id
          ORDER BY d.id DESC
        `)
        .all();
    },

    insertDisposalRecord({ tps3r_id, tps3r_residue_kg, tpa_weighbridge_kg, variance_pct, truck_plate }) {
      const info = db
        .prepare(`
          INSERT INTO disposal_records (tps3r_id, tps3r_residue_kg, tpa_weighbridge_kg, variance_pct, truck_plate)
          VALUES (?, ?, ?, ?, ?)
        `)
        .run(tps3r_id, tps3r_residue_kg, tpa_weighbridge_kg, variance_pct, truck_plate);
      return db
        .prepare(`
          SELECT d.*, t.name AS tps3r_name
          FROM disposal_records d
          JOIN tps3r_units t ON t.id = d.tps3r_id
          WHERE d.id = ?
        `)
        .get(info.lastInsertRowid);
    },

    getMassBalanceSummary() {
      return db
        .prepare(`
          SELECT
            t.id AS tps3r_id,
            t.code,
            t.name,
            t.is_pilot,
            COALESCE((SELECT SUM(w.weight_kg) FROM weighing_transactions w WHERE w.tps3r_id = t.id), 0) AS input_kg,
            COALESCE((SELECT SUM(b.gross_weight_kg) FROM waste_batches b WHERE b.tps3r_id = t.id AND b.fraction_type != 'RESIDU'), 0) AS sorted_output_kg,
            COALESCE((SELECT SUM(d.tps3r_residue_kg) FROM disposal_records d WHERE d.tps3r_id = t.id), 0) AS residue_kg
          FROM tps3r_units t
          WHERE t.is_pilot = 1 OR EXISTS (SELECT 1 FROM weighing_transactions w WHERE w.tps3r_id = t.id)
          ORDER BY t.id
        `)
        .all();
    },

    getMovSummary() {
      const hhStats = db.prepare('SELECT COUNT(*) AS total, SUM(is_active) AS active FROM households').get();
      const txStats = db.prepare('SELECT COUNT(*) AS count, COALESCE(SUM(weight_kg), 0) AS total_kg FROM weighing_transactions').get();
      const dispStats = db.prepare('SELECT COALESCE(AVG(variance_pct), 0) AS avg_var FROM disposal_records').get();

      return {
        baseline: {
          tpaTonPerMonth: 900,
          contaminationPct: 28,
          costPerTonRp: 420000,
          massBalancePct: 75,
          activeHouseholdPct: 30
        },
        current: {
          activeHouseholdPct: hhStats.total ? Math.round((hhStats.active / hhStats.total) * 100) : 0,
          totalCollectedKg: txStats.total_kg,
          transactionCount: txStats.count,
          avgTpaVariancePct: Number(dispStats.avg_var.toFixed(2))
        }
      };
    },

    getRecentAuditLogs(limit = 50) {
      return db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?').all(limit);
    }
  };
}

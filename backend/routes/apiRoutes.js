import { Router } from 'express';

export function createApiRoutes({ repo, syncService, batchService, collectorService }) {
  const router = Router();

  function getActor(req, fallbackRole = 'OPERATOR') {
    return {
      role: req.header('x-user-role') || fallbackRole,
      id: req.header('x-actor-id') || `${fallbackRole}-USER`
    };
  }

  router.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'SirkularNusantara API', architecture: 'Clean Architecture (Domain/Repo/Routes)' });
  });

  router.get('/bootstrap', (_req, res) => {
    res.json(repo.getBootstrapData());
  });

  router.post('/sync/weighings', (req, res) => {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const result = syncService.syncOfflineWeighings(items, getActor(req, 'OPERATOR'));
    res.json(result);
  });

  router.get('/weighings/unbatched', (req, res) => {
    const tps3rId = req.query.tps3rId || null;
    const fraction = req.query.fraction || null;
    res.json(repo.getUnbatchedWeighings(tps3rId, fraction));
  });

  router.get('/batches', (_req, res) => {
    res.json(repo.getAllBatches());
  });

  router.post('/batches', (req, res) => {
    const result = batchService.createBatch(req.body, getActor(req, 'OPERATOR'));
    if (!result.ok) return res.status(400).json(result);
    res.status(201).json(result);
  });

  router.post('/batches/scan', (req, res) => {
    const qrCode = String(req.body?.batch_qr_code || '').trim();
    const nextStatus = req.body?.next_status || 'RECEIVED_LOCKED';
    const result = batchService.scanBatch(qrCode, nextStatus, getActor(req, 'OPERATOR'));
    if (!result.ok) return res.status(409).json(result);
    res.json(result);
  });

  router.get('/collector-transactions', (req, res) => {
    const actor = getActor(req, 'OPERATOR');
    if (actor.role !== 'PENGEPUL') {
      return res.status(403).json({
        ok: false,
        message: 'Akses ditolak: harga beli pribadi pengepul bersifat privat.'
      });
    }
    const collectorId = Number(req.query.collectorId || 1);
    res.json(repo.getCollectorTransactions(collectorId));
  });

  router.post('/collector-transactions', (req, res) => {
    const actor = getActor(req, 'OPERATOR');
    if (actor.role !== 'PENGEPUL') {
      return res.status(403).json({
        ok: false,
        message: 'Hanya peran Pengepul yang dapat mencatat pembelian privat.'
      });
    }
    try {
      const result = collectorService.recordPrivatePurchase(req.body, actor);
      if (!result.ok) return res.status(409).json(result);
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ ok: false, message: err.message });
    }
  });

  router.get('/households/:id/ledger', (req, res) => {
    const data = repo.getHouseholdLedger(Number(req.params.id));
    if (!data) return res.status(404).json({ ok: false, message: 'Data KK tidak ditemukan.' });
    res.json(data);
  });

  router.get('/mass-balance', (_req, res) => {
    res.json(repo.getMassBalanceSummary());
  });

  router.get('/price-indices', (_req, res) => {
    res.json(repo.getPriceIndices());
  });

  router.put('/price-indices/:fraction', (req, res) => {
    const actor = getActor(req, 'OPERATOR');
    if (actor.role !== 'KOPERASI') {
      return res.status(403).json({
        ok: false,
        message: 'Hanya Koperasi yang berwenang memperbarui Indeks Harga Referensi.'
      });
    }
    const fraction_type = String(req.params.fraction).toUpperCase();
    const updated = repo.updatePriceIndex({
      fraction_type,
      min_price_rp: Number(req.body.min_price_rp),
      max_price_rp: Number(req.body.max_price_rp),
      median_price_rp: Number(req.body.median_price_rp)
    });
    repo.logAudit({
      actorRole: actor.role,
      actorId: actor.id,
      action: 'UPDATE_PRICE_INDEX',
      entityName: 'price_indices',
      entityId: fraction_type,
      payload: updated
    });
    res.json(updated);
  });

  router.get('/disposals', (_req, res) => {
    res.json(repo.getAllDisposals());
  });

  router.post('/disposals', (req, res) => {
    try {
      const result = batchService.recordDisposal(req.body, getActor(req, 'OPERATOR'));
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ ok: false, message: err.message });
    }
  });

  router.get('/dashboard/mov', (_req, res) => {
    res.json(repo.getMovSummary());
  });

  router.get('/audit-logs', (_req, res) => {
    res.json(repo.getRecentAuditLogs(50));
  });

  return router;
}

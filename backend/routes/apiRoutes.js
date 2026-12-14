import { Router } from 'express';

export function createApiRoutes({ repo, syncService, batchService }) {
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

  router.get('/mass-balance', (_req, res) => {
    res.json(repo.getMassBalanceSummary());
  });

  router.get('/price-indices', (_req, res) => {
    res.json(repo.getPriceIndices());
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

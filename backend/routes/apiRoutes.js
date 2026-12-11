import { Router } from 'express';

// Controller / Routes Layer (KPL: Hanya menangani HTTP & delegasi ke Service/Repository)
export function createApiRoutes({ repo, syncService }) {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'SirkularNusantara API', architecture: 'Clean Architecture (Domain/Repo/Routes)' });
  });

  router.get('/bootstrap', (_req, res) => {
    res.json(repo.getBootstrapData());
  });

  router.post('/sync/weighings', (req, res) => {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const actor = {
      role: req.header('x-user-role') || 'OPERATOR',
      id: req.header('x-actor-id') || 'TPS3R-OP'
    };
    const result = syncService.syncOfflineWeighings(items, actor);
    res.json(result);
  });

  router.get('/batches', (_req, res) => {
    res.json(repo.getAllBatches());
  });

  router.get('/price-indices', (_req, res) => {
    res.json(repo.getPriceIndices());
  });

  router.get('/disposals', (_req, res) => {
    res.json(repo.getAllDisposals());
  });

  router.get('/dashboard/mov', (_req, res) => {
    res.json(repo.getMovSummary());
  });

  router.get('/audit-logs', (_req, res) => {
    res.json(repo.getRecentAuditLogs(50));
  });

  return router;
}

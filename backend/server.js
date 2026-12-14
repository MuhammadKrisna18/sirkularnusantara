import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { db, appendAuditLog } from './db/database.js';
import { seedDatabase } from './db/seed.js';
import * as weighingRules from './domain/weighingRules.js';
import { createSirkularRepository } from './repositories/sirkularRepository.js';
import { createSyncService } from './services/syncService.js';
import { createBatchService } from './services/batchService.js';
import { createCollectorService } from './services/collectorService.js';
import { createApiRoutes } from './routes/apiRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_DIST = path.join(__dirname, '..', 'frontend', 'dist');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

seedDatabase({ force: false });

const repo = createSirkularRepository(db, appendAuditLog);
const syncService = createSyncService({ repo, rules: weighingRules });
const batchService = createBatchService({ repo, rules: weighingRules });
const collectorService = createCollectorService({ repo, rules: weighingRules });
const apiRoutes = createApiRoutes({ repo, syncService, batchService, collectorService });

app.use('/api', apiRoutes);

if (fs.existsSync(FRONTEND_DIST)) {
  app.use(express.static(FRONTEND_DIST));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(FRONTEND_DIST, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`SirkularNusantara (PWA + API) berjalan di http://localhost:${PORT}`);
});

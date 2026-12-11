import { offlineDb, cacheBootstrapData } from '../db/offlineDb';

const API_BASE = '/api';

export async function fetchBootstrap() {
  const res = await fetch(`${API_BASE}/bootstrap`);
  if (!res.ok) throw new Error('Gagal memuat data master');
  const data = await res.json();
  await cacheBootstrapData(data);
  return data;
}

export async function syncPendingWeighings() {
  const pending = await offlineDb.pendingWeighings.where('synced').equals(0).toArray();
  if (pending.length === 0) return { syncedCount: 0, results: [] };

  const res = await fetch(`${API_BASE}/sync/weighings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: pending })
  });
  if (!res.ok) throw new Error('Sinkronisasi gagal');
  const data = await res.json();

  for (const r of data.results || []) {
    if (r.status === 'SYNCED' || r.status === 'ALREADY_SYNCED') {
      await offlineDb.pendingWeighings.where('offline_uuid').equals(r.offline_uuid).modify({ synced: 1 });
    }
  }
  return data;
}

export async function fetchDashboardMov() {
  const res = await fetch(`${API_BASE}/dashboard/mov`);
  if (!res.ok) throw new Error('Gagal memuat KPI MOV');
  return res.json();
}

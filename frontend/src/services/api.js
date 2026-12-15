import { offlineDb, cacheBootstrapData } from '../db/offlineDb';

function getApiBase() {
  if (typeof window === 'undefined') return '/api';
  const isNative = Boolean(window.Capacitor?.isNativePlatform?.());
  const port = window.location?.port;
  if (isNative || (window.location?.hostname === 'localhost' && port !== '4000' && port !== '5173')) {
    return 'http://localhost:4000/api';
  }
  return '/api';
}

export async function fetchBootstrap(role = 'OPERATOR') {
  const res = await fetch(`${getApiBase()}/bootstrap`, {
    headers: { 'x-user-role': role }
  });
  if (!res.ok) throw new Error('Gagal memuat data master');
  const data = await res.json();
  await cacheBootstrapData(data);
  return data;
}

export async function syncPendingWeighings(role = 'OPERATOR', actorId = 'TPS3R-OP') {
  const pending = await offlineDb.pendingWeighings.where('synced').equals(0).toArray();
  if (pending.length === 0) return { syncedCount: 0, results: [] };

  const res = await fetch(`${getApiBase()}/sync/weighings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-user-role': role,
      'x-actor-id': actorId
    },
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

export async function fetchDashboardMov(role = 'DLH') {
  const res = await fetch(`${getApiBase()}/dashboard/mov`, {
    headers: { 'x-user-role': role }
  });
  if (!res.ok) throw new Error('Gagal memuat KPI MOV');
  return res.json();
}

export async function fetchUnbatchedWeighings(tps3rId, fraction, role = 'OPERATOR') {
  const params = new URLSearchParams();
  if (tps3rId) params.set('tps3rId', tps3rId);
  if (fraction) params.set('fraction', fraction);
  const res = await fetch(`${getApiBase()}/weighings/unbatched?${params.toString()}`, {
    headers: { 'x-user-role': role }
  });
  if (!res.ok) throw new Error('Gagal memuat timbangan warga');
  return res.json();
}

export async function fetchBatches(role = 'OPERATOR') {
  const res = await fetch(`${getApiBase()}/batches`, {
    headers: { 'x-user-role': role }
  });
  if (!res.ok) throw new Error('Gagal memuat Batch QR');
  return res.json();
}

export async function createBatchQr(payload, role = 'OPERATOR') {
  const res = await fetch(`${getApiBase()}/batches`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-user-role': role
    },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.reason || 'Gagal membuat Batch QR');
  return data;
}

export async function scanBatchQr(batchQrCode, nextStatus = 'RECEIVED_LOCKED', role = 'OPERATOR') {
  const res = await fetch(`${getApiBase()}/batches/scan`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-user-role': role
    },
    body: JSON.stringify({ batch_qr_code: batchQrCode, next_status: nextStatus })
  });
  const data = await res.json();
  return { status: res.status, ...data };
}

export async function fetchMassBalance(role = 'KOPERASI') {
  const res = await fetch(`${getApiBase()}/mass-balance`, {
    headers: { 'x-user-role': role }
  });
  if (!res.ok) throw new Error('Gagal memuat neraca massa');
  return res.json();
}

export async function fetchDisposals(role = 'DLH') {
  const res = await fetch(`${getApiBase()}/disposals`, {
    headers: { 'x-user-role': role }
  });
  if (!res.ok) throw new Error('Gagal memuat data residu TPA');
  return res.json();
}

export async function recordDisposal(payload, role = 'OPERATOR') {
  const res = await fetch(`${getApiBase()}/disposals`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-user-role': role
    },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal mencatat residu');
  return data;
}

export async function fetchCollectorTransactions(collectorId, role = 'PENGEPUL') {
  const res = await fetch(`${getApiBase()}/collector-transactions?collectorId=${collectorId}`, {
    headers: { 'x-user-role': role }
  });
  if (!res.ok) throw new Error('Gagal memuat transaksi pengepul');
  return res.json();
}

export async function createCollectorPurchase(payload, role = 'PENGEPUL') {
  const res = await fetch(`${getApiBase()}/collector-transactions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-user-role': role
    },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal mencatat pembelian');
  return data;
}

export async function fetchHouseholdLedger(householdId, role = 'WARGA') {
  const res = await fetch(`${getApiBase()}/households/${householdId}/ledger`, {
    headers: { 'x-user-role': role }
  });
  if (!res.ok) throw new Error('Gagal memuat buku tabungan warga');
  return res.json();
}

export async function fetchPriceIndices(role = 'KOPERASI') {
  const res = await fetch(`${getApiBase()}/price-indices`, {
    headers: { 'x-user-role': role }
  });
  if (!res.ok) throw new Error('Gagal memuat indeks harga');
  return res.json();
}

export async function updatePriceIndex(fraction, payload, role = 'KOPERASI') {
  const res = await fetch(`${getApiBase()}/price-indices/${fraction}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'x-user-role': role
    },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Gagal memperbarui indeks harga');
  return data;
}

export async function fetchAuditLogs(role = 'KOPERASI') {
  const res = await fetch(`${getApiBase()}/audit-logs`, {
    headers: { 'x-user-role': role }
  });
  if (!res.ok) throw new Error('Gagal memuat audit log');
  return res.json();
}

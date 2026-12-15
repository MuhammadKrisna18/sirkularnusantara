import { useEffect, useState } from 'react';
import { Wifi, WifiOff, RefreshCw, ShieldCheck, Database, QrCode } from 'lucide-react';
import { offlineDb, seedLocalFallbackIfEmpty } from './db/offlineDb';
import { fetchBootstrap, fetchDashboardMov, syncPendingWeighings } from './services/api';
import OperatorWeighingView from './components/OperatorWeighingView';
import BatchQrPanel from './components/BatchQrPanel';
import CollectorView from './components/CollectorView';
import HouseholdLedgerView from './components/HouseholdLedgerView';
import GovernanceDashboardView from './components/GovernanceDashboardView';

const ROLES = [
  { id: 'OPERATOR', label: 'Operator TPS3R (Mobile)' },
  { id: 'KOPERASI', label: 'Koperasi Pengelola' },
  { id: 'DLH', label: 'Dinas LH (Sponsor)' },
  { id: 'PENGEPUL', label: 'Pengepul / Lapak' },
  { id: 'WARGA', label: 'Warga / Pengurus RT' }
];

export default function App() {
  const [role, setRole] = useState('OPERATOR');
  const [operatorTab, setOperatorTab] = useState('WEIGHING');
  const [isOfflineSim, setIsOfflineSim] = useState(!navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [tps3rCount, setTps3rCount] = useState(0);
  const [householdCount, setHouseholdCount] = useState(0);
  const [mov, setMov] = useState(null);
  const [statusMsg, setStatusMsg] = useState('Memuat data awal...');
  const [syncVersion, setSyncVersion] = useState(0);

  async function refreshLocalCounts() {
    const [p, t, h] = await Promise.all([
      offlineDb.pendingWeighings.where('synced').equals(0).count(),
      offlineDb.tps3rUnits.count(),
      offlineDb.households.count()
    ]);
    setPendingCount(p);
    setTps3rCount(t);
    setHouseholdCount(h);
  }

  useEffect(() => {
    async function init() {
      try {
        await seedLocalFallbackIfEmpty();
        if (!isOfflineSim) {
          await fetchBootstrap(role);
          const movData = await fetchDashboardMov(role);
          setMov(movData);
          setSyncVersion((v) => v + 1);
          setStatusMsg('Terhubung ke SQLite & cache IndexedDB siap untuk mode offline.');
        } else {
          setSyncVersion((v) => v + 1);
        }
      } catch {
        setSyncVersion((v) => v + 1);
        setStatusMsg('Mode Luring: menggunakan data cache dari IndexedDB.');
      } finally {
        await refreshLocalCounts();
      }
    }
    init();
  }, [isOfflineSim, role]);

  async function handleSync() {
    if (isOfflineSim) {
      setStatusMsg('Tidak bisa sinkronisasi saat Mode Offline aktif.');
      return;
    }
    try {
      const res = await syncPendingWeighings(role);
      await fetchBootstrap(role);
      const movData = await fetchDashboardMov(role);
      setMov(movData);
      await refreshLocalCounts();
      setSyncVersion((v) => v + 1);
      setStatusMsg(`Sinkronisasi selesai: ${res.syncedCount} transaksi terkirim ke SQLite.`);
    } catch {
      setStatusMsg('Gagal menyinkronkan ke server.');
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-teal-800 text-white px-4 py-3 shadow-md">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold tracking-tight">SirkularNusantara (PWA)</h1>
            <p className="text-xs text-teal-100">Offline-First IndexedDB + SQLite Backend</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="btn-field rounded-lg bg-teal-900 text-white text-sm px-3 border border-teal-600 font-medium"
            >
              {ROLES.map((r) => (
                <option key={r.id} value={r.id}>{r.label}</option>
              ))}
            </select>

            <button
              onClick={() => setIsOfflineSim((v) => !v)}
              className={`btn-field px-3 rounded-lg text-sm font-semibold flex items-center gap-1.5 cursor-pointer ${
                isOfflineSim ? 'bg-amber-500 text-slate-950' : 'bg-emerald-600 text-white'
              }`}
            >
              {isOfflineSim ? <WifiOff size={16} /> : <Wifi size={16} />}
              {isOfflineSim ? 'Offline Mode' : 'Online'}
            </button>

            <button
              onClick={handleSync}
              className="btn-field px-3 rounded-lg bg-white text-teal-900 text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw size={16} />
              Sync ({pendingCount})
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl w-full mx-auto p-4 flex-1 space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm text-sm text-slate-700">
          <span className="font-semibold text-teal-800">Status Sistem: </span>
          {statusMsg}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="flex items-center gap-2 text-teal-700 font-semibold text-sm">
              <Database size={18} /> Cache IndexedDB
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">{tps3rCount} TPS3R</p>
            <p className="text-xs text-slate-500">{householdCount} KK warga tersimpan luring</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="flex items-center gap-2 text-teal-700 font-semibold text-sm">
              <QrCode size={18} /> Peran Aktif (RBAC)
            </div>
            <p className="mt-2 text-lg font-bold text-slate-900">{ROLES.find((r) => r.id === role)?.label}</p>
            <p className="text-xs text-slate-500">Akses dibatasi sesuai peran</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="flex items-center gap-2 text-teal-700 font-semibold text-sm">
              <ShieldCheck size={18} /> Data Awal (Seed)
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {mov ? `${mov.current.activeHouseholdPct}% KK Aktif` : 'Siap'}
            </p>
            <p className="text-xs text-slate-500">
              {mov ? `${mov.current.transactionCount} transaksi tercatat` : 'Menunggu sinkronisasi'}
            </p>
          </div>
        </div>

        {role === 'OPERATOR' && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setOperatorTab('WEIGHING')}
                className={`btn-field px-4 rounded-xl text-sm font-bold border cursor-pointer ${
                  operatorTab === 'WEIGHING'
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                1. Timbang Warga (Offline)
              </button>
              <button
                type="button"
                onClick={() => setOperatorTab('BATCH_QR')}
                className={`btn-field px-4 rounded-xl text-sm font-bold border cursor-pointer ${
                  operatorTab === 'BATCH_QR'
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                2. Batch QR & Anti-Ganda
              </button>
            </div>

            {operatorTab === 'WEIGHING' ? (
              <OperatorWeighingView
                key={syncVersion}
                isOfflineSim={isOfflineSim}
                onQueueChanged={refreshLocalCounts}
              />
            ) : (
              <BatchQrPanel role={role} isOfflineSim={isOfflineSim} />
            )}
          </div>
        )}

        {(role === 'KOPERASI' || role === 'DLH') && (
          <GovernanceDashboardView role={role} isOfflineSim={isOfflineSim} />
        )}

        {role === 'PENGEPUL' && (
          <CollectorView role={role} isOfflineSim={isOfflineSim} />
        )}

        {role === 'WARGA' && (
          <HouseholdLedgerView role={role} isOfflineSim={isOfflineSim} />
        )}
      </main>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Wifi, WifiOff, RefreshCw, Scale, QrCode, UserCircle2, Download } from 'lucide-react';
import { offlineDb, seedLocalFallbackIfEmpty } from './db/offlineDb';
import { fetchBootstrap, fetchDashboardMov, syncPendingWeighings } from './services/api';
import OperatorWeighingView from './components/OperatorWeighingView';
import BatchQrPanel from './components/BatchQrPanel';
import CollectorView from './components/CollectorView';
import HouseholdLedgerView from './components/HouseholdLedgerView';
import GovernanceDashboardView from './components/GovernanceDashboardView';
import SplashScreen from './components/SplashScreen';
import CustomSelect from './components/CustomSelect';

const APP_VERSION = 'v1.0.0';
const GITHUB_RELEASE_API = 'https://api.github.com/repos/MuhammadKrisna18/sirkularnusantara/releases/latest';

const ROLES = [
  { id: 'OPERATOR', label: 'Operator TPS3R' },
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
  const [statusMsg, setStatusMsg] = useState('');
  const [syncVersion, setSyncVersion] = useState(0);
  const [updateInfo, setUpdateInfo] = useState(null);
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 2000);
    return () => clearTimeout(timer);
  }, []);

  async function refreshLocalCounts() {
    const p = await offlineDb.pendingWeighings.where('synced').equals(0).count();
    setPendingCount(p);
  }

  useEffect(() => {
    async function init() {
      try {
        await seedLocalFallbackIfEmpty();
        if (!isOfflineSim) {
          await fetchBootstrap(role);
          await fetchDashboardMov(role);
          setSyncVersion((v) => v + 1);
          setStatusMsg('');
        } else {
          setSyncVersion((v) => v + 1);
          setStatusMsg('Mode Offline aktif — data disimpan di memori HP.');
        }
      } catch {
        setSyncVersion((v) => v + 1);
        setStatusMsg('Server tidak terjangkau — berjalan dengan data lokal HP.');
      } finally {
        await refreshLocalCounts();
      }
    }
    init();
  }, [isOfflineSim, role]);

  useEffect(() => {
    async function checkGithubUpdate() {
      if (isOfflineSim || !navigator.onLine) return;
      try {
        const res = await fetch(GITHUB_RELEASE_API);
        if (!res.ok) return;
        const rel = await res.json();
        const apkAsset = (rel.assets || []).find((a) => a.name.endsWith('.apk'));
        if (rel.tag_name && rel.tag_name !== APP_VERSION && apkAsset?.browser_download_url) {
          setUpdateInfo({ tag: rel.tag_name, url: apkAsset.browser_download_url });
        }
      } catch {
      }
    }
    checkGithubUpdate();
  }, [isOfflineSim]);

  async function handleSync() {
    if (isOfflineSim) {
      setStatusMsg('Matikan Mode Offline dulu sebelum menekan Sync.');
      return;
    }
    try {
      const res = await syncPendingWeighings(role);
      await fetchBootstrap(role);
      await refreshLocalCounts();
      setSyncVersion((v) => v + 1);
      setStatusMsg(`Sinkronisasi selesai: ${res.syncedCount} transaksi terkirim.`);
    } catch (err) {
      setStatusMsg(`Gagal Sync: ${err?.message || 'Koneksi ke server laptop (port 4000) terputus.'}`);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {showSplash && <SplashScreen />}
      <header className="sticky top-0 z-30 bg-teal-800 text-white px-3 py-2.5 shadow-md">
        <div className="max-w-xl mx-auto space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-base font-bold tracking-tight">SirkularNusantara</h1>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsOfflineSim((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                  isOfflineSim ? 'bg-amber-400 text-slate-950' : 'bg-emerald-600 text-white'
                }`}
              >
                {isOfflineSim ? <WifiOff size={14} /> : <Wifi size={14} />}
                {isOfflineSim ? 'Offline' : 'Online'}
              </button>

              <button
                type="button"
                onClick={handleSync}
                className="px-2.5 py-1.5 rounded-lg bg-white text-teal-900 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw size={14} />
                Sync{pendingCount > 0 ? ` (${pendingCount})` : ''}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-teal-900/70 rounded-lg px-2.5 py-1.5 border border-teal-600/60">
            <UserCircle2 size={16} className="text-teal-200 shrink-0" />
            <span className="text-xs text-teal-200 shrink-0">Peran:</span>
            <CustomSelect
              value={role}
              onChange={setRole}
              options={ROLES.map((r) => ({ value: r.id, label: r.label }))}
              title="Pilih Peran Pengguna"
              variant="header"
            />
          </div>
        </div>
      </header>

      <main className={`max-w-xl w-full mx-auto p-3 flex-1 space-y-3 ${role === 'OPERATOR' ? 'pb-24' : 'pb-6'}`}>
        {updateInfo && (
          <a
            href={updateInfo.url}
            target="_blank"
            rel="noreferrer"
            className="bg-teal-50 border border-teal-300 rounded-lg px-3 py-2 text-xs font-bold text-teal-900 flex items-center justify-between gap-2"
          >
            <span className="flex items-center gap-1.5">
              <Download size={15} /> Update APK Tersedia ({updateInfo.tag})
            </span>
            <span className="px-2 py-0.5 rounded bg-teal-700 text-white">Unduh</span>
          </a>
        )}
        {statusMsg && (
          <div className="bg-amber-50 border border-amber-300 rounded-lg px-3 py-2 text-xs font-medium text-amber-900 flex items-center justify-between gap-2">
            <span>{statusMsg}</span>
            <button type="button" onClick={() => setStatusMsg('')} className="font-bold text-amber-900 px-1 cursor-pointer">
              ×
            </button>
          </div>
        )}

        {role === 'OPERATOR' && (
          operatorTab === 'WEIGHING' ? (
            <OperatorWeighingView
              key={syncVersion}
              isOfflineSim={isOfflineSim}
              onQueueChanged={refreshLocalCounts}
            />
          ) : (
            <BatchQrPanel role={role} isOfflineSim={isOfflineSim} />
          )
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

      {role === 'OPERATOR' && (
        <nav className="fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 shadow-lg">
          <div className="max-w-xl mx-auto grid grid-cols-2">
            <button
              type="button"
              onClick={() => setOperatorTab('WEIGHING')}
              className={`py-2.5 flex flex-col items-center justify-center gap-0.5 text-xs font-bold cursor-pointer ${
                operatorTab === 'WEIGHING' ? 'text-teal-700 bg-teal-50/70 border-t-2 border-teal-700' : 'text-slate-500'
              }`}
            >
              <Scale size={18} />
              Timbang Warga
            </button>
            <button
              type="button"
              onClick={() => setOperatorTab('BATCH_QR')}
              className={`py-2.5 flex flex-col items-center justify-center gap-0.5 text-xs font-bold cursor-pointer ${
                operatorTab === 'BATCH_QR' ? 'text-teal-700 bg-teal-50/70 border-t-2 border-teal-700' : 'text-slate-500'
              }`}
            >
              <QrCode size={18} />
              Batch QR & Scan
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}

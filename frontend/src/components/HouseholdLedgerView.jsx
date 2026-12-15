import { useEffect, useState } from 'react';
import { Wallet, Camera, X } from 'lucide-react';
import { offlineDb } from '../db/offlineDb';
import { fetchHouseholdLedger } from '../services/api';

export default function HouseholdLedgerView({ role, isOfflineSim }) {
  const [households, setHouseholds] = useState([]);
  const [selectedId, setSelectedId] = useState('1');
  const [ledger, setLedger] = useState(null);
  const [previewPhoto, setPreviewPhoto] = useState('');

  useEffect(() => {
    async function init() {
      const list = await offlineDb.households.toArray();
      setHouseholds(list);
      if (list.length > 0 && !selectedId) setSelectedId(String(list[0].id));
    }
    init();
  }, []);

  useEffect(() => {
    async function loadLedger() {
      if (!selectedId || isOfflineSim) return;
      try {
        const data = await fetchHouseholdLedger(selectedId, role);
        setLedger(data);
      } catch {
        setLedger(null);
      }
    }
    loadLedger();
  }, [selectedId, isOfflineSim, role]);

  return (
    <div className="space-y-3">
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Wallet size={18} className="text-teal-700" />
          Buku Tabungan Sampah Warga
        </h2>

        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="btn-field w-full rounded-lg border border-slate-300 px-3 text-xs bg-white font-bold"
        >
          {households.map((h) => (
            <option key={h.id} value={h.id}>
              {h.barcode_id} ({h.house_short_code}) — {h.head_name}
            </option>
          ))}
        </select>

        {ledger && (
          <div className="bg-teal-800 text-white rounded-xl p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-teal-100">{ledger.household.barcode_id} • {ledger.household.rt_rw}</p>
              <p className="text-base font-bold">{ledger.household.head_name}</p>
              <p className="text-xs text-teal-100">{ledger.household.tps3r_name}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs text-teal-100">Saldo Poin</p>
              <p className="text-xl font-extrabold">
                Rp {Number(ledger.household.points_balance).toLocaleString('id-ID')}
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
        <h3 className="text-sm font-bold text-slate-900">Riwayat Setoran ({(ledger?.transactions || []).length})</h3>
        <div className="space-y-2">
          {(ledger?.transactions || []).map((tx) => (
            <div key={tx.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between gap-2 text-xs">
              <div className="space-y-0.5">
                <p className="font-bold text-slate-900">{tx.fraction_type} • {tx.weight_kg} kg</p>
                <p className="text-slate-600">{tx.tps3r_name}</p>
                <span
                  className={`inline-block px-2 py-0.5 rounded-full font-bold ${
                    tx.grade === 'A' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  Grade {tx.grade}
                </span>
              </div>
              <div className="text-right space-y-1.5 shrink-0">
                <p className="font-bold text-sm text-teal-800">
                  +Rp {Number(tx.points_earned).toLocaleString('id-ID')}
                </p>
                {tx.photo_url ? (
                  <button
                    type="button"
                    onClick={() => setPreviewPhoto(tx.photo_url)}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-100 text-amber-900 font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Camera size={13} /> Lihat Foto
                  </button>
                ) : (
                  <p className="text-slate-400">Bersih</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {previewPhoto && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl p-4 max-w-sm w-full space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-sm text-slate-900">Bukti Foto Kontaminasi</h4>
              <button type="button" onClick={() => setPreviewPhoto('')} className="p-1 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <img src={previewPhoto} alt="Bukti foto kontaminasi" className="w-full rounded-lg border border-slate-200" />
          </div>
        </div>
      )}
    </div>
  );
}

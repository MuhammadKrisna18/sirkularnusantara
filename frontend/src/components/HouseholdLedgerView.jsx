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
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Wallet size={20} className="text-teal-700" />
            Buku Tabungan Sampah Warga / RT (US-07)
          </h2>
          <span className="text-xs px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 font-semibold border border-teal-200">
            Perlindungan Pihak Lemah • Bukti Foto Potongan
          </span>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Pilih Kartu Keluarga (KK)</label>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="btn-field w-full rounded-lg border border-slate-300 px-3 text-sm bg-white font-semibold"
          >
            {households.map((h) => (
              <option key={h.id} value={h.id}>
                {h.barcode_id} ({h.house_short_code}) — {h.head_name} ({h.rt_rw})
              </option>
            ))}
          </select>
        </div>

        {ledger && (
          <div className="bg-teal-800 text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-teal-100">{ledger.household.barcode_id} • {ledger.household.tps3r_name}</p>
              <p className="text-lg font-bold">{ledger.household.head_name}</p>
              <p className="text-xs text-teal-100">{ledger.household.rt_rw}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-teal-100">Total Saldo Tabungan Poin</p>
              <p className="text-2xl font-extrabold">
                Rp {Number(ledger.household.points_balance).toLocaleString('id-ID')}
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
        <h3 className="text-sm font-bold text-slate-900">Riwayat Setoran & Transparansi Mutu</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="p-2">TPS3R</th>
                <th className="p-2">Fraksi</th>
                <th className="p-2">Berat</th>
                <th className="p-2">Grade</th>
                <th className="p-2">Poin Diterima</th>
                <th className="p-2">Bukti Foto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(ledger?.transactions || []).map((tx) => (
                <tr key={tx.id}>
                  <td className="p-2">{tx.tps3r_name}</td>
                  <td className="p-2 font-semibold">{tx.fraction_type}</td>
                  <td className="p-2">{tx.weight_kg} kg</td>
                  <td className="p-2">
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold ${
                        tx.grade === 'A' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      Grade {tx.grade}
                    </span>
                  </td>
                  <td className="p-2 font-bold text-teal-800">
                    Rp {Number(tx.points_earned).toLocaleString('id-ID')}
                  </td>
                  <td className="p-2">
                    {tx.photo_url ? (
                      <button
                        type="button"
                        onClick={() => setPreviewPhoto(tx.photo_url)}
                        className="px-2.5 py-1 rounded bg-amber-100 text-amber-900 font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Camera size={14} /> Lihat Foto
                      </button>
                    ) : (
                      <span className="text-slate-400">Grade A (Bersih)</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {previewPhoto && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl p-4 max-w-md w-full space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-sm text-slate-900">Bukti Foto Pemotongan Kontaminasi</h4>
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

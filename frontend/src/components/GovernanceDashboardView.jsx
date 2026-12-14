import { useEffect, useState } from 'react';
import { TrendingUp, Tag, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { fetchAuditLogs, fetchDashboardMov, fetchPriceIndices, updatePriceIndex } from '../services/api';
import MassBalancePanel from './MassBalancePanel';

export default function GovernanceDashboardView({ role, isOfflineSim }) {
  const [mov, setMov] = useState(null);
  const [prices, setPrices] = useState([]);
  const [logs, setLogs] = useState([]);
  const [editingFraction, setEditingFraction] = useState('');
  const [editValues, setEditValues] = useState({ min_price_rp: 0, max_price_rp: 0, median_price_rp: 0 });
  const [priceMsg, setPriceMsg] = useState('');

  async function loadGovernance() {
    if (isOfflineSim) return;
    const [movData, priceRows, auditRows] = await Promise.all([
      fetchDashboardMov(role),
      fetchPriceIndices(role),
      fetchAuditLogs(role)
    ]);
    setMov(movData);
    setPrices(priceRows);
    setLogs(auditRows);
  }

  useEffect(() => {
    loadGovernance();
  }, [role, isOfflineSim]);

  function startEdit(p) {
    setEditingFraction(p.fraction_type);
    setEditValues({
      min_price_rp: p.min_price_rp,
      max_price_rp: p.max_price_rp,
      median_price_rp: p.median_price_rp
    });
    setPriceMsg('');
  }

  async function savePrice(fraction) {
    await updatePriceIndex(fraction, editValues, role);
    setEditingFraction('');
    setPriceMsg(`Indeks harga ${fraction} berhasil diperbarui.`);
    await loadGovernance();
  }

  return (
    <div className="space-y-4">
      {mov && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <TrendingUp size={20} className="text-teal-700" />
              Ringkasan KPI MOV (Baseline vs Realisasi Saat Ini)
            </h2>
            <span className="text-xs px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 font-semibold border border-teal-200">
              {role === 'DLH' ? 'Mode Read-Only Dinas LH' : 'Tata Kelola Koperasi'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Partisipasi KK Aktif</p>
              <p className="text-xl font-bold text-teal-800">{mov.current.activeHouseholdPct}%</p>
              <p className="text-slate-500">Baseline: {mov.baseline.activeHouseholdPct}% • Target: 75%</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Total Sampah Tercatat</p>
              <p className="text-xl font-bold text-slate-900">{mov.current.totalCollectedKg} kg</p>
              <p className="text-slate-500">{mov.current.transactionCount} transaksi tersinkron</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Rata-rata Selisih TPA</p>
              <p className="text-xl font-bold text-slate-900">{mov.current.avgTpaVariancePct}%</p>
              <p className="text-slate-500">Batas Toleransi: &lt;= 3%</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Target Residu TPA</p>
              <p className="text-xl font-bold text-slate-900">&lt;= 650 t/bln</p>
              <p className="text-slate-500">Baseline: {mov.baseline.tpaTonPerMonth} ton/bln</p>
            </div>
          </div>
        </div>
      )}

      <MassBalancePanel role={role} isOfflineSim={isOfflineSim} />

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Tag size={20} className="text-teal-700" />
            Aggregated Price Index Kabupaten (US-08)
          </h2>
          <span className="text-xs text-slate-500">Harga beli privat pengepul tetap terisolasi</span>
        </div>

        {priceMsg && (
          <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-semibold flex items-center gap-1.5">
            <CheckCircle2 size={16} /> {priceMsg}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="p-2">Fraksi</th>
                <th className="p-2">Harga Min (Rp)</th>
                <th className="p-2">Harga Median (Rp)</th>
                <th className="p-2">Harga Maks (Rp)</th>
                {role === 'KOPERASI' && <th className="p-2">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {prices.map((p) => {
                const isEditing = editingFraction === p.fraction_type;
                return (
                  <tr key={p.id}>
                    <td className="p-2 font-bold">{p.fraction_type}</td>
                    <td className="p-2">
                      {isEditing ? (
                        <input
                          type="number"
                          value={editValues.min_price_rp}
                          onChange={(e) => setEditValues({ ...editValues, min_price_rp: e.target.value })}
                          className="w-24 border border-slate-300 rounded px-2 py-1"
                        />
                      ) : (
                        `Rp ${Number(p.min_price_rp).toLocaleString('id-ID')}`
                      )}
                    </td>
                    <td className="p-2 font-bold text-teal-800">
                      {isEditing ? (
                        <input
                          type="number"
                          value={editValues.median_price_rp}
                          onChange={(e) => setEditValues({ ...editValues, median_price_rp: e.target.value })}
                          className="w-24 border border-slate-300 rounded px-2 py-1"
                        />
                      ) : (
                        `Rp ${Number(p.median_price_rp).toLocaleString('id-ID')}`
                      )}
                    </td>
                    <td className="p-2">
                      {isEditing ? (
                        <input
                          type="number"
                          value={editValues.max_price_rp}
                          onChange={(e) => setEditValues({ ...editValues, max_price_rp: e.target.value })}
                          className="w-24 border border-slate-300 rounded px-2 py-1"
                        />
                      ) : (
                        `Rp ${Number(p.max_price_rp).toLocaleString('id-ID')}`
                      )}
                    </td>
                    {role === 'KOPERASI' && (
                      <td className="p-2">
                        {isEditing ? (
                          <button
                            type="button"
                            onClick={() => savePrice(p.fraction_type)}
                            className="px-2.5 py-1 rounded bg-teal-700 text-white font-bold cursor-pointer"
                          >
                            Simpan
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEdit(p)}
                            className="text-teal-700 font-semibold underline cursor-pointer"
                          >
                            Ubah
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <ShieldCheck size={20} className="text-teal-700" />
          Audit Log Append-Only Bersegel SHA-256 ({logs.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="p-2">Peran</th>
                <th className="p-2">Aksi</th>
                <th className="p-2">Entitas</th>
                <th className="p-2">Hash Sebelumnya</th>
                <th className="p-2">Segel Hash (SHA-256)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="p-2 font-bold">{l.actor_role}</td>
                  <td className="p-2">{l.action}</td>
                  <td className="p-2 font-mono">{l.entity_id}</td>
                  <td className="p-2 font-mono text-slate-500">{String(l.prev_hash).slice(0, 14)}...</td>
                  <td className="p-2 font-mono text-teal-800 font-semibold">{String(l.record_hash).slice(0, 18)}...</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

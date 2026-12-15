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
    <div className="space-y-3">
      {mov && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <TrendingUp size={18} className="text-teal-700" />
              Ringkasan KPI MOV
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 font-semibold border border-teal-200">
              {role === 'DLH' ? 'Read-Only' : 'Koperasi'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-slate-500">KK Aktif</p>
              <p className="text-lg font-bold text-teal-800">{mov.current.activeHouseholdPct}%</p>
              <p className="text-slate-500">Target: 75%</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Total Sampah</p>
              <p className="text-lg font-bold text-slate-900">{mov.current.totalCollectedKg} kg</p>
              <p className="text-slate-500">{mov.current.transactionCount} transaksi</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Selisih TPA</p>
              <p className="text-lg font-bold text-slate-900">{mov.current.avgTpaVariancePct}%</p>
              <p className="text-slate-500">Batas &lt;= 3%</p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Target TPA</p>
              <p className="text-lg font-bold text-slate-900">&lt;= 650 t</p>
              <p className="text-slate-500">Awal: {mov.baseline.tpaTonPerMonth} t/bln</p>
            </div>
          </div>
        </div>
      )}

      <MassBalancePanel role={role} isOfflineSim={isOfflineSim} />

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Tag size={18} className="text-teal-700" />
          Indeks Harga Acuan Kabupaten
        </h2>

        {priceMsg && (
          <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-semibold flex items-center gap-1.5">
            <CheckCircle2 size={15} /> {priceMsg}
          </div>
        )}

        <div className="space-y-2">
          {prices.map((p) => {
            const isEditing = editingFraction === p.fraction_type;
            return (
              <div key={p.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">{p.fraction_type}</span>
                  {role === 'KOPERASI' && (
                    isEditing ? (
                      <button
                        type="button"
                        onClick={() => savePrice(p.fraction_type)}
                        className="px-3 py-1 rounded bg-teal-700 text-white font-bold cursor-pointer"
                      >
                        Simpan
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEdit(p)}
                        className="text-teal-700 font-bold underline cursor-pointer"
                      >
                        Ubah Harga
                      </button>
                    )
                  )}
                </div>

                {isEditing ? (
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      value={editValues.min_price_rp}
                      onChange={(e) => setEditValues({ ...editValues, min_price_rp: e.target.value })}
                      className="border border-slate-300 rounded px-2 py-1.5 bg-white"
                      placeholder="Min"
                    />
                    <input
                      type="number"
                      value={editValues.median_price_rp}
                      onChange={(e) => setEditValues({ ...editValues, median_price_rp: e.target.value })}
                      className="border border-slate-300 rounded px-2 py-1.5 bg-white font-bold"
                      placeholder="Median"
                    />
                    <input
                      type="number"
                      value={editValues.max_price_rp}
                      onChange={(e) => setEditValues({ ...editValues, max_price_rp: e.target.value })}
                      className="border border-slate-300 rounded px-2 py-1.5 bg-white"
                      placeholder="Maks"
                    />
                  </div>
                ) : (
                  <p className="text-slate-600">
                    Min Rp {Number(p.min_price_rp).toLocaleString('id-ID')} •{' '}
                    <b className="text-teal-800">Median Rp {Number(p.median_price_rp).toLocaleString('id-ID')}</b> •{' '}
                    Maks Rp {Number(p.max_price_rp).toLocaleString('id-ID')}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <ShieldCheck size={18} className="text-teal-700" />
          Audit Log SHA-256 ({logs.length})
        </h2>
        <div className="space-y-2">
          {logs.slice(0, 15).map((l) => (
            <div key={l.id} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs space-y-0.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">{l.actor_role} • {l.action}</span>
                <span className="font-mono text-slate-600">{l.entity_id}</span>
              </div>
              <p className="font-mono text-[11px] text-teal-800 truncate">Hash: {l.record_hash}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

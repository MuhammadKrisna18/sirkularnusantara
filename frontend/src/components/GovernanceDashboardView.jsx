import { useEffect, useState } from 'react';
import { TrendingUp, Truck, ShieldCheck } from 'lucide-react';
import { fetchAuditLogs, fetchDashboardMov, fetchDisposals } from '../services/api';

export default function GovernanceDashboardView({ role, isOfflineSim }) {
  const [mov, setMov] = useState(null);
  const [disposals, setDisposals] = useState([]);
  const [logs, setLogs] = useState([]);

  async function loadAll() {
    if (isOfflineSim) return;
    const [movData, dispRows, auditRows] = await Promise.all([
      fetchDashboardMov(role),
      fetchDisposals(role),
      fetchAuditLogs(role)
    ]);
    setMov(movData);
    setDisposals(dispRows);
    setLogs(auditRows);
  }

  useEffect(() => {
    loadAll();
  }, [role, isOfflineSim]);

  return (
    <div className="space-y-3">
      {mov && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <TrendingUp size={18} className="text-teal-700" />
            Ringkasan Pengelola (Koperasi & DLH)
          </h2>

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

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Truck size={18} className="text-teal-700" />
          Monitoring Residu TPS3R vs TPA (Batas 3%)
        </h2>

        <div className="space-y-2">
          {disposals.map((d) => {
            const isAlert = Number(d.variance_pct) > 3;
            return (
              <div
                key={d.id}
                className={`p-3 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                  isAlert ? 'bg-rose-50 border-rose-200' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div>
                  <p className="font-bold text-slate-900">{d.tps3r_name} ({d.truck_plate})</p>
                  <p className="text-slate-600">TPS3R: {d.tps3r_residue_kg} kg • TPA: {d.tpa_weighbridge_kg} kg</p>
                </div>
                <span
                  className={`px-2 py-1 rounded-full font-bold shrink-0 ${
                    isAlert ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {d.variance_pct}% {isAlert ? '(>3%)' : '(OK)'}
                </span>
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

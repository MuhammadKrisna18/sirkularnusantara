import { useEffect, useState } from 'react';
import { TrendingUp, Truck, ShieldCheck, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { offlineDb } from '../db/offlineDb';
import { fetchAuditLogs, fetchDashboardMov, fetchDisposals, recordDisposal } from '../services/api';
import CustomSelect from './CustomSelect';

export default function GovernanceDashboardView({ role, isOfflineSim }) {
  const [mov, setMov] = useState(null);
  const [disposals, setDisposals] = useState([]);
  const [tps3rList, setTps3rList] = useState([]);
  const [tps3rId, setTps3rId] = useState('1');
  const [tps3rResidueKg, setTps3rResidueKg] = useState('');
  const [tpaWeighbridgeKg, setTpaWeighbridgeKg] = useState('');
  const [truckPlate, setTruckPlate] = useState('K 8124 AB');
  const [formMsg, setFormMsg] = useState(null);
  const [logs, setLogs] = useState([]);

  async function loadAll() {
    const units = await offlineDb.tps3rUnits.toArray();
    setTps3rList(units);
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

  async function handleAddDisposal(e) {
    e.preventDefault();
    if (isOfflineSim) {
      setFormMsg({ ok: false, text: 'Aktifkan mode Online untuk mencatat residu TPA.' });
      return;
    }
    try {
      const res = await recordDisposal(
        {
          tps3r_id: Number(tps3rId),
          tps3r_residue_kg: Number(tps3rResidueKg),
          tpa_weighbridge_kg: Number(tpaWeighbridgeKg),
          truck_plate: truckPlate
        },
        role
      );
      setTps3rResidueKg('');
      setTpaWeighbridgeKg('');
      setFormMsg({
        ok: !res.isAlert,
        text: res.isAlert
          ? `PERINGATAN: Selisih ${res.record.variance_pct}% melebihi batas 3%!`
          : `Tercatat normal (selisih ${res.record.variance_pct}% <= 3%).`
      });
      await loadAll();
    } catch (err) {
      setFormMsg({ ok: false, text: err.message });
    }
  }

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

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Truck size={18} className="text-teal-700" />
          Cek Residu TPS3R vs TPA (Batas 3%)
        </h2>

        <form onSubmit={handleAddDisposal} className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
          <CustomSelect
            value={tps3rId}
            onChange={setTps3rId}
            options={tps3rList.map((u) => ({ value: u.id, label: `${u.code} - ${u.name}` }))}
            title="Pilih Unit TPS3R"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="1"
              value={tps3rResidueKg}
              onChange={(e) => setTps3rResidueKg(e.target.value)}
              placeholder="Residu TPS3R (kg)"
              className="btn-field w-full rounded-lg border border-slate-300 px-3 text-xs font-bold"
            />
            <input
              type="number"
              min="1"
              value={tpaWeighbridgeKg}
              onChange={(e) => setTpaWeighbridgeKg(e.target.value)}
              placeholder="Timbang TPA (kg)"
              className="btn-field w-full rounded-lg border border-slate-300 px-3 text-xs font-bold"
            />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={truckPlate}
              onChange={(e) => setTruckPlate(e.target.value)}
              placeholder="Plat Truk"
              className="btn-field flex-1 rounded-lg border border-slate-300 px-3 text-xs font-mono"
            />
            <button type="submit" className="btn-field px-4 rounded-lg bg-teal-700 text-white text-xs font-bold cursor-pointer">
              Catat & Cek
            </button>
          </div>
        </form>

        {formMsg && (
          <div
            className={`p-2.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              formMsg.ok ? 'bg-emerald-50 text-emerald-800 border border-emerald-300' : 'bg-rose-50 text-rose-800 border border-rose-300'
            }`}
          >
            {formMsg.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
            {formMsg.text}
          </div>
        )}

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

import { useEffect, useState } from 'react';
import { BarChart3, Truck, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { offlineDb } from '../db/offlineDb';
import { fetchDisposals, fetchMassBalance, recordDisposal } from '../services/api';

export default function MassBalancePanel({ role, isOfflineSim }) {
  const [massRows, setMassRows] = useState([]);
  const [disposals, setDisposals] = useState([]);
  const [tps3rList, setTps3rList] = useState([]);
  const [tps3rId, setTps3rId] = useState('1');
  const [tps3rResidueKg, setTps3rResidueKg] = useState('');
  const [tpaWeighbridgeKg, setTpaWeighbridgeKg] = useState('');
  const [truckPlate, setTruckPlate] = useState('K 8124 AB');
  const [formMsg, setFormMsg] = useState(null);

  async function loadAll() {
    const units = await offlineDb.tps3rUnits.toArray();
    setTps3rList(units);
    if (isOfflineSim) return;
    const [mb, disp] = await Promise.all([fetchMassBalance(role), fetchDisposals(role)]);
    setMassRows(mb);
    setDisposals(disp);
  }

  useEffect(() => {
    loadAll();
  }, [role, isOfflineSim]);

  async function handleAddDisposal(e) {
    e.preventDefault();
    if (isOfflineSim) {
      setFormMsg({ ok: false, text: 'Aktifkan mode Online untuk mencatat rekonsiliasi TPA.' });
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
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <BarChart3 size={18} className="text-teal-700" />
          Neraca Massa per TPS3R
        </h2>
        <div className="space-y-2">
          {massRows.map((r) => {
            const totalOut = Number(r.sorted_output_kg) + Number(r.residue_kg);
            return (
              <div key={r.tps3r_id} className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">
                    {r.code} — {r.name} {r.is_pilot ? '(Pilot)' : ''}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 font-bold">
                    Keluar: {totalOut} kg
                  </span>
                </div>
                <p className="text-slate-600">
                  Input Warga: <b>{r.input_kg} kg</b> • Terpilah: <b>{r.sorted_output_kg} kg</b> • Residu: <b>{r.residue_kg} kg</b>
                </p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Truck size={18} className="text-teal-700" />
          Rekonsiliasi Residu TPS3R vs TPA
        </h2>

        {role !== 'DLH' && (
          <form onSubmit={handleAddDisposal} className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <select
              value={tps3rId}
              onChange={(e) => setTps3rId(e.target.value)}
              className="btn-field w-full rounded-lg border border-slate-300 px-3 text-xs bg-white font-semibold"
            >
              {tps3rList.map((u) => (
                <option key={u.id} value={u.id}>{u.code} - {u.name}</option>
              ))}
            </select>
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
        )}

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
    </div>
  );
}

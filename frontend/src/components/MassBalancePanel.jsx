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
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 size={20} className="text-teal-700" />
            Neraca Massa Real-Time per TPS3R (US-05)
          </h2>
          <span className="text-xs px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 font-semibold border border-teal-200">
            Target Akurasi &gt;= 95% (Varians &lt;= 5%)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="p-2">Unit TPS3R</th>
                <th className="p-2">Input Warga (kg)</th>
                <th className="p-2">Output Terpilah (kg)</th>
                <th className="p-2">Residu TPA (kg)</th>
                <th className="p-2">Status Neraca</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {massRows.map((r) => {
                const totalOut = Number(r.sorted_output_kg) + Number(r.residue_kg);
                return (
                  <tr key={r.tps3r_id}>
                    <td className="p-2 font-bold">
                      {r.code} — {r.name} {r.is_pilot ? '(Pilot)' : ''}
                    </td>
                    <td className="p-2">{r.input_kg} kg</td>
                    <td className="p-2">{r.sorted_output_kg} kg</td>
                    <td className="p-2">{r.residue_kg} kg</td>
                    <td className="p-2">
                      <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 font-bold">
                        Total Keluar: {totalOut} kg
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Truck size={20} className="text-teal-700" />
          Rekonsiliasi Residu TPS3R vs Jembatan Timbang TPA
        </h2>

        {role !== 'DLH' && (
          <form onSubmit={handleAddDisposal} className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-end bg-slate-50 p-3 rounded-xl border border-slate-200">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">TPS3R</label>
              <select
                value={tps3rId}
                onChange={(e) => setTps3rId(e.target.value)}
                className="btn-field w-full rounded-lg border border-slate-300 px-2 text-xs bg-white"
              >
                {tps3rList.map((u) => (
                  <option key={u.id} value={u.id}>{u.code} - {u.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Residu TPS3R (kg)</label>
              <input
                type="number"
                min="1"
                value={tps3rResidueKg}
                onChange={(e) => setTps3rResidueKg(e.target.value)}
                placeholder="1000"
                className="btn-field w-full rounded-lg border border-slate-300 px-2 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Timbang TPA (kg)</label>
              <input
                type="number"
                min="1"
                value={tpaWeighbridgeKg}
                onChange={(e) => setTpaWeighbridgeKg(e.target.value)}
                placeholder="1050"
                className="btn-field w-full rounded-lg border border-slate-300 px-2 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Plat Truk</label>
              <input
                type="text"
                value={truckPlate}
                onChange={(e) => setTruckPlate(e.target.value)}
                className="btn-field w-full rounded-lg border border-slate-300 px-2 text-xs font-mono"
              />
            </div>
            <button
              type="submit"
              className="btn-field rounded-lg bg-teal-700 text-white text-xs font-bold cursor-pointer px-3"
            >
              Catat & Cek
            </button>
          </form>
        )}

        {formMsg && (
          <div
            className={`p-3 rounded-lg text-xs font-semibold flex items-center gap-2 ${
              formMsg.ok ? 'bg-emerald-50 text-emerald-800 border border-emerald-300' : 'bg-rose-50 text-rose-800 border border-rose-300'
            }`}
          >
            {formMsg.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
            {formMsg.text}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="p-2">TPS3R</th>
                <th className="p-2">Plat Truk</th>
                <th className="p-2">Catatan TPS3R</th>
                <th className="p-2">Jembatan Timbang TPA</th>
                <th className="p-2">Selisih</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {disposals.map((d) => {
                const isAlert = Number(d.variance_pct) > 3;
                return (
                  <tr key={d.id} className={isAlert ? 'bg-rose-50/70' : ''}>
                    <td className="p-2 font-semibold">{d.tps3r_name}</td>
                    <td className="p-2 font-mono">{d.truck_plate}</td>
                    <td className="p-2">{d.tps3r_residue_kg} kg</td>
                    <td className="p-2">{d.tpa_weighbridge_kg} kg</td>
                    <td className="p-2">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold ${
                          isAlert ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {d.variance_pct}% {isAlert ? '(PERINGATAN > 3%)' : '(Normal)'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

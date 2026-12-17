import { useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import { offlineDb } from '../db/offlineDb';
import { fetchHouseholdLedger } from '../services/api';
import CustomSelect from './CustomSelect';

export default function HouseholdLedgerView({ role, isOfflineSim }) {
  const [households, setHouseholds] = useState([]);
  const [selectedId, setSelectedId] = useState('1');
  const [ledger, setLedger] = useState(null);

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

        <CustomSelect
          value={selectedId}
          onChange={setSelectedId}
          options={households.map((h) => ({
            value: h.id,
            label: `${h.barcode_id} (${h.house_short_code}) — ${h.head_name}`
          }))}
          title="Pilih Kartu Keluarga (KK)"
        />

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
              <div>
                <p className="font-bold text-slate-900">{tx.fraction_type} • {tx.weight_kg} kg</p>
                <p className="text-slate-600">{tx.tps3r_name}</p>
              </div>
              <p className="font-bold text-sm text-teal-800 shrink-0">
                +Rp {Number(tx.points_earned).toLocaleString('id-ID')}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

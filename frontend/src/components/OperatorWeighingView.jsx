import { useEffect, useMemo, useState } from 'react';
import { Scale, CheckCircle2, AlertTriangle, Trash2 } from 'lucide-react';
import { offlineDb } from '../db/offlineDb';
import CustomSelect from './CustomSelect';

const FRACTIONS = [
  { id: 'ORGANIK', label: 'Organik' },
  { id: 'PLASTIK', label: 'Plastik' },
  { id: 'LOGAM', label: 'Logam' },
  { id: 'KERTAS', label: 'Kertas' },
  { id: 'RESIDU', label: 'Residu' }
];

export default function OperatorWeighingView({ isOfflineSim, onQueueChanged }) {
  const [tps3rList, setTps3rList] = useState([]);
  const [households, setHouseholds] = useState([]);
  const [selectedTps3rId, setSelectedTps3rId] = useState('');
  const [selectedHouseholdId, setSelectedHouseholdId] = useState('');
  const [fractionType, setFractionType] = useState('PLASTIK');
  const [weightKg, setWeightKg] = useState('');
  const [pendingList, setPendingList] = useState([]);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  async function loadFromIndexedDb() {
    const [units, hhs, pending] = await Promise.all([
      offlineDb.tps3rUnits.toArray(),
      offlineDb.households.toArray(),
      offlineDb.pendingWeighings.where('synced').equals(0).reverse().toArray()
    ]);
    setTps3rList(units);
    setHouseholds(hhs);
    setPendingList(pending);
    if (units.length > 0 && !selectedTps3rId) {
      setSelectedTps3rId(String(units[0].id));
    }
  }

  useEffect(() => {
    loadFromIndexedDb();
  }, []);

  const availableHouseholds = useMemo(() => {
    const byTps = households.filter((h) => !selectedTps3rId || String(h.tps3r_id) === String(selectedTps3rId));
    return byTps.length > 0 ? byTps : households;
  }, [households, selectedTps3rId]);

  const selectedHousehold = useMemo(
    () => households.find((h) => String(h.id) === String(selectedHouseholdId)) || null,
    [households, selectedHouseholdId]
  );

  async function handleSaveWeighing(e) {
    e.preventDefault();
    if (!selectedHousehold) {
      setFeedback({ type: 'error', text: 'Pilih warga terlebih dahulu dari dropdown.' });
      return;
    }
    const weight = Number(weightKg);
    if (!Number.isFinite(weight) || weight <= 0) {
      setFeedback({ type: 'error', text: 'Berat sampah harus lebih dari 0 kg.' });
      return;
    }

    const record = {
      offline_uuid: crypto.randomUUID(),
      household_id: selectedHousehold.id,
      household_label: `${selectedHousehold.barcode_id} - ${selectedHousehold.head_name}`,
      tps3r_id: Number(selectedTps3rId) || selectedHousehold.tps3r_id,
      fraction_type: fractionType,
      weight_kg: weight,
      grade: 'A',
      is_sorted_binary: true,
      photo_url: null,
      synced: 0,
      created_at: new Date().toISOString()
    };

    await offlineDb.pendingWeighings.add(record);
    setWeightKg('');
    await loadFromIndexedDb();
    if (onQueueChanged) await onQueueChanged();
    setFeedback({
      type: 'success',
      text: isOfflineSim
        ? 'Tersimpan di memori HP (Offline). Tekan Sync saat Online.'
        : 'Tersimpan ke antrean lokal. Tekan Sync di atas untuk kirim.'
    });
  }

  async function handleDeletePending(localId) {
    await offlineDb.pendingWeighings.delete(localId);
    await loadFromIndexedDb();
    if (onQueueChanged) await onQueueChanged();
  }

  return (
    <div className="space-y-3">
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Scale size={18} className="text-teal-700" />
          Catat Timbangan Warga
        </h2>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Unit TPS3R</label>
          <CustomSelect
            value={selectedTps3rId}
            onChange={(val) => {
              setSelectedTps3rId(val);
              setSelectedHouseholdId('');
            }}
            options={tps3rList.map((u) => ({
              value: u.id,
              label: `${u.code} — ${u.name}${u.is_pilot ? ' (Pilot)' : ''}`
            }))}
            title="Pilih Unit TPS3R"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Warga Penyetor (KK)</label>
          <CustomSelect
            value={selectedHouseholdId}
            onChange={(val) => {
              setSelectedHouseholdId(val);
              setFeedback({ type: '', text: '' });
            }}
            options={availableHouseholds.map((hh) => ({
              value: hh.id,
              label: `${hh.barcode_id} (${hh.house_short_code}) — ${hh.head_name}`
            }))}
            placeholder="-- Pilih Warga --"
            title="Pilih Warga Penyetor"
          />
        </div>

        <form onSubmit={handleSaveWeighing} className="space-y-3 pt-1">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Jenis Sampah</label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {FRACTIONS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFractionType(f.id)}
                  className={`btn-field rounded-lg font-bold text-xs border cursor-pointer ${
                    fractionType === f.id
                      ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                      : 'bg-white text-slate-800 border-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Berat (kg)</label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              placeholder="Contoh: 4.5"
              className="btn-field w-full rounded-lg border border-slate-300 px-3 text-base font-bold"
            />
          </div>

          {feedback.text && (
            <div
              className={`rounded-lg p-3 text-xs font-semibold flex items-center gap-2 ${
                feedback.type === 'error'
                  ? 'bg-rose-50 text-rose-800 border border-rose-300'
                  : 'bg-emerald-50 text-emerald-800 border border-emerald-300'
              }`}
            >
              {feedback.type === 'error' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
              {feedback.text}
            </div>
          )}

          <button
            type="submit"
            className="btn-field w-full rounded-xl bg-teal-700 text-white font-bold text-sm cursor-pointer shadow-sm"
          >
            Simpan Timbangan ({isOfflineSim ? 'Offline' : 'Antrean'})
          </button>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
        <h3 className="text-sm font-bold text-slate-900">
          Antrean Belum Sync ({pendingList.length})
        </h3>
        {pendingList.length === 0 ? (
          <p className="text-xs text-slate-500">Semua timbangan sudah tersinkron.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {pendingList.map((item) => (
              <div key={item.localId} className="py-2 flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-bold text-slate-800">{item.household_label}</p>
                  <p className="text-slate-600">{item.fraction_type} • {item.weight_kg} kg</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeletePending(item.localId)}
                  className="p-2 text-rose-600 rounded-lg cursor-pointer"
                  title="Hapus"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

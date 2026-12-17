import { useEffect, useMemo, useState } from 'react';
import { Search, Scale, CheckCircle2, AlertTriangle, Camera, Trash2, Upload } from 'lucide-react';
import { offlineDb } from '../db/offlineDb';
import CustomSelect from './CustomSelect';

const FRACTIONS = [
  { id: 'ORGANIK', label: 'Organik' },
  { id: 'PLASTIK', label: 'Plastik' },
  { id: 'LOGAM', label: 'Logam' },
  { id: 'KERTAS', label: 'Kertas' },
  { id: 'RESIDU', label: 'Residu' }
];

const GRADES = [
  { id: 'A', label: 'Grade A (<5% kotor • 100%)' },
  { id: 'B', label: 'Grade B (5-15% • 80% + Foto)' },
  { id: 'C', label: 'Grade C (>15% • 50% + Foto)' }
];

const DEMO_PHOTO_PROOF =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">' +
      '<rect width="320" height="180" fill="#fef3c7"/>' +
      '<rect x="12" y="12" width="296" height="156" rx="8" fill="#ffffff" stroke="#d97706" stroke-width="2"/>' +
      '<text x="24" y="48" font-family="sans-serif" font-size="14" font-weight="bold" fill="#92400e">FOTO BUKTI KONTAMINASI</text>' +
      '<text x="24" y="78" font-family="sans-serif" font-size="12" fill="#334155">Diambil oleh Operator TPS3R (Demo)</text>' +
      '<text x="24" y="106" font-family="sans-serif" font-size="11" fill="#475569">Melindungi hak warga atas potongan poin</text>' +
    '</svg>'
  );

export default function OperatorWeighingView({ isOfflineSim, onQueueChanged }) {
  const [tps3rList, setTps3rList] = useState([]);
  const [households, setHouseholds] = useState([]);
  const [selectedTps3rId, setSelectedTps3rId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedHousehold, setSelectedHousehold] = useState(null);
  const [fractionType, setFractionType] = useState('PLASTIK');
  const [weightKg, setWeightKg] = useState('');
  const [isSortedBinary, setIsSortedBinary] = useState(true);
  const [grade, setGrade] = useState('A');
  const [showGradeMenu, setShowGradeMenu] = useState(false);
  const [photoUrl, setPhotoUrl] = useState('');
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

  const filteredHouseholds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const byTps = households.filter((h) => !selectedTps3rId || String(h.tps3r_id) === String(selectedTps3rId));
    const pool = byTps.length > 0 ? byTps : households;
    if (!q) return pool.slice(0, 5);
    return pool.filter(
      (h) =>
        h.barcode_id.toLowerCase().includes(q) ||
        h.house_short_code.toLowerCase().includes(q) ||
        h.head_name.toLowerCase().includes(q)
    );
  }, [households, selectedTps3rId, searchQuery]);

  function handleSelectHousehold(hh) {
    setSelectedHousehold(hh);
    setSearchQuery(`${hh.barcode_id} (${hh.house_short_code}) - ${hh.head_name}`);
    setFeedback({ type: '', text: '' });
  }

  function handlePhotoFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSaveWeighing(e) {
    e.preventDefault();
    if (!selectedHousehold) {
      setFeedback({ type: 'error', text: 'Pilih warga terlebih dahulu (cari KK-001 atau 101).' });
      return;
    }
    const weight = Number(weightKg);
    if (!Number.isFinite(weight) || weight <= 0) {
      setFeedback({ type: 'error', text: 'Berat sampah harus lebih dari 0 kg.' });
      return;
    }
    if ((grade === 'B' || grade === 'C') && !photoUrl) {
      setFeedback({ type: 'error', text: 'Wajib lampirkan foto bukti untuk Grade B atau Grade C.' });
      return;
    }

    const record = {
      offline_uuid: crypto.randomUUID(),
      household_id: selectedHousehold.id,
      household_label: `${selectedHousehold.barcode_id} - ${selectedHousehold.head_name}`,
      tps3r_id: Number(selectedTps3rId) || selectedHousehold.tps3r_id,
      fraction_type: fractionType,
      weight_kg: weight,
      grade,
      is_sorted_binary: isSortedBinary,
      photo_url: photoUrl || null,
      synced: 0,
      created_at: new Date().toISOString()
    };

    await offlineDb.pendingWeighings.add(record);
    setWeightKg('');
    setGrade('A');
    setShowGradeMenu(false);
    setPhotoUrl('');
    await loadFromIndexedDb();
    if (onQueueChanged) await onQueueChanged();
    setFeedback({
      type: 'success',
      text: isOfflineSim
        ? 'Tersimpan di memori HP (IndexedDB Offline). Tekan Sync saat internet nyala.'
        : 'Tersimpan ke antrean lokal. Tekan Sync di atas untuk kirim ke server.'
    });
  }

  async function handleDeletePending(localId) {
    await offlineDb.pendingWeighings.delete(localId);
    await loadFromIndexedDb();
    if (onQueueChanged) await onQueueChanged();
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Scale size={20} className="text-teal-700" />
            Pencatatan Timbangan Lapangan (Offline-First)
          </h2>
          <span className="text-xs px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 font-semibold border border-teal-200">
            Iterasi 1 • US-01 & US-02
          </span>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Unit TPS3R Aktif</label>
          <CustomSelect
            value={selectedTps3rId}
            onChange={(val) => {
              setSelectedTps3rId(val);
              setSelectedHousehold(null);
              setSearchQuery('');
            }}
            options={tps3rList.map((u) => ({
              value: u.id,
              label: `${u.code} — ${u.name}${u.is_pilot ? ' (Pilot)' : ''}`
            }))}
            title="Pilih Unit TPS3R"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Cari Warga (Scan Barcode KK-001 atau 3 Digit Nomor Rumah 101)
          </label>
          <div className="relative">
            <Search size={18} className="absolute left-3 top-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSelectedHousehold(null);
              }}
              placeholder="Ketik KK-001 atau 101 atau nama warga..."
              className="btn-field w-full rounded-lg border border-slate-300 pl-10 pr-3 text-sm"
            />
          </div>

          <div className="mt-2 flex flex-wrap gap-2">
            {filteredHouseholds.map((hh) => (
              <button
                key={hh.id}
                type="button"
                onClick={() => handleSelectHousehold(hh)}
                className={`btn-field px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer text-left ${
                  selectedHousehold?.id === hh.id
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200'
                }`}
              >
                {hh.barcode_id} ({hh.house_short_code}) • {hh.head_name}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSaveWeighing} className="space-y-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Jenis Sampah (Fraksi)</label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {FRACTIONS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFractionType(f.id)}
                  className={`btn-field rounded-lg font-bold text-sm border cursor-pointer ${
                    fractionType === f.id
                      ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                      : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status Pilahan Gerobak</label>
              <button
                type="button"
                onClick={() => setIsSortedBinary((v) => !v)}
                className={`btn-field w-full rounded-lg border font-semibold text-sm cursor-pointer ${
                  isSortedBinary
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-400'
                    : 'bg-rose-50 text-rose-800 border-rose-400'
                }`}
              >
                {isSortedBinary ? 'Memilah dari Rumah (Ya)' : 'Tercampur / Tidak Memilah'}
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                Mutu: <b className="text-teal-800">Grade {grade}</b> {grade === 'A' ? '(Bersih • 100%)' : '(Potong Mutu + Wajib Foto)'}
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = !showGradeMenu;
                  setShowGradeMenu(next);
                  if (!next) {
                    setGrade('A');
                    setPhotoUrl('');
                  }
                }}
                className="text-xs font-bold text-teal-700 underline cursor-pointer"
              >
                {showGradeMenu ? 'Reset ke Grade A (Bersih)' : 'Sampah Kotor? (Ubah Grade)'}
              </button>
            </div>

            {showGradeMenu && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
                {GRADES.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGrade(g.id)}
                    className={`btn-field px-3 rounded-lg text-xs font-bold border cursor-pointer ${
                      grade === g.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {(grade === 'B' || grade === 'C') && (
            <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 space-y-2">
              <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <Camera size={16} /> Wajib Foto Bukti (Perlindungan Hak Warga untuk Grade {grade})
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <label className="btn-field px-3.5 rounded-lg bg-white border border-amber-400 text-amber-900 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload size={15} />
                  <span>{photoUrl ? 'Ganti Foto' : 'Ambil / Pilih Foto'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoFileChange}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setPhotoUrl(DEMO_PHOTO_PROOF)}
                  className="btn-field px-3.5 rounded-lg bg-amber-600 text-white text-xs font-bold cursor-pointer"
                >
                  Pakai Foto Contoh (Demo)
                </button>
              </div>
              {photoUrl && (
                <img src={photoUrl} alt="Bukti kontaminasi" className="h-24 rounded-lg border border-amber-300" />
              )}
            </div>
          )}

          {feedback.text && (
            <div
              className={`rounded-lg p-3 text-sm font-medium flex items-center gap-2 ${
                feedback.type === 'error'
                  ? 'bg-rose-50 text-rose-800 border border-rose-300'
                  : 'bg-emerald-50 text-emerald-800 border border-emerald-300'
              }`}
            >
              {feedback.type === 'error' ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
              {feedback.text}
            </div>
          )}

          <button
            type="submit"
            className="btn-field w-full rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-base cursor-pointer shadow-sm"
          >
            Simpan Timbangan ({isOfflineSim ? 'Mode Offline' : 'Antrean Lokal'})
          </button>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
        <h3 className="text-sm font-bold text-slate-900">
          Antrean Luring Belum Tersinkron ({pendingList.length})
        </h3>
        {pendingList.length === 0 ? (
          <p className="text-xs text-slate-500">Semua data timbangan sudah tersinkron ke server.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {pendingList.map((item) => (
              <div key={item.localId} className="py-2 flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-bold text-slate-800">{item.household_label}</p>
                  <p className="text-slate-600">
                    {item.fraction_type} • {item.weight_kg} kg • Grade {item.grade}
                    {item.photo_url ? ' • Ada Foto' : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeletePending(item.localId)}
                  className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                  title="Hapus dari antrean"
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

import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { QrCode, ScanLine, Lock, CheckCircle2, AlertTriangle, Camera, Upload } from 'lucide-react';
import { offlineDb } from '../db/offlineDb';
import { createBatchQr, fetchBatches, fetchUnbatchedWeighings, scanBatchQr } from '../services/api';
import CustomSelect from './CustomSelect';

const FRACTIONS = ['ORGANIK', 'PLASTIK', 'LOGAM', 'KERTAS', 'RESIDU'];

const DEMO_BATCH_PHOTO =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">' +
      '<rect width="320" height="180" fill="#fef3c7"/>' +
      '<rect x="12" y="12" width="296" height="156" rx="8" fill="#ffffff" stroke="#d97706" stroke-width="2"/>' +
      '<text x="24" y="48" font-family="sans-serif" font-size="14" font-weight="bold" fill="#92400e">FOTO KONTAINER BATCH</text>' +
      '<text x="24" y="78" font-family="sans-serif" font-size="12" fill="#334155">Validasi Visual Kontaminasi (Demo)</text>' +
    '</svg>'
  );

export default function BatchQrPanel({ role, isOfflineSim }) {
  const [tps3rList, setTps3rList] = useState([]);
  const [batches, setBatches] = useState([]);
  const [unbatched, setUnbatched] = useState([]);
  const [selectedWeighingIds, setSelectedWeighingIds] = useState([]);
  const [tps3rId, setTps3rId] = useState('1');
  const [fractionType, setFractionType] = useState('PLASTIK');
  const [grossWeightKg, setGrossWeightKg] = useState('');
  const [grade, setGrade] = useState('A');
  const [showGradeMenu, setShowGradeMenu] = useState(false);
  const [photoProofUrl, setPhotoProofUrl] = useState('');
  const [activeBatch, setActiveBatch] = useState(null);
  const [scanCode, setScanCode] = useState('SN-QR-2026-001');
  const [scanResult, setScanResult] = useState(null);
  const [formMsg, setFormMsg] = useState(null);

  async function loadData() {
    const units = await offlineDb.tps3rUnits.toArray();
    setTps3rList(units);
    if (units.length > 0 && !tps3rId) setTps3rId(String(units[0].id));
    if (!isOfflineSim) {
      const [list, pendingWeighings] = await Promise.all([
        fetchBatches(role),
        fetchUnbatchedWeighings(tps3rId, fractionType, role)
      ]);
      setBatches(list);
      setUnbatched(pendingWeighings);
      if (list.length > 0 && !activeBatch) setActiveBatch(list[0]);
    }
  }

  useEffect(() => {
    setSelectedWeighingIds([]);
    loadData();
  }, [isOfflineSim, tps3rId, fractionType]);

  function toggleWeighingSelection(w) {
    const exists = selectedWeighingIds.includes(w.id);
    const nextIds = exists
      ? selectedWeighingIds.filter((id) => id !== w.id)
      : [...selectedWeighingIds, w.id];
    setSelectedWeighingIds(nextIds);
    const total = unbatched
      .filter((item) => nextIds.includes(item.id))
      .reduce((sum, item) => sum + Number(item.weight_kg), 0);
    setGrossWeightKg(total > 0 ? String(Number(total.toFixed(2))) : '');
  }

  function selectAllUnbatched() {
    const allIds = unbatched.map((w) => w.id);
    setSelectedWeighingIds(allIds);
    const total = unbatched.reduce((sum, item) => sum + Number(item.weight_kg), 0);
    setGrossWeightKg(total > 0 ? String(Number(total.toFixed(2))) : '');
  }

  async function handleCreateBatch(e) {
    e.preventDefault();
    if (isOfflineSim) {
      setFormMsg({ ok: false, text: 'Aktifkan mode Online untuk generate Batch QR pusat.' });
      return;
    }
    const weight = Number(grossWeightKg);
    if (!Number.isFinite(weight) || weight <= 0) {
      setFormMsg({ ok: false, text: 'Pilih setoran warga atau isi berat kotor > 0 kg.' });
      return;
    }
    if ((grade === 'B' || grade === 'C') && !photoProofUrl) {
      setFormMsg({ ok: false, text: 'Wajib lampirkan foto bukti untuk Grade B atau C.' });
      return;
    }

    try {
      const res = await createBatchQr(
        {
          tps3r_id: Number(tps3rId),
          fraction_type: fractionType,
          gross_weight_kg: weight,
          grade,
          photo_proof_url: photoProofUrl || null,
          weighing_ids: selectedWeighingIds
        },
        role
      );
      setActiveBatch(res.batch);
      setSelectedWeighingIds([]);
      setGrossWeightKg('');
      setGrade('A');
      setShowGradeMenu(false);
      setPhotoProofUrl('');
      setFormMsg({ ok: true, text: `Batch QR ${res.batch.batch_qr_code} berhasil dibuat.` });
      await loadData();
    } catch (err) {
      setFormMsg({ ok: false, text: err.message });
    }
  }

  async function handleScan(codeToScan) {
    const code = (codeToScan ?? scanCode).trim();
    if (!code) return;
    if (isOfflineSim) {
      setScanResult({ ok: false, message: 'Verifikasi anti-klaim ganda membutuhkan koneksi Online.' });
      return;
    }
    const res = await scanBatchQr(code, 'RECEIVED_LOCKED', role);
    setScanResult(res);
    await loadData();
  }

  return (
    <div className="space-y-3">
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <ScanLine size={18} className="text-teal-700" />
          Scan & Anti-Double Counting
        </h2>

        {activeBatch && (
          <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="bg-white p-1.5 rounded-lg border border-slate-200 shrink-0">
              <QRCodeSVG value={activeBatch.batch_qr_code} size={72} />
            </div>
            <div className="text-xs space-y-1 min-w-0">
              <p className="font-bold text-sm text-slate-900 truncate">{activeBatch.batch_qr_code}</p>
              <p className="text-slate-600">{activeBatch.tps3r_name} • {activeBatch.fraction_type}</p>
              <p className="text-slate-600">Bersih: {activeBatch.net_weight_kg} kg (Grade {activeBatch.grade})</p>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold ${
                  activeBatch.status === 'RECEIVED_LOCKED'
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {activeBatch.status === 'RECEIVED_LOCKED' && <Lock size={11} />}
                {activeBatch.status}
              </span>
            </div>
          </div>
        )}

        <div className="flex gap-2">
          <input
            type="text"
            value={scanCode}
            onChange={(e) => setScanCode(e.target.value)}
            placeholder="SN-QR-2026-001"
            className="btn-field flex-1 rounded-lg border border-slate-300 px-3 text-xs font-mono"
          />
          <button
            type="button"
            onClick={() => handleScan()}
            className="btn-field px-4 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer shrink-0"
          >
            Scan & Kunci
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setScanCode('SN-QR-2026-001');
            handleScan('SN-QR-2026-001');
          }}
          className="w-full py-2 rounded-lg bg-rose-50 text-rose-800 border border-rose-200 text-xs font-bold cursor-pointer"
        >
          Uji Scan QR Terkunci (SN-QR-2026-001)
        </button>

        {scanResult && (
          <div
            className={`p-3 rounded-lg text-xs font-semibold flex items-center gap-2 ${
              scanResult.ok
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                : 'bg-rose-50 text-rose-800 border border-rose-300'
            }`}
          >
            {scanResult.ok ? <CheckCircle2 size={16} className="shrink-0" /> : <AlertTriangle size={16} className="shrink-0" />}
            <span>{scanResult.message}</span>
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <QrCode size={18} className="text-teal-700" />
          Buat Batch QR Baru (Dari Timbangan Warga)
        </h2>

        <form onSubmit={handleCreateBatch} className="space-y-3">
          <CustomSelect
            value={tps3rId}
            onChange={setTps3rId}
            options={tps3rList.map((u) => ({ value: u.id, label: `${u.code} — ${u.name}` }))}
            title="Pilih Unit TPS3R"
          />

          <div className="grid grid-cols-2 gap-2">
            <CustomSelect
              value={fractionType}
              onChange={setFractionType}
              options={FRACTIONS.map((f) => ({ value: f, label: f }))}
              title="Pilih Fraksi Sampah"
            />
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={grossWeightKg}
              onChange={(e) => setGrossWeightKg(e.target.value)}
              placeholder="Berat Total (kg)"
              className="btn-field w-full rounded-lg border border-slate-300 px-3 text-sm font-bold"
            />
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-slate-800">
                Setoran Warga Belum Masuk Batch ({unbatched.length})
              </p>
              {unbatched.length > 0 && (
                <button
                  type="button"
                  onClick={selectAllUnbatched}
                  className="text-xs font-bold text-teal-700 underline cursor-pointer"
                >
                  Pilih Semua
                </button>
              )}
            </div>

            {unbatched.length === 0 ? (
              <p className="text-xs text-slate-500">
                Belum ada timbangan baru untuk TPS3R & fraksi ini (bisa timbang & Sync dulu, atau isi berat manual).
              </p>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {unbatched.map((w) => {
                  const checked = selectedWeighingIds.includes(w.id);
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => toggleWeighingSelection(w)}
                      className={`w-full p-2.5 rounded-lg border text-left text-xs flex items-center justify-between cursor-pointer ${
                        checked
                          ? 'bg-teal-700 text-white border-teal-700'
                          : 'bg-white text-slate-800 border-slate-300'
                      }`}
                    >
                      <div>
                        <p className="font-bold">{w.barcode_id} ({w.house_short_code}) • {w.head_name}</p>
                        <p className={checked ? 'text-teal-100' : 'text-slate-500'}>
                          Grade {w.grade}
                        </p>
                      </div>
                      <span className="font-bold text-sm shrink-0">{w.weight_kg} kg</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                Mutu Kontainer: <b className="text-teal-800">Grade {grade}</b>
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = !showGradeMenu;
                  setShowGradeMenu(next);
                  if (!next) {
                    setGrade('A');
                    setPhotoProofUrl('');
                  }
                }}
                className="text-xs font-bold text-teal-700 underline cursor-pointer"
              >
                {showGradeMenu ? 'Reset ke Grade A' : 'Ada Kontaminasi? (Ubah Grade)'}
              </button>
            </div>

            {showGradeMenu && (
              <div className="grid grid-cols-3 gap-2 mt-2">
                {['A', 'B', 'C'].map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGrade(g)}
                    className={`btn-field rounded-lg text-xs font-bold border cursor-pointer ${
                      grade === g ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-800 border-slate-300'
                    }`}
                  >
                    Grade {g}
                  </button>
                ))}
              </div>
            )}
          </div>

          {(grade === 'B' || grade === 'C') && (
            <div className="bg-amber-50 border border-amber-300 rounded-lg p-3 space-y-2">
              <p className="text-xs font-bold text-amber-900 flex items-center gap-1">
                <Camera size={14} /> Wajib Foto Bukti (Grade {grade})
              </p>
              <div className="flex flex-wrap gap-2">
                <label className="btn-field px-3.5 rounded-lg bg-white border border-amber-400 text-amber-900 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload size={15} />
                  <span>{photoProofUrl ? 'Ganti Foto' : 'Ambil / Pilih Foto'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') setPhotoProofUrl(reader.result);
                      };
                      reader.readAsDataURL(file);
                    }}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setPhotoProofUrl(DEMO_BATCH_PHOTO)}
                  className="btn-field px-3.5 rounded-lg bg-amber-600 text-white text-xs font-bold cursor-pointer"
                >
                  Pakai Foto Contoh
                </button>
              </div>
              {photoProofUrl && (
                <img src={photoProofUrl} alt="Bukti Batch" className="h-20 rounded border border-amber-300" />
              )}
            </div>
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

          <button type="submit" className="btn-field w-full rounded-xl bg-teal-700 text-white font-bold text-sm cursor-pointer">
            Generate Batch QR-Code
          </button>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
        <h3 className="text-sm font-bold text-slate-900">Daftar Batch QR ({batches.length})</h3>
        <div className="space-y-2">
          {batches.map((b) => (
            <div key={b.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-mono font-bold text-slate-900">{b.batch_qr_code}</p>
                <p className="text-slate-600">{b.tps3r_name} • {b.fraction_type} • {b.net_weight_kg} kg (Grade {b.grade})</p>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <span
                  className={`px-2 py-0.5 rounded-full font-bold ${
                    b.status === 'RECEIVED_LOCKED' ? 'bg-rose-100 text-rose-800' : 'bg-teal-100 text-teal-800'
                  }`}
                >
                  {b.status}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveBatch(b);
                    setScanCode(b.batch_qr_code);
                  }}
                  className="text-teal-700 font-bold underline cursor-pointer"
                >
                  Pilih QR
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

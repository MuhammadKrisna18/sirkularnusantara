import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { QrCode, ScanLine, Lock, CheckCircle2, AlertTriangle, Camera } from 'lucide-react';
import { offlineDb } from '../db/offlineDb';
import { createBatchQr, fetchBatches, scanBatchQr } from '../services/api';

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
  const [tps3rId, setTps3rId] = useState('1');
  const [fractionType, setFractionType] = useState('PLASTIK');
  const [grossWeightKg, setGrossWeightKg] = useState('');
  const [grade, setGrade] = useState('A');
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
      const list = await fetchBatches(role);
      setBatches(list);
      if (list.length > 0 && !activeBatch) setActiveBatch(list[0]);
    }
  }

  useEffect(() => {
    loadData();
  }, [isOfflineSim]);

  async function handleCreateBatch(e) {
    e.preventDefault();
    if (isOfflineSim) {
      setFormMsg({ ok: false, text: 'Aktifkan mode Online untuk generate Batch QR pusat.' });
      return;
    }
    const weight = Number(grossWeightKg);
    if (!Number.isFinite(weight) || weight <= 0) {
      setFormMsg({ ok: false, text: 'Berat kotor harus lebih dari 0 kg.' });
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
          photo_proof_url: photoProofUrl || null
        },
        role
      );
      setActiveBatch(res.batch);
      setGrossWeightKg('');
      setGrade('A');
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
          Buat Batch QR Baru
        </h2>

        <form onSubmit={handleCreateBatch} className="space-y-3">
          <select
            value={tps3rId}
            onChange={(e) => setTps3rId(e.target.value)}
            className="btn-field w-full rounded-lg border border-slate-300 px-3 text-xs bg-white font-semibold"
          >
            {tps3rList.map((u) => (
              <option key={u.id} value={u.id}>
                {u.code} — {u.name}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={fractionType}
              onChange={(e) => setFractionType(e.target.value)}
              className="btn-field w-full rounded-lg border border-slate-300 px-3 text-xs bg-white font-semibold"
            >
              {FRACTIONS.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
            <input
              type="number"
              step="0.5"
              min="0.5"
              value={grossWeightKg}
              onChange={(e) => setGrossWeightKg(e.target.value)}
              placeholder="Berat (kg)"
              className="btn-field w-full rounded-lg border border-slate-300 px-3 text-sm font-bold"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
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

          {(grade === 'B' || grade === 'C') && (
            <div className="bg-amber-50 border border-amber-300 rounded-lg p-3 space-y-2">
              <p className="text-xs font-bold text-amber-900 flex items-center gap-1">
                <Camera size={14} /> Wajib Foto Bukti (Grade {grade})
              </p>
              <button
                type="button"
                onClick={() => setPhotoProofUrl(DEMO_BATCH_PHOTO)}
                className="btn-field w-full px-3 rounded-lg bg-amber-600 text-white text-xs font-bold cursor-pointer"
              >
                Lampirkan Foto Contoh (Demo)
              </button>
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

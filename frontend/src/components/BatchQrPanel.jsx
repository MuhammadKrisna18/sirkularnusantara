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
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <QrCode size={20} className="text-teal-700" />
            Generate Batch QR-Code Kontainer (US-03)
          </h2>

          <form onSubmit={handleCreateBatch} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Unit TPS3R</label>
              <select
                value={tps3rId}
                onChange={(e) => setTps3rId(e.target.value)}
                className="btn-field w-full rounded-lg border border-slate-300 px-3 text-sm bg-white"
              >
                {tps3rList.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.code} — {u.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Fraksi</label>
                <select
                  value={fractionType}
                  onChange={(e) => setFractionType(e.target.value)}
                  className="btn-field w-full rounded-lg border border-slate-300 px-3 text-sm bg-white"
                >
                  {FRACTIONS.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Berat Kotor (kg)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={grossWeightKg}
                  onChange={(e) => setGrossWeightKg(e.target.value)}
                  placeholder="Contoh: 80"
                  className="btn-field w-full rounded-lg border border-slate-300 px-3 text-sm font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Grade Kontaminasi</label>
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
            </div>

            {(grade === 'B' || grade === 'C') && (
              <div className="bg-amber-50 border border-amber-300 rounded-lg p-3 space-y-2">
                <p className="text-xs font-bold text-amber-900 flex items-center gap-1">
                  <Camera size={15} /> Wajib Foto Bukti untuk Grade {grade}
                </p>
                <button
                  type="button"
                  onClick={() => setPhotoProofUrl(DEMO_BATCH_PHOTO)}
                  className="btn-field px-3 rounded-lg bg-amber-600 text-white text-xs font-bold cursor-pointer"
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

            <button
              type="submit"
              className="btn-field w-full rounded-xl bg-teal-700 text-white font-bold text-sm cursor-pointer"
            >
              Generate Batch QR-Code
            </button>
          </form>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <ScanLine size={20} className="text-teal-700" />
            Scan & Anti-Double Counting (US-04)
          </h2>

          {activeBatch && (
            <div className="flex items-center gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="bg-white p-2 rounded-lg border border-slate-200">
                <QRCodeSVG value={activeBatch.batch_qr_code} size={84} />
              </div>
              <div className="text-xs space-y-1">
                <p className="font-bold text-sm text-slate-900">{activeBatch.batch_qr_code}</p>
                <p className="text-slate-600">{activeBatch.tps3r_name} • {activeBatch.fraction_type}</p>
                <p className="text-slate-600">
                  Kotor: {activeBatch.gross_weight_kg} kg • Bersih: {activeBatch.net_weight_kg} kg (Grade {activeBatch.grade})
                </p>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold ${
                    activeBatch.status === 'RECEIVED_LOCKED'
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {activeBatch.status === 'RECEIVED_LOCKED' && <Lock size={12} />}
                  {activeBatch.status}
                </span>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">Simulasi Scan Kode Batch QR</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={scanCode}
                onChange={(e) => setScanCode(e.target.value)}
                placeholder="Contoh: SN-QR-2026-001"
                className="btn-field flex-1 rounded-lg border border-slate-300 px-3 text-sm font-mono"
              />
              <button
                type="button"
                onClick={() => handleScan()}
                className="btn-field px-4 rounded-lg bg-slate-900 text-white text-sm font-bold cursor-pointer"
              >
                Scan & Kunci
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setScanCode('SN-QR-2026-001');
                  handleScan('SN-QR-2026-001');
                }}
                className="px-2.5 py-1 rounded bg-rose-50 text-rose-800 border border-rose-200 text-xs font-semibold cursor-pointer"
              >
                Uji Scan QR Terkunci (SN-QR-2026-001)
              </button>
            </div>
          </div>

          {scanResult && (
            <div
              className={`p-3 rounded-lg text-xs font-semibold flex items-center gap-2 ${
                scanResult.ok
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                  : 'bg-rose-50 text-rose-800 border border-rose-300'
              }`}
            >
              {scanResult.ok ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
              {scanResult.message}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <h3 className="text-sm font-bold text-slate-900 mb-2">Daftar Batch QR Terdaftar ({batches.length})</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="p-2">Kode QR</th>
                <th className="p-2">TPS3R</th>
                <th className="p-2">Fraksi</th>
                <th className="p-2">Berat Bersih</th>
                <th className="p-2">Grade</th>
                <th className="p-2">Status</th>
                <th className="p-2">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {batches.map((b) => (
                <tr key={b.id}>
                  <td className="p-2 font-mono font-bold">{b.batch_qr_code}</td>
                  <td className="p-2">{b.tps3r_name}</td>
                  <td className="p-2">{b.fraction_type}</td>
                  <td className="p-2">{b.net_weight_kg} kg</td>
                  <td className="p-2">Grade {b.grade}</td>
                  <td className="p-2">
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold ${
                        b.status === 'RECEIVED_LOCKED' ? 'bg-rose-100 text-rose-800' : 'bg-teal-100 text-teal-800'
                      }`}
                    >
                      {b.status}
                    </span>
                  </td>
                  <td className="p-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveBatch(b);
                        setScanCode(b.batch_qr_code);
                      }}
                      className="text-teal-700 font-semibold underline cursor-pointer"
                    >
                      Pilih QR
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

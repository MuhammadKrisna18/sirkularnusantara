import { useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { QrCode, ScanLine, Lock, CheckCircle2, AlertTriangle } from 'lucide-react';
import { offlineDb } from '../db/offlineDb';
import { createBatchQr, fetchBatches, fetchUnbatchedWeighings, scanBatchQr } from '../services/api';
import CustomSelect from './CustomSelect';

export default function BatchQrPanel({ role, isOfflineSim }) {
  const [tps3rList, setTps3rList] = useState([]);
  const [batches, setBatches] = useState([]);
  const [allUnbatched, setAllUnbatched] = useState([]);
  const [selectedWeighingIds, setSelectedWeighingIds] = useState([]);
  const [tps3rId, setTps3rId] = useState('');
  const [fractionType, setFractionType] = useState('');
  const [activeBatch, setActiveBatch] = useState(null);
  const [scanCode, setScanCode] = useState('SN-QR-2026-001');
  const [scanResult, setScanResult] = useState(null);
  const [formMsg, setFormMsg] = useState(null);

  async function loadData() {
    const units = await offlineDb.tps3rUnits.toArray();
    setTps3rList(units);
    if (!isOfflineSim) {
      const [list, pendingWeighings] = await Promise.all([
        fetchBatches(role),
        fetchUnbatchedWeighings(null, null, role)
      ]);
      setBatches(list);
      setAllUnbatched(pendingWeighings);
      if (list.length > 0 && !activeBatch) setActiveBatch(list[0]);

      if (pendingWeighings.length > 0) {
        const validTpsIds = [...new Set(pendingWeighings.map((w) => String(w.tps3r_id)))];
        const nextTpsId = validTpsIds.includes(String(tps3rId)) ? String(tps3rId) : validTpsIds[0];
        setTps3rId(nextTpsId);

        const validFractions = [
          ...new Set(pendingWeighings.filter((w) => String(w.tps3r_id) === nextTpsId).map((w) => w.fraction_type))
        ];
        const nextFraction = validFractions.includes(fractionType) ? fractionType : validFractions[0] || '';
        setFractionType(nextFraction);
      } else {
        setTps3rId('');
        setFractionType('');
      }
    }
  }

  useEffect(() => {
    setSelectedWeighingIds([]);
    loadData();
  }, [isOfflineSim]);

  const availableTps3rOptions = useMemo(() => {
    const tpsIdsWithWaste = new Set(allUnbatched.map((w) => String(w.tps3r_id)));
    return tps3rList
      .filter((u) => tpsIdsWithWaste.has(String(u.id)))
      .map((u) => ({ value: String(u.id), label: `${u.code} — ${u.name}` }));
  }, [tps3rList, allUnbatched]);

  const availableFractionOptions = useMemo(() => {
    const fracs = [
      ...new Set(allUnbatched.filter((w) => String(w.tps3r_id) === String(tps3rId)).map((w) => w.fraction_type))
    ];
    return fracs.map((f) => ({ value: f, label: f }));
  }, [allUnbatched, tps3rId]);

  const unbatchedForSelection = useMemo(
    () =>
      allUnbatched.filter(
        (w) => String(w.tps3r_id) === String(tps3rId) && w.fraction_type === fractionType
      ),
    [allUnbatched, tps3rId, fractionType]
  );

  const selectedTotalKg = useMemo(() => {
    const total = unbatchedForSelection
      .filter((item) => selectedWeighingIds.includes(item.id))
      .reduce((sum, item) => sum + Number(item.weight_kg), 0);
    return Number(total.toFixed(2));
  }, [unbatchedForSelection, selectedWeighingIds]);

  function handleTpsChange(nextTpsId) {
    setTps3rId(nextTpsId);
    setSelectedWeighingIds([]);
    const fracs = [
      ...new Set(allUnbatched.filter((w) => String(w.tps3r_id) === String(nextTpsId)).map((w) => w.fraction_type))
    ];
    setFractionType(fracs[0] || '');
  }

  function handleFractionChange(nextFraction) {
    setFractionType(nextFraction);
    setSelectedWeighingIds([]);
  }

  function toggleWeighingSelection(w) {
    setSelectedWeighingIds((prev) =>
      prev.includes(w.id) ? prev.filter((id) => id !== w.id) : [...prev, w.id]
    );
  }

  function selectAllUnbatched() {
    setSelectedWeighingIds(unbatchedForSelection.map((w) => w.id));
  }

  async function handleCreateBatch(e) {
    e.preventDefault();
    if (isOfflineSim) {
      setFormMsg({ ok: false, text: 'Aktifkan mode Online untuk generate Batch QR.' });
      return;
    }
    if (selectedWeighingIds.length === 0 || selectedTotalKg <= 0) {
      setFormMsg({ ok: false, text: 'Centang minimal 1 setoran warga terlebih dahulu.' });
      return;
    }

    try {
      const res = await createBatchQr(
        {
          tps3r_id: Number(tps3rId),
          fraction_type: fractionType,
          gross_weight_kg: selectedTotalKg,
          grade: 'A',
          photo_proof_url: null,
          weighing_ids: selectedWeighingIds
        },
        role
      );
      setActiveBatch(res.batch);
      setSelectedWeighingIds([]);
      setFormMsg({ ok: true, text: `Batch QR ${res.batch.batch_qr_code} (${selectedTotalKg} kg) berhasil dibuat.` });
      await loadData();
    } catch (err) {
      setFormMsg({ ok: false, text: err.message });
    }
  }

  async function handleScan(codeToScan) {
    const code = (codeToScan ?? scanCode).trim();
    if (!code) return;
    if (isOfflineSim) {
      setScanResult({ ok: false, message: 'Verifikasi QR membutuhkan koneksi Online.' });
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
              <p className="text-slate-600">Berat: {activeBatch.net_weight_kg} kg</p>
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

        {allUnbatched.length === 0 ? (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
            Belum ada setoran warga yang menunggu dikemas. Silakan timbang & Sync di tab <b>Timbang Warga</b> terlebih dahulu.
          </div>
        ) : (
          <form onSubmit={handleCreateBatch} className="space-y-3">
            <CustomSelect
              value={tps3rId}
              onChange={handleTpsChange}
              options={availableTps3rOptions}
              title="Pilih TPS3R (Yang Ada Setoran)"
            />

            <CustomSelect
              value={fractionType}
              onChange={handleFractionChange}
              options={availableFractionOptions}
              title="Pilih Jenis Sampah (Yang Ada Setoran)"
            />

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-800">
                  Setoran Warga Tersedia ({unbatchedForSelection.length})
                </p>
                {unbatchedForSelection.length > 0 && (
                  <button
                    type="button"
                    onClick={selectAllUnbatched}
                    className="text-xs font-bold text-teal-700 underline cursor-pointer"
                  >
                    Pilih Semua
                  </button>
                )}
              </div>

              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {unbatchedForSelection.map((w) => {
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
                      <span className="font-bold">{w.barcode_id} ({w.house_short_code}) • {w.head_name}</span>
                      <span className="font-bold text-sm shrink-0">{w.weight_kg} kg</span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-1 border-t border-slate-200 flex items-center justify-between text-xs">
                <span className="text-slate-600 font-medium">Total Berat Terpilih</span>
                <span className="font-extrabold text-teal-800 text-sm">{selectedTotalKg} kg</span>
              </div>
            </div>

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
              Generate Batch QR-Code ({selectedTotalKg} kg)
            </button>
          </form>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
        <h3 className="text-sm font-bold text-slate-900">Riwayat Batch QR ({batches.length})</h3>
        <div className="space-y-2">
          {batches.map((b) => {
            const isSelected = activeBatch?.batch_qr_code === b.batch_qr_code;
            return (
              <div
                key={b.id}
                className={`p-3 rounded-lg border flex items-center justify-between gap-2 text-xs ${
                  isSelected ? 'border-teal-600 bg-teal-50/60' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div>
                  <p className="font-mono font-bold text-slate-900">{b.batch_qr_code}</p>
                  <p className="text-slate-600">{b.tps3r_name} • {b.fraction_type} • {b.net_weight_kg} kg</p>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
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
                      setScanResult(null);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                      isSelected ? 'bg-slate-900 text-white' : 'bg-teal-700 text-white'
                    }`}
                  >
                    {isSelected ? 'Terpilih' : 'Pilih QR'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Lock, ShieldAlert, CheckCircle2, AlertTriangle, Handshake, PackageCheck } from 'lucide-react';
import {
  createCollectorPurchase,
  fetchBatches,
  fetchBootstrap,
  fetchCollectorTransactions,
  fetchPriceIndices
} from '../services/api';
import CustomSelect from './CustomSelect';

export default function CollectorView({ role, isOfflineSim }) {
  const [collectors, setCollectors] = useState([]);
  const [collectorId, setCollectorId] = useState('1');
  const [batches, setBatches] = useState([]);
  const [selectedTpsId, setSelectedTpsId] = useState('');
  const [selectedQr, setSelectedQr] = useState('');
  const [privatePrice, setPrivatePrice] = useState('');
  const [notes, setNotes] = useState('');
  const [myTransactions, setMyTransactions] = useState([]);
  const [priceIndices, setPriceIndices] = useState([]);
  const [feedback, setFeedback] = useState(null);

  async function loadAll(activeId = collectorId) {
    if (isOfflineSim) return;
    const [boot, batchList, txList, prices] = await Promise.all([
      fetchBootstrap(role),
      fetchBatches(role),
      fetchCollectorTransactions(activeId, role),
      fetchPriceIndices(role)
    ]);
    setCollectors(boot.collectors || []);
    const unlocked = batchList.filter((b) => b.status !== 'RECEIVED_LOCKED');
    setBatches(unlocked);
    setMyTransactions(txList);
    setPriceIndices(prices);

    if (unlocked.length > 0) {
      const validTpsIds = [...new Set(unlocked.map((b) => String(b.tps3r_id)))];
      const nextTpsId = validTpsIds.includes(String(selectedTpsId)) ? String(selectedTpsId) : validTpsIds[0];
      setSelectedTpsId(nextTpsId);

      const batchesInTps = unlocked.filter((b) => String(b.tps3r_id) === nextTpsId);
      const stillValidQr = batchesInTps.some((b) => b.batch_qr_code === selectedQr);
      setSelectedQr(stillValidQr ? selectedQr : batchesInTps[0]?.batch_qr_code || '');
    } else {
      setSelectedTpsId('');
      setSelectedQr('');
    }
  }

  useEffect(() => {
    loadAll(collectorId);
  }, [collectorId, isOfflineSim]);

  const availableTpsOptions = useMemo(() => {
    const seen = new Map();
    batches.forEach((b) => {
      const key = String(b.tps3r_id);
      if (!seen.has(key)) {
        seen.set(key, { value: key, label: b.tps3r_name });
      }
    });
    return Array.from(seen.values());
  }, [batches]);

  const batchesForSelectedTps = useMemo(
    () => batches.filter((b) => String(b.tps3r_id) === String(selectedTpsId)),
    [batches, selectedTpsId]
  );

  const selectedBatchDetail = useMemo(
    () => batchesForSelectedTps.find((b) => b.batch_qr_code === selectedQr) || null,
    [batchesForSelectedTps, selectedQr]
  );

  function handleTpsChange(nextTpsId) {
    setSelectedTpsId(nextTpsId);
    const firstBatch = batches.find((b) => String(b.tps3r_id) === String(nextTpsId));
    setSelectedQr(firstBatch?.batch_qr_code || '');
  }

  async function handlePurchase(e) {
    e.preventDefault();
    if (isOfflineSim) {
      setFeedback({ ok: false, text: 'Aktifkan mode Online untuk transaksi serah terima Batch QR.' });
      return;
    }
    try {
      await createCollectorPurchase(
        {
          collector_id: Number(collectorId),
          batch_qr_code: selectedQr,
          private_price_per_kg: Number(privatePrice),
          notes
        },
        role
      );
      setPrivatePrice('');
      setNotes('');
      setSelectedQr('');
      setFeedback({
        ok: true,
        text: 'Pembelian privat tercatat & batch berhasil dibeli. Harga hanya terlihat oleh Anda.'
      });
      await loadAll(collectorId);
    } catch (err) {
      setFeedback({ ok: false, text: err.message });
    }
  }

  return (
    <div className="space-y-3">
      <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-xs text-amber-900 flex items-center gap-2 font-medium">
        <ShieldAlert size={16} className="shrink-0" />
        <span>Harga beli pribadi Anda terisolasi dan tidak terlihat oleh pesaing maupun Koperasi/DLH.</span>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Handshake size={18} className="text-teal-700" />
          Pembelian Sampah TPS3R (Harga Privat)
        </h2>

        <CustomSelect
          value={collectorId}
          onChange={setCollectorId}
          options={collectors.map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` }))}
          title="Pilih Akun Pengepul"
        />

        {batches.length === 0 ? (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
            Semua Batch sampah sudah terjual. Buat Batch baru di peran <b>Operator TPS3R</b> terlebih dahulu.
          </div>
        ) : (
          <form onSubmit={handlePurchase} className="space-y-3">
            <CustomSelect
              value={selectedTpsId}
              onChange={handleTpsChange}
              options={availableTpsOptions}
              title="Pilih Asal TPS3R"
            />

            <CustomSelect
              value={selectedQr}
              onChange={setSelectedQr}
              options={batchesForSelectedTps.map((b) => ({
                value: b.batch_qr_code,
                label: `${b.fraction_type} • ${b.net_weight_kg} kg (${b.batch_qr_code})`
              }))}
              placeholder="-- Pilih Batch Tersedia --"
              title="Pilih Jenis Sampah & Batch"
            />

            {selectedBatchDetail && (
              <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-200 space-y-1.5 text-xs">
                <p className="font-bold text-teal-900 flex items-center gap-1.5">
                  <PackageCheck size={15} className="text-teal-700" />
                  Detail Batch Siap Beli
                </p>
                <div className="grid grid-cols-2 gap-1 text-slate-700">
                  <span>Asal TPS3R:</span>
                  <span className="font-bold text-right text-slate-900">{selectedBatchDetail.tps3r_name}</span>
                  <span>Jenis Sampah:</span>
                  <span className="font-bold text-right text-slate-900">{selectedBatchDetail.fraction_type}</span>
                  <span>Berat Tersedia:</span>
                  <span className="font-bold text-right text-teal-800">{selectedBatchDetail.net_weight_kg} kg</span>
                  <span>Kode Batch:</span>
                  <span className="font-mono font-bold text-right text-slate-900">{selectedBatchDetail.batch_qr_code}</span>
                </div>
              </div>
            )}

            <input
              type="number"
              min="1"
              value={privatePrice}
              onChange={(e) => setPrivatePrice(e.target.value)}
              placeholder="Harga Beli Pribadi (Rp / kg)"
              className="btn-field w-full rounded-lg border border-slate-300 px-3 text-sm font-bold"
            />

            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan privat (opsional)"
              className="btn-field w-full rounded-lg border border-slate-300 px-3 text-xs"
            />

            {feedback && (
              <div
                className={`p-2.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                  feedback.ok ? 'bg-emerald-50 text-emerald-800 border border-emerald-300' : 'bg-rose-50 text-rose-800 border border-rose-300'
                }`}
              >
                {feedback.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                {feedback.text}
              </div>
            )}

            <button type="submit" className="btn-field w-full rounded-xl bg-teal-700 text-white font-bold text-sm cursor-pointer">
              Beli Batch Ini (Harga Privat)
            </button>
          </form>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
          <Lock size={16} className="text-teal-700" />
          Transaksi Privat Saya ({myTransactions.length})
        </h3>
        <div className="space-y-2">
          {myTransactions.map((tx) => (
            <div key={tx.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-mono font-bold text-slate-900">{tx.batch_qr_code}</p>
                <p className="text-slate-600">{tx.tps3r_name} • {tx.fraction_type} • {tx.net_weight_kg} kg</p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-bold text-teal-800">Rp {Number(tx.private_price_per_kg).toLocaleString('id-ID')}/kg</p>
                <p className="font-bold text-slate-900">Rp {Number(tx.total_value_private).toLocaleString('id-ID')}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
        <h3 className="text-sm font-bold text-slate-900">Indeks Harga Acuan Kabupaten</h3>
        <div className="space-y-1.5">
          {priceIndices.map((p) => (
            <div key={p.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
              <span className="font-bold">{p.fraction_type}</span>
              <span className="text-slate-700">
                Rp {Number(p.min_price_rp).toLocaleString('id-ID')} – Rp {Number(p.max_price_rp).toLocaleString('id-ID')}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

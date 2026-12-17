import { useEffect, useState } from 'react';
import { Lock, ShieldAlert, CheckCircle2, AlertTriangle, Handshake } from 'lucide-react';
import {
  createCollectorPurchase,
  fetchBatches,
  fetchBootstrap,
  fetchCollectorTransactions,
  fetchPriceIndices
} from '../services/api';

export default function CollectorView({ role, isOfflineSim }) {
  const [collectors, setCollectors] = useState([]);
  const [collectorId, setCollectorId] = useState('1');
  const [batches, setBatches] = useState([]);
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
    if (unlocked.length > 0 && !selectedQr) setSelectedQr(unlocked[0].batch_qr_code);
  }

  useEffect(() => {
    loadAll(collectorId);
  }, [collectorId, isOfflineSim]);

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
        text: 'Pembelian privat tercatat & Batch QR dikunci. Harga hanya terlihat oleh Anda.'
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
          Serah Terima Batch QR & Harga Privat
        </h2>

        <select
          value={collectorId}
          onChange={(e) => setCollectorId(e.target.value)}
          className="btn-field w-full rounded-lg border border-slate-300 px-3 text-xs bg-white font-bold"
        >
          {collectors.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.name}
            </option>
          ))}
        </select>

        <form onSubmit={handlePurchase} className="space-y-3">
          <select
            value={selectedQr}
            onChange={(e) => setSelectedQr(e.target.value)}
            className="btn-field w-full rounded-lg border border-slate-300 px-3 text-xs bg-white"
          >
            {batches.length === 0 ? (
              <option value="">-- Semua Batch QR sudah terjual / terkunci --</option>
            ) : (
              <>
                <option value="">-- Pilih Batch QR Tersedia --</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.batch_qr_code}>
                    {b.batch_qr_code} • {b.fraction_type} ({b.net_weight_kg} kg)
                  </option>
                ))}
              </>
            )}
          </select>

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
            Terima Batch & Kunci QR (Privat)
          </button>
        </form>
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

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
    setBatches(batchList);
    setMyTransactions(txList);
    setPriceIndices(prices);
    const unlocked = batchList.find((b) => b.status !== 'RECEIVED_LOCKED');
    if (unlocked && !selectedQr) setSelectedQr(unlocked.batch_qr_code);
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
        text: 'Pembelian privat tercatat & Batch QR dikunci (RECEIVED_LOCKED). Harga hanya terlihat oleh Anda.'
      });
      await loadAll(collectorId);
    } catch (err) {
      setFeedback({ ok: false, text: err.message });
    }
  }

  return (
    <div className="space-y-4">
      <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-xs text-amber-900 flex items-center gap-2 font-medium">
        <ShieldAlert size={18} />
        Privasi Terjaga: Harga beli dan nilai transaksi di bawah hanya dapat dilihat oleh akun pengepul pemiliknya, tersembunyi dari pesaing, Koperasi, maupun Dinas LH.
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Handshake size={20} className="text-teal-700" />
            Serah Terima Batch QR & Harga Privat (US-06)
          </h2>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Akun Pengepul Aktif</label>
            <select
              value={collectorId}
              onChange={(e) => setCollectorId(e.target.value)}
              className="btn-field w-full rounded-lg border border-slate-300 px-3 text-sm bg-white font-semibold"
            >
              {collectors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name} ({c.area})
                </option>
              ))}
            </select>
          </div>

          <form onSubmit={handlePurchase} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Pilih Batch QR Tersedia</label>
              <select
                value={selectedQr}
                onChange={(e) => setSelectedQr(e.target.value)}
                className="btn-field w-full rounded-lg border border-slate-300 px-3 text-sm bg-white"
              >
                <option value="">-- Pilih Batch QR --</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.batch_qr_code}>
                    {b.batch_qr_code} • {b.fraction_type} ({b.net_weight_kg} kg) [{b.status}]
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Harga Beli Pribadi (Rp / kg)</label>
              <input
                type="number"
                min="1"
                value={privatePrice}
                onChange={(e) => setPrivatePrice(e.target.value)}
                placeholder="Contoh: 3100"
                className="btn-field w-full rounded-lg border border-slate-300 px-3 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan Privat (Opsional)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Catatan kesepakatan lapak..."
                className="btn-field w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>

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

            <button
              type="submit"
              className="btn-field w-full rounded-xl bg-teal-700 text-white font-bold text-sm cursor-pointer"
            >
              Terima Batch & Kunci QR (Privat)
            </button>
          </form>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Indeks Harga Referensi Kabupaten (Aggregated)</h3>
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="p-2">Fraksi</th>
                <th className="p-2">Min (Rp)</th>
                <th className="p-2">Median (Rp)</th>
                <th className="p-2">Maks (Rp)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {priceIndices.map((p) => (
                <tr key={p.id}>
                  <td className="p-2 font-bold">{p.fraction_type}</td>
                  <td className="p-2">Rp {Number(p.min_price_rp).toLocaleString('id-ID')}</td>
                  <td className="p-2 font-semibold text-teal-800">Rp {Number(p.median_price_rp).toLocaleString('id-ID')}</td>
                  <td className="p-2">Rp {Number(p.max_price_rp).toLocaleString('id-ID')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
          <Lock size={16} className="text-teal-700" />
          Transaksi Privat Saya ({myTransactions.length})
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="p-2">Kode QR</th>
                <th className="p-2">TPS3R</th>
                <th className="p-2">Fraksi</th>
                <th className="p-2">Berat Bersih</th>
                <th className="p-2">Harga Beli Privat</th>
                <th className="p-2">Total Nilai Privat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {myTransactions.map((tx) => (
                <tr key={tx.id}>
                  <td className="p-2 font-mono font-bold">{tx.batch_qr_code}</td>
                  <td className="p-2">{tx.tps3r_name}</td>
                  <td className="p-2">{tx.fraction_type}</td>
                  <td className="p-2">{tx.net_weight_kg} kg</td>
                  <td className="p-2 font-bold text-teal-800">Rp {Number(tx.private_price_per_kg).toLocaleString('id-ID')}/kg</td>
                  <td className="p-2 font-bold">Rp {Number(tx.total_value_private).toLocaleString('id-ID')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

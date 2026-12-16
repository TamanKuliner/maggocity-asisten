import React, { useState } from 'react';
import { Award, CreditCard, Gift, Trophy, CheckCircle2 } from 'lucide-react';
import {
  BANK_SAMPAH_PARTNERS,
  DigitalTransaction,
  LeaderboardEntry,
  MaggotBatch,
  PaymentMethod,
  RewardRedemption,
} from '../types/maggocity';
import { CircularMarketplaceSection } from './CircularMarketplaceSection';

const PAYMENT_METHODS: PaymentMethod[] = ['QRIS', 'GoPay', 'OVO', 'Dana', 'Virtual Account'];

const CATALOG_PRODUCTS = [
  { id: 'pkg_tk', label: 'Paket Langganan Jemput Harian TamanKuliner (1 Bulan)', priceIdr: 185000 },
  { id: 'pkg_rt', label: 'Paket Berlangganan Jemput Rumah Tangga (1 Bulan)', priceIdr: 35000 },
  { id: 'prod_kasgot', label: 'Pupuk Organik Kasgot Premium 10 kg', priceIdr: 45000 },
  { id: 'prod_maggot', label: 'Pakan Maggot Kering Protein Tinggi 5 kg', priceIdr: 95000 },
];

export function RewardsBankSampah({
  batches,
  userPoints,
  streakDays,
  leaderboard,
  redemptions,
  transactions,
  onRedeemReward,
  onPayDigital,
}: {
  batches: MaggotBatch[];
  userPoints: number;
  streakDays: number;
  leaderboard: LeaderboardEntry[];
  redemptions: RewardRedemption[];
  transactions: DigitalTransaction[];
  onRedeemReward: (partnerName: string, rewardItem: string, pointsCost: number) => Promise<void>;
  onPayDigital: (itemLabel: string, method: PaymentMethod, amountIdr: number) => Promise<void>;
}) {
  const [selectedProductId, setSelectedProductId] = useState(CATALOG_PRODUCTS[0].id);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('QRIS');
  const [paying, setPaying] = useState(false);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const selectedProduct =
    CATALOG_PRODUCTS.find((p) => p.id === selectedProductId) ?? CATALOG_PRODUCTS[0];

  const earnedBadges = [
    {
      name: 'Pemilah Konsisten',
      criteria: 'Streak >= 7 hari',
      unlocked: streakDays >= 7,
    },
    {
      name: 'Pahlawan TamanKuliner',
      criteria: 'Setoran >= 100 kg atau 1.500 poin',
      unlocked: userPoints >= 1500,
    },
    {
      name: 'Mitra Bank Sampah',
      criteria: 'Minimal 1 penukaran poin lokal',
      unlocked: redemptions.length > 0,
    },
    {
      name: 'Penjaga Zero Waste',
      criteria: 'Streak >= 30 hari',
      unlocked: streakDays >= 30,
    },
  ];

  async function handleRedeem(partnerName: string, rewardTitle: string, cost: number, key: string) {
    if (userPoints < cost) {
      setFeedback(`Poin belum mencukupi untuk menukar ${rewardTitle}. Butuh ${cost - userPoints} poin lagi.`);
      return;
    }
    setRedeemingId(key);
    setFeedback(null);
    try {
      await onRedeemReward(partnerName, rewardTitle, cost);
      setFeedback(`Voucher ${rewardTitle} di ${partnerName} berhasil diterbitkan.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal menukar poin.');
    } finally {
      setRedeemingId(null);
    }
  }

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    setPaying(true);
    setFeedback(null);
    try {
      await onPayDigital(selectedProduct.label, paymentMethod, selectedProduct.priceIdr);
      setFeedback(
        `Pembayaran Rp${selectedProduct.priceIdr.toLocaleString('id-ID')} via ${paymentMethod} berhasil terverifikasi.`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Gagal memproses pembayaran digital.');
    } finally {
      setPaying(false);
    }
  }

  return (
    <div className="space-y-8">
      {feedback && (
        <div className="bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-200">
          {feedback}
        </div>
      )}

      {/* Integrated Smart Circular Economy Maggot Marketplace */}
      <CircularMarketplaceSection
        batches={batches}
        userPoints={userPoints}
        transactions={transactions}
        onPayDigital={onPayDigital}
        onRedeemDiscount={onRedeemReward}
      />

      {/* Bank Sampah Partner Exchange + Visual */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col">
          <div className="relative h-52 overflow-hidden">
            <img
              src="/src/assets/images/waste_bank_reward_partner_1796708900274.jpg"
              alt="Produk pupuk organik kasgot BSF dan konter mitra Bank Sampah lokal"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent flex flex-col justify-end p-4 text-white">
              <p className="text-xs text-emerald-300">Saldo MaggoPoints Anda</p>
              <p className="text-2xl font-bold font-mono tabular-nums">
                {userPoints.toLocaleString('id-ID')} pts
              </p>
            </div>
          </div>

          <div className="p-5 space-y-3 flex-1">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-600" />
              Lencana Penghargaan Aktif
            </h3>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {earnedBadges.map((b) => (
                <div key={b.name} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">{b.name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{b.criteria}</p>
                  </div>
                  <span
                    className={`font-semibold ${
                      b.unlocked
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-400 dark:text-slate-600'
                    }`}
                  >
                    {b.unlocked ? 'Diraih' : 'Terkunci'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Penukaran Poin dengan Mitra Bank Sampah Lokal
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Konsisten memilah sampah rumah tangga &amp; TamanKuliner untuk menukar kasgot, pakan, sembako, atau saldo e-wallet
            </p>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {BANK_SAMPAH_PARTNERS.map((partner) => (
              <div key={partner.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {partner.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{partner.area}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {partner.rewards.map((rw) => {
                    const affordable = userPoints >= rw.points;
                    return (
                      <div
                        key={rw.id}
                        className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-stone-50/70 dark:bg-slate-950/40 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {rw.title}
                          </p>
                          <p className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                            {rw.points.toLocaleString('id-ID')} pts · {rw.stock}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!affordable || redeemingId === rw.id}
                          onClick={() => void handleRedeem(partner.name, rw.title, rw.points, rw.id)}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 min-h-[36px]"
                        >
                          <Gift className="w-3.5 h-3.5" />
                          {redeemingId === rw.id ? 'Proses...' : 'Tukar'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {redemptions.length > 0 && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Riwayat Voucher Penukaran Anda
              </p>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {redemptions.slice(0, 4).map((r) => (
                  <div key={r.id} className="py-2 flex items-center justify-between gap-2">
                    <span className="text-slate-800 dark:text-slate-200 truncate">
                      {r.rewardItem} · {r.partnerName}
                    </span>
                    <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 shrink-0">
                      {r.voucherCode} · {r.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Leaderboard + Digital Payments */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Gamification Leaderboard */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-600" />
                Papan Peringkat Partisipasi Berkelanjutan
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Peringkat warga Rumah Tangga dan mitra TamanKuliner paling konsisten
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-2 font-medium">#</th>
                  <th className="py-2.5 px-2 font-medium">Partisipan</th>
                  <th className="py-2.5 px-2 font-medium text-right">Streak</th>
                  <th className="py-2.5 px-2 font-medium text-right">Limbah</th>
                  <th className="py-2.5 px-2 font-medium text-right">Poin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {leaderboard.map((entry, idx) => (
                  <tr key={entry.uid}>
                    <td className="py-3 px-2 font-mono font-bold text-slate-500 dark:text-slate-400">
                      0{idx + 1}
                    </td>
                    <td className="py-3 px-2">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {entry.displayName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {entry.segment === 'tamankuliner' ? 'TamanKuliner' : 'Rumah Tangga'} ·{' '}
                        {entry.badges.slice(0, 2).join(', ')}
                      </p>
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                      {entry.streakDays}h
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {entry.totalWasteKg} kg
                    </td>
                    <td className="py-3 px-2 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                      {entry.points.toLocaleString('id-ID')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Digital Payments Integration */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
          <div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              Pembayaran Digital Sirkular
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Transaksi praktis &amp; aman untuk langganan angkut TamanKuliner, pakan BSF, dan kasgot
            </p>
          </div>

          <form onSubmit={handleCheckout} className="space-y-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Pilih Layanan atau Produk Sirkular
              </span>
              <select
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {CATALOG_PRODUCTS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} — Rp{p.priceIdr.toLocaleString('id-ID')}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300 block">
                Metode Pembayaran Digital
              </span>
              <div className="flex flex-wrap gap-2">
                {PAYMENT_METHODS.map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`px-3 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                      paymentMethod === method
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Total Tagihan</p>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  Rp{selectedProduct.priceIdr.toLocaleString('id-ID')}
                </p>
              </div>
              <button
                type="submit"
                disabled={paying}
                className="px-5 py-2.5 text-xs font-semibold rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-60 transition-opacity whitespace-nowrap shrink-0 min-h-[44px]"
              >
                {paying ? 'Memverifikasi...' : `Bayar via ${paymentMethod}`}
              </button>
            </div>
          </form>

          {transactions.length > 0 && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Transaksi Terverifikasi Terbaru
              </p>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {transactions.slice(0, 3).map((tx) => (
                  <div key={tx.id} className="py-2 flex items-center justify-between gap-2">
                    <span className="text-slate-800 dark:text-slate-200 truncate">
                      {tx.itemLabel} ({tx.paymentMethod})
                    </span>
                    <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 shrink-0 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Rp{tx.amountIdr.toLocaleString('id-ID')} · {tx.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

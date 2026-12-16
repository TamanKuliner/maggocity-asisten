import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Leaf,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  DigitalTransaction,
  MaggotBatch,
  PaymentMethod,
} from '../types/maggocity';

type MarketCategory =
  | 'Semua'
  | 'Pakan Ternak & Ikan'
  | 'Pertanian & Kasgot'
  | 'Bibit & Budidaya'
  | 'Layanan Sirkular';

interface MarketplaceProduct {
  id: string;
  title: string;
  category: Exclude<MarketCategory, 'Semua'>;
  unitLabel: string;
  priceIdr: number;
  nutritionSpec: string;
  wasteDivertedKg: number;
  co2SavedKg: number;
  linkedStage: MaggotBatch['stage'] | 'Semua';
  badgeText: string;
  description: string;
}

const MARKET_CATEGORIES: MarketCategory[] = [
  'Semua',
  'Pakan Ternak & Ikan',
  'Pertanian & Kasgot',
  'Bibit & Budidaya',
  'Layanan Sirkular',
];

const PAYMENT_METHODS: PaymentMethod[] = ['QRIS', 'GoPay', 'OVO', 'Dana', 'Virtual Account'];

const MARKETPLACE_PRODUCTS: MarketplaceProduct[] = [
  {
    id: 'mkt_fresh_maggot',
    title: 'Fresh Maggot BSF Grade-A',
    category: 'Pakan Ternak & Ikan',
    unitLabel: '5 kg / boks sejuk',
    priceIdr: 55000,
    nutritionSpec: 'Protein 42% · Lemak 28%',
    wasteDivertedKg: 26.3,
    co2SavedKg: 50.0,
    linkedStage: 'Larva Dewasa',
    badgeText: 'Panen Aktif Hub',
    description:
      'Larva BSF segar usia 14 hari berdaya cerna tinggi untuk pakan lele, nila, gurame, dan unggas.',
  },
  {
    id: 'mkt_dried_maggot',
    title: 'Maggot Kering Oven Microwave',
    category: 'Pakan Ternak & Ikan',
    unitLabel: '5 kg / kemasan vakum',
    priceIdr: 95000,
    nutritionSpec: 'Protein 46% · Kadar Air <6%',
    wasteDivertedKg: 58.0,
    co2SavedKg: 110.2,
    linkedStage: 'Prepupa',
    badgeText: 'Tahan 12 Bulan',
    description:
      'Pakan kering higienis bebas patogen untuk ikan koi, burung kicau, dan formulasi pakan ternak.',
  },
  {
    id: 'mkt_kasgot_frass',
    title: 'Pupuk Organik Kasgot Murni BSF',
    category: 'Pertanian & Kasgot',
    unitLabel: '10 kg / karung',
    priceIdr: 45000,
    nutritionSpec: 'NPK Organik + Mikroba Tanah',
    wasteDivertedKg: 32.3,
    co2SavedKg: 61.3,
    linkedStage: 'Semua',
    badgeText: 'Favorit Urban Farm',
    description:
      'Residu biokonversi matang kaya unsur hara dan kitin alami untuk menyuburkan tanaman hortikultura.',
  },
  {
    id: 'mkt_egg_seed',
    title: 'Bibit Telur BSF Super IoT-Verified',
    category: 'Bibit & Budidaya',
    unitLabel: '25 gram / paket',
    priceIdr: 65000,
    nutritionSpec: 'Daya Tetas >92% · Inkubasi 5-DOL',
    wasteDivertedKg: 15.0,
    co2SavedKg: 28.5,
    linkedStage: 'Telur',
    badgeText: 'Kualitas Induk Unggul',
    description:
      'Telur BSF terkalibrasi suhu & kelembaban kandang kawin beserta panduan penetasan substrat dedak.',
  },
  {
    id: 'mkt_larva_meal',
    title: 'Tepung Protein Konsentrat BSF',
    category: 'Pakan Ternak & Ikan',
    unitLabel: '3 kg / pouch B2B',
    priceIdr: 115000,
    nutritionSpec: 'Protein 54% · Rendah Kitin',
    wasteDivertedKg: 44.0,
    co2SavedKg: 83.6,
    linkedStage: 'Larva Dewasa',
    badgeText: 'Nutrisi Starter',
    description:
      'Tepung larva giling halus bebas lemak berlebih untuk pakan benih ikan dan starter unggas komersial.',
  },
  {
    id: 'mkt_sub_tamankuliner',
    title: 'Langganan Jemput EV Sirkular (1 Bulan)',
    category: 'Layanan Sirkular',
    unitLabel: '30 hari jemput terjadwal',
    priceIdr: 185000,
    nutritionSpec: 'Armada EV + Laporan SDGs PDF',
    wasteDivertedKg: 240.0,
    co2SavedKg: 456.0,
    linkedStage: 'Semua',
    badgeText: 'Mitra TamanKuliner',
    description:
      'Layanan angkut sisa dapur harian menuju Hub BSF dengan pelacakan GPS real-time dan poin ganda.',
  },
];

export function CircularMarketplaceSection({
  batches,
  userPoints,
  transactions,
  onPayDigital,
  onRedeemDiscount,
}: {
  batches: MaggotBatch[];
  userPoints: number;
  transactions: DigitalTransaction[];
  onPayDigital: (itemLabel: string, method: PaymentMethod, amountIdr: number) => Promise<void>;
  onRedeemDiscount: (partnerName: string, rewardItem: string, pointsCost: number) => Promise<void>;
}) {
  const [category, setCategory] = useState<MarketCategory>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'smart' | 'price_asc' | 'impact_desc'>('smart');
  const [cart, setCart] = useState<Record<string, number>>({
    mkt_fresh_maggot: 1,
  });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('QRIS');
  const [usePointsDiscount, setUsePointsDiscount] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [orderFeedback, setOrderFeedback] = useState<string | null>(null);

  const supplyMetrics = useMemo(() => {
    const readyBiomassKg = batches
      .filter((b) => b.stage === 'Larva Dewasa' || b.stage === 'Prepupa')
      .reduce((sum, b) => sum + b.biomassKg, 0);
    const eggStockGrams = batches.reduce((sum, b) => sum + b.eggGrams, 0);
    const kasgotStockKg = batches.reduce((sum, b) => sum + b.feedInputKg * 0.31, 0);
    const totalMarketRevenueIdr = transactions.reduce((sum, tx) => sum + tx.amountIdr, 0);

    const topHarvestBatch =
      [...batches]
        .filter((b) => b.stage === 'Larva Dewasa' || b.stage === 'Prepupa')
        .sort((a, b) => b.biomassKg - a.biomassKg)[0] ?? batches[0];

    return {
      readyBiomassKg,
      eggStockGrams,
      kasgotStockKg,
      totalMarketRevenueIdr,
      topHarvestBatch,
    };
  }, [batches, transactions]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = MARKETPLACE_PRODUCTS.filter((prod) => {
      const matchCat = category === 'Semua' || prod.category === category;
      const matchQuery =
        !q ||
        prod.title.toLowerCase().includes(q) ||
        prod.description.toLowerCase().includes(q) ||
        prod.nutritionSpec.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => a.priceIdr - b.priceIdr);
    }
    if (sortBy === 'impact_desc') {
      return [...list].sort((a, b) => b.co2SavedKg - a.co2SavedKg);
    }
    return list;
  }, [category, searchQuery, sortBy]);

  const cartItems = useMemo(() => {
    return Object.entries(cart)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => {
        const product = MARKETPLACE_PRODUCTS.find((p) => p.id === id);
        return product ? { product, qty } : null;
      })
      .filter((entry): entry is { product: MarketplaceProduct; qty: number } => entry !== null);
  }, [cart]);

  const cartSubtotalIdr = cartItems.reduce(
    (sum, item) => sum + item.product.priceIdr * item.qty,
    0
  );
  const cartWasteDivertedKg = cartItems.reduce(
    (sum, item) => sum + item.product.wasteDivertedKg * item.qty,
    0
  );
  const cartCo2SavedKg = cartItems.reduce(
    (sum, item) => sum + item.product.co2SavedKg * item.qty,
    0
  );
  const canApplyPointsDiscount = userPoints >= 500 && cartSubtotalIdr >= 25000;
  const appliedDiscountIdr = usePointsDiscount && canApplyPointsDiscount ? 10000 : 0;
  const finalPayableIdr = Math.max(1000, cartSubtotalIdr - appliedDiscountIdr);

  function updateCartQty(productId: string, delta: number) {
    setCart((prev) => {
      const nextQty = Math.max(0, Math.min(50, (prev[productId] ?? 0) + delta));
      if (nextQty === 0) {
        const { [productId]: _removed, ...rest } = prev;
        return rest;
      }
      return { ...prev, [productId]: nextQty };
    });
  }

  function getStockForProduct(prod: MarketplaceProduct): string {
    if (prod.linkedStage === 'Semua') {
      return prod.category === 'Pertanian & Kasgot'
        ? `${Math.max(12, Math.floor(supplyMetrics.kasgotStockKg / 10))} karung siap kirim`
        : 'Kuota terbuka';
    }
    if (prod.linkedStage === 'Telur') {
      return `${Math.max(8, Math.floor(supplyMetrics.eggStockGrams / 25))} paket (${supplyMetrics.eggStockGrams.toLocaleString('id-ID')} g)`;
    }
    const stageBiomass = batches
      .filter((b) => b.stage === prod.linkedStage)
      .reduce((sum, b) => sum + b.biomassKg, 0);
    return `${Math.max(4, Math.floor(stageBiomass / 5))} unit (${stageBiomass.toFixed(1)} kg batch)`;
  }

  async function handleCartCheckout() {
    if (cartItems.length === 0) return;
    setCheckingOut(true);
    setOrderFeedback(null);
    try {
      if (appliedDiscountIdr > 0) {
        await onRedeemDiscount(
          'Pasar Terpadu MaggoCity',
          'Potongan Belanja Pasar Sirkular Rp10.000',
          500
        );
      }

      const rawSummary = cartItems
        .map((item) => `${item.qty}x ${item.product.title}`)
        .join(', ');
      const itemLabel = `Pasar Sirkular: ${rawSummary}`.slice(0, 120);

      await onPayDigital(itemLabel, paymentMethod, finalPayableIdr);

      setOrderFeedback(
        `Pesanan Pasar Terpadu (${cartItems.length} item) senilai Rp${finalPayableIdr.toLocaleString('id-ID')} lunas via ${paymentMethod} · ${cartWasteDivertedKg.toFixed(1)} kg limbah terserap.`
      );
      setCart({});
      setUsePointsDiscount(false);
    } catch (err) {
      setOrderFeedback(
        err instanceof Error ? err.message : 'Gagal memproses pesanan Pasar Terpadu.'
      );
    } finally {
      setCheckingOut(false);
    }
  }

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
      {/* Marketplace Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Ekonomi Sirkular Cerdas · Terhubung Stok Hub Biokonversi BSF
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
            Pasar Terpadu Maggot Sirkular
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl">
            Perdagangan langsung hasil biokonversi maggot BSF berprotein tinggi, bibit telur
            terkalibrasi IoT, dan pupuk organik kasgot dengan pelacakan dampak SDGs per transaksi.
          </p>
        </div>

        {supplyMetrics.topHarvestBatch && (
          <div className="px-4 py-2.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 text-xs space-y-0.5">
            <p className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
              <Leaf className="w-3.5 h-3.5" />
              Rekomendasi Pasokan Cerdas
            </p>
            <p className="text-slate-700 dark:text-slate-300 font-mono tabular-nums">
              Batch {supplyMetrics.topHarvestBatch.batchCode} ({supplyMetrics.topHarvestBatch.stage}) ·{' '}
              {supplyMetrics.topHarvestBatch.biomassKg.toFixed(1)} kg siap panen
            </p>
          </div>
        )}
      </div>

      {/* Live Circular Supply Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Stok Maggot Siap Panen</p>
          <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
            {supplyMetrics.readyBiomassKg.toFixed(1)} kg
          </p>
          <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
            Larva Dewasa &amp; Prepupa
          </p>
        </div>
        <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Stok Bibit Telur BSF</p>
          <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
            {supplyMetrics.eggStockGrams.toLocaleString('id-ID')} g
          </p>
          <p className="text-[11px] text-sky-700 dark:text-sky-400">Terpantau IoT Insektarium</p>
        </div>
        <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Kapasitas Kasgot Organik</p>
          <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
            {supplyMetrics.kasgotStockKg.toFixed(1)} kg
          </p>
          <p className="text-[11px] text-amber-700 dark:text-amber-400">Frass Pupuk Urban Farm</p>
        </div>
        <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Perputaran Ekonomi Pasar</p>
          <p className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
            Rp{supplyMetrics.totalMarketRevenueIdr.toLocaleString('id-ID')}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {transactions.length} transaksi terverifikasi
          </p>
        </div>
      </div>

      {orderFeedback && (
        <div className="bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{orderFeedback}</span>
        </div>
      )}

      {/* Search & Smart Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-1.5">
          {MARKET_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                category === cat
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari produk atau nutrisi..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>

          <select
            aria-label="Urutkan produk pasar maggot"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'smart' | 'price_asc' | 'impact_desc')
            }
            className="px-3 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200"
          >
            <option value="smart">Urutan Cerdas Hub</option>
            <option value="price_asc">Harga Terendah</option>
            <option value="impact_desc">Dampak CO₂e Tertinggi</option>
          </select>
        </div>
      </div>

      {/* Main Catalog + Smart Cart Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Product Grid */}
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {filteredProducts.map((product) => {
            const inCartQty = cart[product.id] ?? 0;
            return (
              <article
                key={product.id}
                className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-stone-50/60 dark:bg-slate-950/40 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-medium text-emerald-700 dark:text-emerald-400">
                      {product.category}
                    </span>
                    <span className="font-mono text-slate-500 dark:text-slate-400">
                      {product.badgeText}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {product.title}
                    </h3>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                      {product.unitLabel} · {product.nutritionSpec}
                    </p>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {product.description}
                  </p>

                  <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Package className="w-3 h-3 text-emerald-600" />
                      Stok: {getStockForProduct(product)}
                    </span>
                    <span className="text-emerald-700 dark:text-emerald-400">
                      -{product.co2SavedKg} kg CO₂e
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      Rp{product.priceIdr.toLocaleString('id-ID')}
                    </p>
                  </div>

                  {inCartQty === 0 ? (
                    <button
                      type="button"
                      onClick={() => updateCartQty(product.id, 1)}
                      className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 min-h-[38px]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Kurangi ${product.title}`}
                        onClick={() => updateCartQty(product.id, -1)}
                        className="w-8 h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-7 text-center text-xs font-mono font-bold text-slate-900 dark:text-slate-100">
                        {inCartQty}
                      </span>
                      <button
                        type="button"
                        aria-label={`Tambah ${product.title}`}
                        onClick={() => updateCartQty(product.id, 1)}
                        className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center hover:bg-emerald-800"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {/* Smart Cart & Circular Checkout */}
        <aside className="lg:col-span-4 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 bg-stone-50/70 dark:bg-slate-950/50">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              Keranjang Pasar Sirkular
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {cartItems.reduce((s, i) => s + i.qty, 0)} unit
            </span>
          </div>

          {cartItems.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              Pilih produk maggot, bibit telur, atau kasgot di sebelah kiri untuk membuat pesanan
              ekonomi sirkular.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {cartItems.map(({ product, qty }) => (
                <div key={product.id} className="py-2.5 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {product.title}
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {qty} × Rp{product.priceIdr.toLocaleString('id-ID')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      Rp{(product.priceIdr * qty).toLocaleString('id-ID')}
                    </span>
                    <button
                      type="button"
                      aria-label={`Hapus ${product.title}`}
                      onClick={() => updateCartQty(product.id, -qty)}
                      className="text-slate-400 hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Circular Environmental Impact Preview */}
          {cartItems.length > 0 && (
            <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-xs space-y-1">
              <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                Jejak Ekonomi Sirkular Pesanan Ini
              </p>
              <p className="text-slate-700 dark:text-slate-300 font-mono tabular-nums">
                Menyerap {cartWasteDivertedKg.toFixed(1)} kg sampah · Mencegah{' '}
                {cartCo2SavedKg.toFixed(1)} kg CO₂e
              </p>
            </div>
          )}

          {/* MaggoPoints Hybrid Discount Toggle */}
          <label
            className={`flex items-start justify-between gap-3 p-3 rounded-xl border text-xs ${
              canApplyPointsDiscount
                ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer'
                : 'border-slate-200 dark:border-slate-800 opacity-50 cursor-not-allowed'
            }`}
          >
            <div>
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                Potongan MaggoPoints (-Rp10.000)
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Tukar 500 pts (saldo Anda: {userPoints.toLocaleString('id-ID')} pts)
              </p>
            </div>
            <input
              type="checkbox"
              disabled={!canApplyPointsDiscount}
              checked={usePointsDiscount && canApplyPointsDiscount}
              onChange={(e) => setUsePointsDiscount(e.target.checked)}
              className="w-4 h-4 mt-0.5 accent-emerald-700"
            />
          </label>

          {/* Payment Method */}
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 block">
              Metode Pembayaran Terintegrasi
            </span>
            <div className="flex flex-wrap gap-1.5">
              {PAYMENT_METHODS.map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    paymentMethod === method
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-slate-500 dark:text-slate-400">Total Tagihan</span>
              <div className="text-right">
                {appliedDiscountIdr > 0 && (
                  <p className="text-[11px] font-mono line-through text-slate-400">
                    Rp{cartSubtotalIdr.toLocaleString('id-ID')}
                  </p>
                )}
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  Rp{(cartItems.length > 0 ? finalPayableIdr : 0).toLocaleString('id-ID')}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={cartItems.length === 0 || checkingOut}
              onClick={() => void handleCartCheckout()}
              className="w-full py-2.5 px-4 text-xs font-semibold rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-40 transition-opacity min-h-[42px]"
            >
              {checkingOut
                ? 'Memproses Pesanan...'
                : `Bayar Pesanan via ${paymentMethod}`}
            </button>
          </div>
        </aside>
      </div>
    </section>
  );
}

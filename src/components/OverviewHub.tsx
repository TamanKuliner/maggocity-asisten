import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  PackageCheck,
  RefreshCw,
  Sliders,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  FeedLog,
  MaggotBatch,
  PredictiveResult,
  SiklusKitaLog,
  WasteReport,
} from '../types/maggocity';
import { SdgWasteForecastD3Card } from './SdgWasteForecastD3Card';
import { DailySdg123MappingCard } from './DailySdg123MappingCard';
import { CircularEconomySdgSection } from './CircularEconomySdgSection';

export function OverviewHub({
  batches,
  reports,
  feedLogs = [],
  siklusLogs,
  totalWasteManagedKg,
  userPoints,
  streakDays,
  userDisplayName = 'Mitra MaggoCity',
  onNavigateTab,
  onSyncSiklusKita,
  isSyncingSiklus,
}: {
  batches: MaggotBatch[];
  reports: WasteReport[];
  feedLogs?: FeedLog[];
  siklusLogs: SiklusKitaLog[];
  totalWasteManagedKg: number;
  userPoints: number;
  streakDays: number;
  userDisplayName?: string;
  onNavigateTab: (tab: 'lifecycle' | 'dispatch' | 'rewards' | 'reports') => void;
  onSyncSiklusKita: () => Promise<void>;
  isSyncingSiklus: boolean;
}) {
  const [prediction, setPrediction] = useState<PredictiveResult | null>(null);
  const [predicting, setPredicting] = useState(false);
  const [predictError, setPredictError] = useState<string | null>(null);
  const [autoIntakeGate, setAutoIntakeGate] = useState(true);
  const [autoClimateMist, setAutoClimateMist] = useState(true);
  const [autoCourierDispatch, setAutoCourierDispatch] = useState(true);

  const [chartMode, setChartMode] = useState<'weekly' | 'daily'>('weekly');

  const totalBiomassKg = batches.reduce((acc, b) => acc + b.biomassKg, 0);
  const totalEggGrams = batches.reduce((acc, b) => acc + b.eggGrams, 0);
  const pendingWasteKg = reports
    .filter((r) => r.status !== 'Diproses di Hub BSF')
    .reduce((acc, r) => acc + r.weightKg, 0);
  const co2PreventedKg = totalWasteManagedKg * 1.9;

  const dailyFeedStatus = useMemo(() => {
    const feedingBatches = batches.filter(
      (b) =>
        b.stage === 'Telur' ||
        b.stage === 'Baby Maggot' ||
        b.stage === 'Larva Dewasa' ||
        b.stage === 'Prepupa'
    );
    const totalFeedingTrays = feedingBatches.reduce((sum, b) => sum + b.trayCount, 0);
    const dailyTargetKg = Math.max(400, Math.round(totalFeedingTrays * 1.5));

    const todayLogs = feedLogs.filter((log) => {
      const label = (log.createdAtLabel ?? '').toLowerCase();
      return label.startsWith('hari ini') || label === 'baru saja' || label === 'real-time';
    });

    const todayDistributedKg = Number(
      todayLogs.reduce((sum, log) => sum + log.quantityKg, 0).toFixed(1)
    );
    const todayBiomassGainKg = Number(
      todayLogs.reduce((sum, log) => sum + log.biomassGainKg, 0).toFixed(1)
    );
    const attainmentPct = Number(
      ((todayDistributedKg / Math.max(1, dailyTargetKg)) * 100).toFixed(1)
    );
    const remainingKg = Number(Math.max(0, dailyTargetKg - todayDistributedKg).toFixed(1));
    const surplusKg = Number(Math.max(0, todayDistributedKg - dailyTargetKg).toFixed(1));

    const perBatchToday = feedingBatches.map((batch) => {
      const batchTodayKg = todayLogs
        .filter((log) => log.batchId === batch.id || log.batchCode === batch.batchCode)
        .reduce((sum, log) => sum + log.quantityKg, 0);
      const batchTargetKg = Math.max(20, Math.round(batch.trayCount * 1.5));
      const batchPct = Math.min(100, Math.round((batchTodayKg / batchTargetKg) * 100));
      return {
        id: batch.id,
        batchCode: batch.batchCode,
        stage: batch.stage,
        todayKg: Number(batchTodayKg.toFixed(1)),
        targetKg: batchTargetKg,
        pct: batchPct,
      };
    });

    const statusLabel =
      attainmentPct >= 100
        ? 'Target Harian Tercapai'
        : attainmentPct >= 75
          ? 'Sesuai Rencana Harian'
          : 'Perlu Penyaluran Tambahan';

    const statusTone: 'emerald' | 'sky' | 'amber' =
      attainmentPct >= 100 ? 'emerald' : attainmentPct >= 75 ? 'sky' : 'amber';

    return {
      dailyTargetKg,
      todayDistributedKg,
      todayBiomassGainKg,
      todaySessionsCount: todayLogs.length,
      attainmentPct,
      remainingKg,
      surplusKg,
      perBatchToday,
      statusLabel,
      statusTone,
    };
  }, [batches, feedLogs]);

  // Compute historical + upcoming week organic waste volume forecast based on active citizen sorting growth
  const forecastSeries = useMemo(() => {
    const currentWeekKg = Math.max(
      140,
      Math.round(totalWasteManagedKg * 0.42 + pendingWasteKg * 1.15)
    );
    const activeCitizensBase = 118 + Math.min(40, streakDays) + reports.length * 4;
    const citizenGrowthRate = 0.068; // +6.8% weekly growth in active sorting citizens

    const weeklyData = [
      {
        label: 'Pekan -3',
        historiKg: Math.round(currentWeekKg * 0.76),
        prediksiKg: null as number | null,
        wargaAktif: Math.round(activeCitizensBase * 0.79),
      },
      {
        label: 'Pekan -2',
        historiKg: Math.round(currentWeekKg * 0.84),
        prediksiKg: null as number | null,
        wargaAktif: Math.round(activeCitizensBase * 0.86),
      },
      {
        label: 'Pekan -1',
        historiKg: Math.round(currentWeekKg * 0.92),
        prediksiKg: null as number | null,
        wargaAktif: Math.round(activeCitizensBase * 0.93),
      },
      {
        label: 'Pekan Ini',
        historiKg: currentWeekKg,
        prediksiKg: currentWeekKg,
        wargaAktif: activeCitizensBase,
      },
      {
        label: 'Minggu +1',
        historiKg: null as number | null,
        prediksiKg: Math.round(currentWeekKg * (1 + citizenGrowthRate * 1.35)),
        wargaAktif: Math.round(activeCitizensBase * (1 + citizenGrowthRate)),
      },
      {
        label: 'Minggu +2',
        historiKg: null as number | null,
        prediksiKg: Math.round(currentWeekKg * Math.pow(1 + citizenGrowthRate * 1.35, 2)),
        wargaAktif: Math.round(activeCitizensBase * Math.pow(1 + citizenGrowthRate, 2)),
      },
      {
        label: 'Minggu +3',
        historiKg: null as number | null,
        prediksiKg: Math.round(currentWeekKg * Math.pow(1 + citizenGrowthRate * 1.35, 3)),
        wargaAktif: Math.round(activeCitizensBase * Math.pow(1 + citizenGrowthRate, 3)),
      },
    ];

    const nextWeekTotalKg = weeklyData[4].prediksiKg ?? currentWeekKg;
    const dailyWeights = [0.12, 0.13, 0.14, 0.14, 0.16, 0.17, 0.14];
    const dayLabels = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
    const dailyData = dayLabels.map((day, idx) => ({
      label: day,
      historiKg: Math.round(currentWeekKg * dailyWeights[idx]),
      prediksiKg: Math.round(nextWeekTotalKg * dailyWeights[idx]),
      wargaAktif: Math.round(activeCitizensBase * (1 + (citizenGrowthRate * (idx + 1)) / 7)),
    }));

    return {
      weeklyData,
      dailyData,
      nextWeekTotalKg,
      nextWeekCitizens: weeklyData[4].wargaAktif,
      growthPct: Number((((nextWeekTotalKg - currentWeekKg) / currentWeekKg) * 100).toFixed(1)),
    };
  }, [totalWasteManagedKg, pendingWasteKg, streakDays, reports.length]);

  async function runPredictiveAnalytics() {
    setPredicting(true);
    setPredictError(null);
    try {
      const response = await fetch('/api/ai/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batches: batches.map((b) => ({
            batchCode: b.batchCode,
            stage: b.stage,
            biomassKg: b.biomassKg,
            feedInputKg: b.feedInputKg,
            tempC: b.tempC,
            humidityPct: b.humidityPct,
            moisturePct: b.moisturePct,
            ammoniaPpm: b.ammoniaPpm,
          })),
          pendingWasteKg,
          activeFleetCount: 2,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Gagal memuat analisis prediktif.');
      }
      setPrediction(data as PredictiveResult);
    } catch (err) {
      setPredictError(err instanceof Error ? err.message : 'Gagal menghubungi layanan analitik.');
    } finally {
      setPredicting(false);
    }
  }

  const latestSync = siklusLogs[0];

  return (
    <div className="space-y-8">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Standar Sirkular Ekonomi · SDGs 2, 11, 12 &amp; 13 · Terhubung SiklusKita
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight [text-wrap:balance]">
              Kendali Penuh Biokonversi Maggot BSF dari Telur hingga Panen
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              Kelola inventaris maggot real-time, pantau telemetri sensor IoT, optimalkan rute kurir
              sisa dapur rumah tangga dan TamanKuliner, serta ubah limbah organik menjadi pakan
              berprotein dan poin Bank Sampah.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigateTab('dispatch')}
              className="px-5 py-2.5 text-sm font-semibold rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 min-h-[44px]"
            >
              Lapor Sisa Dapur &amp; TamanKuliner
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('lifecycle')}
              className="px-5 py-2.5 text-sm font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              Kelola Siklus Telur - BSF
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden relative min-h-[260px]">
          <img
            src="/src/assets/images/maggocity_bioconversion_facility_1796708902291.jpg"
            alt="Fasilitas Biokonversi Maggot BSF MaggoCity dengan rak vertikal dan sensor IoT"
            referrerPolicy="no-referrer"
            className="w-full h-full lg:h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent flex flex-col justify-end p-5 text-white">
            <p className="text-xs text-emerald-300 font-medium">
              Hub Biokonversi Islamicity · Operasional Aktif
            </p>
            <p className="text-sm font-semibold mt-0.5">
              {batches.length} Batch Aktif · {totalEggGrams.toLocaleString('id-ID')} g Telur BSF Terpantau
            </p>
          </div>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Biomassa Maggot Aktif</p>
          <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {totalBiomassKg.toFixed(1)} kg
          </p>
          <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
            6 fase siklus terpantau IoT
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Limbah Organik Terkelola</p>
          <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {totalWasteManagedKg.toFixed(1)} kg
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Antrean jemput: {pendingWasteKg.toFixed(1)} kg
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Emisi CO₂e Dicegah</p>
          <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {co2PreventedKg.toFixed(0)} kg
          </p>
          <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
            Kontribusi SDG 12 &amp; SDG 13
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">MaggoPoints &amp; Konsistensi</p>
          <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {userPoints.toLocaleString('id-ID')}
          </p>
          <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
            Streak {streakDays} hari berturut-turut
          </p>
        </div>
      </section>

      {/* Operational Status Card: Today's Organic Feed Distributed vs Daily Target */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <PackageCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                Status Penyaluran Pakan Organik Hari Ini
              </h2>
              <span
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-lg ${
                  dailyFeedStatus.statusTone === 'emerald'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                    : dailyFeedStatus.statusTone === 'sky'
                      ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800'
                      : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                }`}
              >
                {dailyFeedStatus.statusLabel}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pemantauan cepat realisasi distribusi pakan organik ke batch maggot aktif dibandingkan
              kebutuhan operasional harian ({dailyFeedStatus.todaySessionsCount} sesi tercatat hari ini)
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('lifecycle')}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 min-h-[38px]"
          >
            Catat Pakan Batch
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Realisasi vs Target Harian
                </p>
                <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {dailyFeedStatus.todayDistributedKg.toLocaleString('id-ID')} kg
                  <span className="text-sm font-medium text-slate-500 dark:text-slate-400 ml-1.5">
                    / {dailyFeedStatus.dailyTargetKg.toLocaleString('id-ID')} kg
                  </span>
                </p>
              </div>
              <span
                className={`text-xl font-bold font-mono tabular-nums ${
                  dailyFeedStatus.attainmentPct >= 100
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : dailyFeedStatus.attainmentPct >= 75
                      ? 'text-sky-700 dark:text-sky-400'
                      : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {dailyFeedStatus.attainmentPct}%
              </span>
            </div>

            <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  dailyFeedStatus.attainmentPct >= 100
                    ? 'bg-emerald-600'
                    : dailyFeedStatus.attainmentPct >= 75
                      ? 'bg-sky-600'
                      : 'bg-amber-500'
                }`}
                style={{
                  width: `${Math.min(100, Math.max(4, dailyFeedStatus.attainmentPct))}%`,
                }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
              <span>
                {dailyFeedStatus.surplusKg > 0
                  ? `Surplus distribusi: +${dailyFeedStatus.surplusKg} kg`
                  : `Sisa kebutuhan hari ini: ${dailyFeedStatus.remainingKg} kg`}
              </span>
              <span className="text-emerald-700 dark:text-emerald-400">
                Estimasi biomassa: +{dailyFeedStatus.todayBiomassGainKg} kg
              </span>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {dailyFeedStatus.perBatchToday.slice(0, 4).map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-xl bg-stone-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {item.batchCode}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                    {item.pct}%
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {item.stage}
                </p>
                <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      item.todayKg > 0 ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(item.todayKg > 0 ? 12 : 0, item.pct))}%` }}
                  />
                </div>
                <p className="text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  {item.todayKg} / {item.targetKg} kg
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Daily Waste Achievement vs SDGs 12.3 Progressive Chart */}
      <DailySdg123MappingCard
        reports={reports}
        totalWasteManagedKg={totalWasteManagedKg}
        onNavigateDispatch={() => onNavigateTab('dispatch')}
      />

      {/* Recharts: Next-Week Organic Waste Volume Forecast & Active Citizen Trend */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              Prediksi Volume Sampah Organik &amp; Pertumbuhan Warga Memilah
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Proyeksi minggu mendatang:{' '}
              <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                {forecastSeries.nextWeekTotalKg.toLocaleString('id-ID')} kg
              </span>{' '}
              (+{forecastSeries.growthPct}%) ·{' '}
              <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                {forecastSeries.nextWeekCitizens} warga aktif memilah
              </span>
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setChartMode('weekly')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                chartMode === 'weekly'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Tren 7 Pekan
            </button>
            <button
              type="button"
              onClick={() => setChartMode('daily')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                chartMode === 'daily'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Harian Minggu Depan
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-1.5 rounded-full bg-slate-500 inline-block" />
            Data Histori Aktual (kg)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-1.5 rounded-full bg-emerald-600 inline-block" />
            Prediksi Minggu Mendatang (kg)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-1.5 rounded-full bg-amber-500 inline-block" />
            Warga Aktif Memilah (akun)
          </span>
        </div>

        <div className="w-full h-[270px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={chartMode === 'weekly' ? forecastSeries.weeklyData : forecastSeries.dailyData}
              margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
            >
              <defs>
                <linearGradient id="maggocityForecastFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#059669" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="maggocityHistoryFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#64748b" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#64748b" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.22)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="kg"
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                unit=" kg"
              />
              <YAxis
                yAxisId="users"
                orientation="right"
                tick={{ fontSize: 11, fill: '#d97706' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: '#334155',
                  borderRadius: '12px',
                  color: '#f8fafc',
                  fontSize: '12px',
                }}
                formatter={(value, name) => {
                  const num = typeof value === 'number' ? value : Number(value ?? 0);
                  if (name === 'historiKg') return [`${num} kg`, 'Histori Aktual'];
                  if (name === 'prediksiKg') return [`${num} kg`, 'Prediksi Minggu Depan'];
                  return [`${num} warga`, 'Warga Aktif Memilah'];
                }}
              />
              <Area
                yAxisId="kg"
                type="monotone"
                dataKey="historiKg"
                stroke="#64748b"
                strokeWidth={2}
                fill="url(#maggocityHistoryFill)"
                connectNulls={false}
              />
              <Area
                yAxisId="kg"
                type="monotone"
                dataKey="prediksiKg"
                stroke="#059669"
                strokeWidth={2.5}
                strokeDasharray="6 4"
                fill="url(#maggocityForecastFill)"
                connectNulls={false}
              />
              <Line
                yAxisId="users"
                type="monotone"
                dataKey="wargaAktif"
                stroke="#d97706"
                strokeWidth={2}
                dot={{ r: 3, fill: '#d97706' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* D3: Analisis Prediktif Sampah vs Target SDGs & Kapasitas Biokonversi */}
      <SdgWasteForecastD3Card
        batches={batches}
        totalWasteManagedKg={totalWasteManagedKg}
        pendingWasteKg={pendingWasteKg}
        totalBiomassKg={totalBiomassKg}
        streakDays={streakDays}
      />

      {/* Circular Economy & SDGs Blueprint Showcase with Attached Infographic */}
      <CircularEconomySdgSection
        batches={batches}
        reports={reports}
        feedLogs={feedLogs}
        totalWasteManagedKg={totalWasteManagedKg}
        totalBiomassKg={totalBiomassKg}
        userDisplayName={userDisplayName}
        onNavigateTab={onNavigateTab}
      />

      {/* Predictive Analytics + Workflow Automation & SiklusKita Sync */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Analitik Prediktif Produksi Pakan &amp; Logistik AI
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Kalkulasi hasil panen pakan maggot, pupuk kasgot, dan efisiensi armada berbasis telemetri real-time
              </p>
            </div>
            <button
              type="button"
              onClick={runPredictiveAnalytics}
              disabled={predicting}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 min-h-[40px]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {predicting ? 'Menganalisis...' : 'Hitung Prediksi AI'}
            </button>
          </div>

          {predictError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {predictError}
            </div>
          )}

          {prediction ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Proyeksi Pakan</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {prediction.projectedFeedYieldKg} kg
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Pupuk Kasgot</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {prediction.projectedKasgotKg} kg
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Panen Optimal</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {prediction.optimalHarvestHours} jam
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Efisiensi Konversi</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {prediction.feedConversionEfficiency}%
                  </p>
                </div>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                <div className="py-2.5">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    Optimalisasi Logistik:
                  </span>{' '}
                  <span className="text-slate-600 dark:text-slate-300">
                    {prediction.logisticsRecommendation}
                  </span>
                </div>
                <div className="py-2.5">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    Kontrol Iklim IoT:
                  </span>{' '}
                  <span className="text-slate-600 dark:text-slate-300">
                    {prediction.climateActionAlert}
                  </span>
                </div>
                <div className="py-2.5">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    Dampak SDGs:
                  </span>{' '}
                  <span className="text-slate-600 dark:text-slate-300">
                    {prediction.sdgImpactSummary}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-6 border-t border-slate-200 dark:border-slate-800 text-sm text-slate-600 dark:text-slate-300 space-y-2">
              <p>
                Tekan tombol <strong>Hitung Prediksi AI</strong> untuk menjalankan model prediksi
                biokonversi berdasarkan kondisi suhu, kelembaban, amonia, dan antrean limbah organik
                saat ini.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Estimasi dasar saat ini: ~{(totalBiomassKg * 0.85).toFixed(1)} kg pakan kering potensial
                dan ~{(pendingWasteKg * 0.32).toFixed(1)} kg kasgot organik.
              </p>
            </div>
          )}
        </div>

        {/* Automation & SiklusKita Sync */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Otomatisasi Hub &amp; SiklusKita
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Alur kerja otomatis pengolahan limbah &amp; sinkronisasi terpadu
              </p>
            </div>
            <Sliders className="w-4 h-4 text-slate-400" />
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            <label className="py-3 flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Pemberian Pakan Otomatis 5-DOL
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  Menyalurkan bubur organik saat kelembaban &lt; 65%
                </p>
              </div>
              <input
                type="checkbox"
                checked={autoIntakeGate}
                onChange={(e) => setAutoIntakeGate(e.target.checked)}
                className="w-5 h-5 accent-emerald-700"
              />
            </label>

            <label className="py-3 flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Misting Suhu &amp; Netralisir Amonia IoT
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  Aktif otomatis bila suhu ruang &gt; 31.5 °C atau NH₃ &gt; 25 ppm
                </p>
              </div>
              <input
                type="checkbox"
                checked={autoClimateMist}
                onChange={(e) => setAutoClimateMist(e.target.checked)}
                className="w-5 h-5 accent-emerald-700"
              />
            </label>

            <label className="py-3 flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Penugasan Kurir GPS Otomatis
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  Mengirim rute tercepat ke armada terdekat saat laporan masuk
                </p>
              </div>
              <input
                type="checkbox"
                checked={autoCourierDispatch}
                onChange={(e) => setAutoCourierDispatch(e.target.checked)}
                className="w-5 h-5 accent-emerald-700"
              />
            </label>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Sinkronisasi Operasional SiklusKita
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {latestSync
                    ? `${latestSync.hubCode} · ${latestSync.syncedWasteKg} kg · ${latestSync.syncStatus} (${latestSync.createdAtLabel})`
                    : 'Siap sinkronisasi data hub & armada'}
                </p>
              </div>
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            </div>

            <button
              type="button"
              onClick={() => void onSyncSiklusKita()}
              disabled={isSyncingSiklus}
              className="w-full py-2.5 px-4 text-xs font-semibold rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-60 transition-opacity flex items-center justify-center gap-2 min-h-[40px]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingSiklus ? 'animate-spin' : ''}`} />
              {isSyncingSiklus ? 'Menyinkronkan SiklusKita...' : 'Sinkronkan Data ke SiklusKita'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

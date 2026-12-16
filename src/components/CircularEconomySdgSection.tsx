import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Expand,
  FileDown,
  Globe2,
  Leaf,
  Recycle,
  Sprout,
  X,
} from 'lucide-react';
import { FeedLog, MaggotBatch, WasteReport } from '../types/maggocity';
import { generateCsrSdgAuditPdf } from '../utils/csrSdgPdfReport';

interface CycleStep {
  step: number;
  title: string;
  subtitle: string;
  detail: string;
  metricLabel: string;
  targetTab: 'dispatch' | 'lifecycle' | 'rewards' | 'reports';
  ctaLabel: string;
}

const SDG_BADGES = [
  {
    code: 'SDG 2',
    title: 'Tanpa Kelaparan',
    desc: 'Ketahanan pangan melalui pakan protein tinggi untuk akuakultur & unggas.',
    accent: 'border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300',
  },
  {
    code: 'SDG 8',
    title: 'Pekerjaan Layak & Ekonomi',
    desc: 'Penciptaan green jobs lokal & nilai tambah ekonomi sirkular Bank Sampah.',
    accent: 'border-rose-200 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300',
  },
  {
    code: 'SDG 11',
    title: 'Kota & Pemukiman Berkelanjutan',
    desc: 'Pengelolaan limbah organik kawasan terpadu dengan armada angkut bersih EV.',
    accent: 'border-orange-200 dark:border-orange-800/70 bg-orange-50/70 dark:bg-orange-950/30 text-orange-800 dark:text-orange-300',
  },
  {
    code: 'SDG 12',
    title: 'Konsumsi & Produksi Bertanggung Jawab',
    desc: 'Zero food waste hub yang mengubah sisa dapur menjadi komoditas produktif.',
    accent: 'border-yellow-200 dark:border-yellow-800/70 bg-yellow-50/70 dark:bg-yellow-950/30 text-yellow-800 dark:text-yellow-300',
  },
  {
    code: 'SDG 13',
    title: 'Penanganan Perubahan Iklim',
    desc: 'Menekan emisi gas metana dari timbunan sampah organik di TPA.',
    accent: 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300',
  },
  {
    code: 'SDG 15',
    title: 'Ekosistem Daratan',
    desc: 'Pemulihan kesuburan tanah alami melalui pupuk kasgot tanpa kimia berbahaya.',
    accent: 'border-green-200 dark:border-green-800/70 bg-green-50/70 dark:bg-green-950/30 text-green-800 dark:text-green-300',
  },
];

export function CircularEconomySdgSection({
  batches,
  reports = [],
  feedLogs = [],
  totalWasteManagedKg,
  totalBiomassKg,
  userDisplayName = 'Mitra MaggoCity',
  onNavigateTab,
}: {
  batches: MaggotBatch[];
  reports?: WasteReport[];
  feedLogs?: FeedLog[];
  totalWasteManagedKg: number;
  totalBiomassKg: number;
  userDisplayName?: string;
  onNavigateTab: (tab: 'lifecycle' | 'dispatch' | 'rewards' | 'reports') => void;
}) {
  const [activeStep, setActiveStep] = useState<number>(1);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const estimatedKasgotKg = Number((totalWasteManagedKg * 0.31).toFixed(1));
  const estimatedCo2Kg = Number((totalWasteManagedKg * 1.9).toFixed(0));

  const cycleSteps: CycleStep[] = [
    {
      step: 1,
      title: '1. Sampah Organik',
      subtitle: 'Rumah Tangga, TamanKuliner, Pasar & Pertanian',
      detail:
        'Pemilahan sisa makanan, sayuran, buah, dan ampas gerai kuliner sejak dari sumber sebelum terbuang ke TPA.',
      metricLabel: `${totalWasteManagedKg.toFixed(1)} kg limbah terkelola`,
      targetTab: 'dispatch',
      ctaLabel: 'Buka Lapor & Rute',
    },
    {
      step: 2,
      title: '2. Biokonversi Maggot BSF',
      subtitle: 'Penguraian Cepat oleh Black Soldier Fly',
      detail:
        'Larva BSF menguraikan hingga 80% sampah organik kota secara higienis dalam chamber IoT bersuhu & kelembaban optimal.',
      metricLabel: `${batches.length} batch · ${totalBiomassKg.toFixed(1)} kg biomassa`,
      targetTab: 'lifecycle',
      ctaLabel: 'Kelola Siklus BSF',
    },
    {
      step: 3,
      title: '3. Produk Nilai Tinggi',
      subtitle: 'Pakan Ternak, Pupuk Kasgot, Minyak & Kitin',
      detail:
        'Menghasilkan pakan protein tinggi (40–50%) untuk unggas dan ikan, pupuk organik kasgot, serta turunan minyak & bioplastik.',
      metricLabel: `${estimatedKasgotKg} kg potensi kasgot`,
      targetTab: 'rewards',
      ctaLabel: 'Kunjungi Pasar Terpadu',
    },
    {
      step: 4,
      title: '4. Pertanian & Kota Mandiri',
      subtitle: 'Urban Farming, Akuakultur & Zero Waste Smart City',
      detail:
        'Nutrisi kembali ke lahan pertanian urban, kolam akuakultur, dan komunitas dengan penghematan emisi metana terukur.',
      metricLabel: `${estimatedCo2Kg.toLocaleString('id-ID')} kg CO₂e dicegah`,
      targetTab: 'reports',
      ctaLabel: 'Lihat Laporan SDGs',
    },
  ];

  const currentStep = cycleSteps.find((s) => s.step === activeStep) ?? cycleSteps[0];

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
            <Globe2 className="w-3.5 h-3.5" />
            Kerangka Ekonomi Sirkular &amp; SDGs · Kota Cerdas Berdaya Tanpa Sampah
          </p>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Ekonomi Sirkular &amp; SDGs MaggoCity
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl">
            Optimalisasi Maggot Black Soldier Fly (BSF) untuk masa depan berkelanjutan — mengubah
            limbah organik kawasan menjadi pakan protein tinggi, pupuk kasgot, dan dampak SDGs nyata.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
          <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800">
            <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
              Reduksi Limbah
            </span>
            <strong className="text-sm text-emerald-700 dark:text-emerald-400">80%</strong>
          </div>
          <div className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
            <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
              Protein Pakan
            </span>
            <strong className="text-sm text-amber-700 dark:text-amber-400">45%</strong>
          </div>
          <div className="px-3 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800">
            <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
              Model Sirkular
            </span>
            <strong className="text-sm text-sky-700 dark:text-sky-400">100%</strong>
          </div>
          <button
            type="button"
            onClick={() =>
              generateCsrSdgAuditPdf({
                userDisplayName,
                totalWasteManagedKg,
                reports,
                batches,
                feedLogs,
              })
            }
            className="px-3.5 py-2.5 text-xs font-sans font-semibold rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 min-h-[40px]"
          >
            <FileDown className="w-3.5 h-3.5" />
            Unduh PDF Audit SDGs &amp; CSR
          </button>
        </div>
      </div>

      {/* Infographic + Interactive 4-Step Cycle */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Attached Official Infographic */}
        <div className="lg:col-span-5 space-y-2.5">
          <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-stone-50 dark:bg-slate-950 group">
            <img
              src="/assets/aistudio/image_aac967e7.png"
              alt="Infografik MaggoCity Ekonomi Sirkular dan SDGs Optimalisasi Maggot BSF"
              className="w-full h-auto max-h-[430px] object-contain mx-auto"
            />
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="absolute bottom-3 right-3 px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-900/85 text-white hover:bg-slate-900 transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <Expand className="w-3.5 h-3.5" />
              Perbesar Infografik
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
            Blueprint Siklus Ekonomi Sirkular MaggoCity · Zero Waste Smart City
          </p>
        </div>

        {/* Interactive 4-Step Cycle + 6 SDG Badges */}
        <div className="lg:col-span-7 space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Recycle className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                Siklus Ekonomi Sirkular 4 Tahap
              </h3>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Pilih tahap untuk detail &amp; pintasan
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {cycleSteps.map((item) => {
                const isActive = item.step === activeStep;
                return (
                  <button
                    key={item.step}
                    type="button"
                    onClick={() => setActiveStep(item.step)}
                    className={`p-3 rounded-xl border text-left transition-colors space-y-1 ${
                      isActive
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-stone-50 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <p className="text-xs font-bold leading-snug">{item.title}</p>
                    <p
                      className={`text-[10px] font-mono tabular-nums ${
                        isActive ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {item.metricLabel}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="p-4 rounded-xl bg-stone-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 max-w-lg">
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {currentStep.title} · {currentStep.subtitle}
                </p>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {currentStep.detail}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab(currentStep.targetTab)}
                className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 flex items-center gap-1.5 min-h-[38px]"
              >
                {currentStep.ctaLabel}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 6 SDG Pillars Grid */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Sprout className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              6 Pilar SDGs Terintegrasi MaggoCity
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SDG_BADGES.map((sdg) => (
                <div
                  key={sdg.code}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40 flex items-start gap-2.5"
                >
                  <span
                    className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded-md border shrink-0 mt-0.5 ${sdg.accent}`}
                  >
                    {sdg.code}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {sdg.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                      {sdg.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Key Benefits Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Pakan Protein Tinggi
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Alternatif pakan bernutrisi 40–50% untuk unggas &amp; ikan.
                </p>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 text-xs flex items-start gap-2">
              <Leaf className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">Pupuk Kasgot Alami</p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Memulihkan kesuburan tanah urban tanpa bahan kimia sintetis.
                </p>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 text-xs flex items-start gap-2">
              <Recycle className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Produk Turunan Nilai Tinggi
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Ekstrak minyak larva &amp; kitin untuk bioenergi dan bioplastik.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Infographic Zoom Modal */}
      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Infografik Ekonomi Sirkular dan SDGs MaggoCity"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="relative max-w-3xl w-full bg-white dark:bg-slate-900 rounded-2xl p-3 border border-slate-200 dark:border-slate-700 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Tutup pratinjau infografik"
              onClick={() => setLightboxOpen(false)}
              className="absolute top-3 right-3 w-9 h-9 rounded-xl bg-slate-900/85 text-white flex items-center justify-center hover:bg-slate-900"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src="/assets/aistudio/image_aac967e7.png"
              alt="Infografik Lengkap MaggoCity Ekonomi Sirkular dan SDGs"
              className="w-full max-h-[85vh] object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </section>
  );
}

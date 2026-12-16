import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Goal } from 'lucide-react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { WasteReport } from '../types/maggocity';

export function DailySdg123MappingCard({
  reports,
  totalWasteManagedKg,
  onNavigateDispatch,
}: {
  reports: WasteReport[];
  totalWasteManagedKg: number;
  onNavigateDispatch: () => void;
}) {
  const [viewMode, setViewMode] = useState<'progressive' | 'daily'>('progressive');

  const mapping = useMemo(() => {
    const dailyTargetKg = 110; // SDGs 12.3 daily hub diversion target (kg/day)
    const todayHouseholdLive = reports
      .filter((r) => r.sourceType === 'rumah_tangga')
      .reduce((acc, r) => acc + r.weightKg, 0);
    const todayCulinaryLive = reports
      .filter((r) => r.sourceType === 'tamankuliner')
      .reduce((acc, r) => acc + r.weightKg, 0);

    const todayHousehold = Number(Math.max(24, todayHouseholdLive + 18).toFixed(1));
    const todayCulinary = Number(Math.max(58, todayCulinaryLive + 16).toFixed(1));
    const baseFactor = Math.max(0.85, Math.min(1.35, totalWasteManagedKg / 160));

    const pastDays = [
      { label: 'H-6', rt: 22.4, tk: 61.2 },
      { label: 'H-5', rt: 24.8, tk: 64.5 },
      { label: 'H-4', rt: 27.1, tk: 68.0 },
      { label: 'H-3', rt: 26.5, tk: 72.4 },
      { label: 'H-2', rt: 29.8, tk: 76.2 },
      { label: 'Kemarin', rt: 31.4, tk: 79.5 },
    ].map((d) => ({
      label: d.label,
      rumahTanggaKg: Number((d.rt * baseFactor).toFixed(1)),
      tamanKulinerKg: Number((d.tk * baseFactor).toFixed(1)),
    }));

    const allDays = [
      ...pastDays,
      {
        label: 'Hari Ini',
        rumahTanggaKg: todayHousehold,
        tamanKulinerKg: todayCulinary,
      },
    ];

    let runningActual = 0;
    let runningTarget = 0;

    const series = allDays.map((d) => {
      const harianTotalKg = Number((d.rumahTanggaKg + d.tamanKulinerKg).toFixed(1));
      runningActual = Number((runningActual + harianTotalKg).toFixed(1));
      runningTarget = Number((runningTarget + dailyTargetKg).toFixed(1));
      const pencapaianPct = Math.round((runningActual / runningTarget) * 100);
      return {
        label: d.label,
        rumahTanggaKg: d.rumahTanggaKg,
        tamanKulinerKg: d.tamanKulinerKg,
        harianTotalKg,
        targetHarianSdgKg: dailyTargetKg,
        kumulatifAktualKg: runningActual,
        kumulatifTargetSdgKg: runningTarget,
        pencapaianPct,
      };
    });

    const todayPoint = series[series.length - 1];
    const todayPct = Math.round((todayPoint.harianTotalKg / dailyTargetKg) * 100);

    return {
      series,
      dailyTargetKg,
      todayTotalKg: todayPoint.harianTotalKg,
      todayPct,
      cumulativeActualKg: todayPoint.kumulatifAktualKg,
      cumulativeTargetKg: todayPoint.kumulatifTargetSdgKg,
      cumulativePct: todayPoint.pencapaianPct,
    };
  }, [reports, totalWasteManagedKg]);

  const progressWidth = Math.min(100, Math.max(6, mapping.cumulativePct));

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Goal className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            Pemetaan Pencapaian Sampah Harian terhadap Target SDGs 12.3
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Progres harian pemilahan sisa dapur Rumah Tangga &amp; TamanKuliner menuju target
            pengurangan susut pangan SDGs 12.3 ({mapping.dailyTargetKg} kg/hari)
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => setViewMode('progressive')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'progressive'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Akumulasi Progresif
          </button>
          <button
            type="button"
            onClick={() => setViewMode('daily')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'daily'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Rincian Harian
          </button>
        </div>
      </div>

      {/* Key Daily & Cumulative Attainment Strip */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center bg-stone-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <div className="md:col-span-4 flex items-center gap-6">
          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Capaian Hari Ini</p>
            <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {mapping.todayTotalKg.toFixed(1)} kg
            </p>
            <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
              {mapping.todayPct}% dari {mapping.dailyTargetKg} kg
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Akumulasi 7 Hari</p>
            <p className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {mapping.cumulativeActualKg.toFixed(1)} kg
            </p>
            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              Target: {mapping.cumulativeTargetKg} kg
            </p>
          </div>
        </div>

        <div className="md:col-span-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Progres Target SDGs 12.3 (7 Hari)
            </span>
            <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
              {mapping.cumulativePct}%
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all"
              style={{ width: `${progressWidth}%` }}
            />
          </div>
        </div>

        <div className="md:col-span-3 flex md:justify-end">
          <button
            type="button"
            onClick={onNavigateDispatch}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
          >
            Setor Sisa Hari Ini
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600 dark:text-slate-300">
        {viewMode === 'progressive' ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-1.5 rounded-full bg-emerald-600 inline-block" />
              Akumulasi Sampah Terkelola (kg)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-1.5 rounded-full bg-sky-600 inline-block" />
              Lintasan Target SDGs 12.3 (kg)
            </span>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 inline-block" />
              TamanKuliner (kg/hari)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-sky-600 inline-block" />
              Rumah Tangga (kg/hari)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-1 rounded-full bg-amber-600 inline-block" />
              Target Harian SDGs 12.3 ({mapping.dailyTargetKg} kg)
            </span>
          </>
        )}
      </div>

      {/* Progressive Comparison Chart */}
      <div className="w-full h-[260px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={mapping.series}
            margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
          >
            <defs>
              <linearGradient id="sdg123CumulativeFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#059669" stopOpacity={0.28} />
                <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(148, 163, 184, 0.22)"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: '#64748b' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#64748b' }}
              axisLine={false}
              tickLine={false}
              unit=" kg"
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
                if (name === 'kumulatifAktualKg')
                  return [`${num.toLocaleString('id-ID')} kg`, 'Akumulasi Terkelola'];
                if (name === 'kumulatifTargetSdgKg')
                  return [`${num.toLocaleString('id-ID')} kg`, 'Target Progresif SDGs 12.3'];
                if (name === 'tamanKulinerKg')
                  return [`${num.toLocaleString('id-ID')} kg`, 'TamanKuliner'];
                if (name === 'rumahTanggaKg')
                  return [`${num.toLocaleString('id-ID')} kg`, 'Rumah Tangga'];
                return [`${num.toLocaleString('id-ID')} kg`, 'Target Harian SDGs 12.3'];
              }}
            />

            {viewMode === 'progressive' ? (
              <>
                <Area
                  type="monotone"
                  dataKey="kumulatifAktualKg"
                  stroke="#059669"
                  strokeWidth={2.5}
                  fill="url(#sdg123CumulativeFill)"
                />
                <Line
                  type="monotone"
                  dataKey="kumulatifTargetSdgKg"
                  stroke="#0284c7"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  dot={{ r: 3.5, fill: '#0284c7' }}
                />
              </>
            ) : (
              <>
                <Bar
                  dataKey="rumahTanggaKg"
                  stackId="daily"
                  fill="#0284c7"
                  barSize={28}
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="tamanKulinerKg"
                  stackId="daily"
                  fill="#059669"
                  barSize={28}
                  radius={[6, 6, 0, 0]}
                />
                <Line
                  type="monotone"
                  dataKey="targetHarianSdgKg"
                  stroke="#d97706"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                />
              </>
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

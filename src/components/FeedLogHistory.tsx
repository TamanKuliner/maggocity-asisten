import React, { useMemo, useState } from 'react';
import { BarChart3, Plus, Scale, Sprout } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BLUEPRINT_LIMITS,
  FEED_TYPES,
  FeedLog,
  FeedType,
  MaggotBatch,
} from '../types/maggocity';
import { FeedCorrelationD3Chart } from './FeedCorrelationD3Chart';

const DEFAULT_FCR_BY_FEED: Record<FeedType, number> = {
  'Sayur & Buah': 0.21,
  'Sisa Masakan': 0.24,
  'Ampas Kopi & Teh': 0.22,
  'Limbah Pasar Organik': 0.23,
  'Dedak & Fermentasi Organik': 0.19,
};

export function FeedLogHistory({
  batches,
  feedLogs,
  onAddFeedLog,
}: {
  batches: MaggotBatch[];
  feedLogs: FeedLog[];
  onAddFeedLog: (input: {
    batch: MaggotBatch;
    feedType: FeedType;
    quantityKg: number;
    biomassGainKg: number;
    notes: string;
  }) => Promise<void>;
}) {
  const [selectedBatchId, setSelectedBatchId] = useState<string>(batches[0]?.id ?? '');
  const [feedType, setFeedType] = useState<FeedType>('Sayur & Buah');
  const [quantityKg, setQuantityKg] = useState<number>(45);
  const [biomassGainKg, setBiomassGainKg] = useState<number>(9.5);
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [filterBatchCode, setFilterBatchCode] = useState<string>('ALL');
  const [chartView, setChartView] = useState<'logs' | 'batch'>('logs');

  const activeBatch =
    batches.find((b) => b.id === selectedBatchId) ?? batches[0] ?? null;

  const filteredLogs = useMemo(() => {
    if (filterBatchCode === 'ALL') return feedLogs;
    return feedLogs.filter((l) => l.batchCode === filterBatchCode);
  }, [feedLogs, filterBatchCode]);

  const summary = useMemo(() => {
    const totalFeedKg = feedLogs.reduce((acc, l) => acc + l.quantityKg, 0);
    const totalBiomassKg = feedLogs.reduce((acc, l) => acc + l.biomassGainKg, 0);
    const avgEfficiency =
      totalFeedKg > 0 ? Number(((totalBiomassKg / totalFeedKg) * 100).toFixed(1)) : 0;
    return { totalFeedKg, totalBiomassKg, avgEfficiency };
  }, [feedLogs]);

  const chartData = useMemo(() => {
    if (chartView === 'logs') {
      return [...feedLogs]
        .slice(0, 8)
        .reverse()
        .map((log, idx) => ({
          label: `${log.batchCode.replace('BSF-2026-', '')} #${idx + 1}`,
          efficiencyPct: log.conversionEfficiencyPct,
          quantityKg: log.quantityKg,
          biomassGainKg: log.biomassGainKg,
          feedType: log.feedType,
        }));
    }

    const byBatch = new Map<
      string,
      { batchCode: string; feedKg: number; biomassKg: number }
    >();
    for (const log of feedLogs) {
      const curr = byBatch.get(log.batchCode) ?? {
        batchCode: log.batchCode,
        feedKg: 0,
        biomassKg: 0,
      };
      curr.feedKg += log.quantityKg;
      curr.biomassKg += log.biomassGainKg;
      byBatch.set(log.batchCode, curr);
    }

    return Array.from(byBatch.values()).map((entry) => ({
      label: entry.batchCode.replace('BSF-2026-', ''),
      efficiencyPct:
        entry.feedKg > 0
          ? Number(((entry.biomassKg / entry.feedKg) * 100).toFixed(1))
          : 0,
      quantityKg: Number(entry.feedKg.toFixed(1)),
      biomassGainKg: Number(entry.biomassKg.toFixed(1)),
      feedType: `Total ${entry.batchCode}`,
    }));
  }, [feedLogs, chartView]);

  function handleQuantityOrTypeChange(nextQty: number, nextType: FeedType) {
    setQuantityKg(nextQty);
    setFeedType(nextType);
    const ratio = DEFAULT_FCR_BY_FEED[nextType] ?? 0.21;
    setBiomassGainKg(Number((Math.max(0, nextQty) * ratio).toFixed(1)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBatch) {
      setFormError('Pilih batch maggot terlebih dahulu.');
      return;
    }
    if (quantityKg <= 0 || biomassGainKg < 0 || biomassGainKg > quantityKg) {
      setFormError(
        'Kuantitas pakan harus lebih dari 0 kg dan pertambahan biomassa tidak boleh melebihi pakan.'
      );
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await onAddFeedLog({
        batch: activeBatch,
        feedType,
        quantityKg: Number(quantityKg),
        biomassGainKg: Number(biomassGainKg),
        notes: notes.trim().slice(0, BLUEPRINT_LIMITS.feedNotesMax),
      });
      setNotes('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan catatan pakan.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
      {/* Header & KPI Summary */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Sprout className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            FeedLogHistory · Pencatatan Pakan Organik &amp; Efisiensi Biokonversi
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Catat jenis dan kuantitas pakan organik per batch untuk memantau rasio konversi pakan
            menjadi biomassa maggot BSF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs">
          <div>
            <p className="text-slate-500 dark:text-slate-400">Total Pakan Diberikan</p>
            <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {summary.totalFeedKg.toLocaleString('id-ID')} kg
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">Biomassa Dihasilkan</p>
            <p className="text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              +{summary.totalBiomassKg.toFixed(1)} kg
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">Rata-rata Efisiensi</p>
            <p className="text-base font-bold font-mono tabular-nums text-sky-700 dark:text-sky-400">
              {summary.avgEfficiency}%
            </p>
          </div>
        </div>
      </div>

      {/* Bar Chart + Input Form Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Bar Chart: Bioconversion Efficiency Trend */}
        <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                Tren Efisiensi Biokonversi (Pakan → Biomassa)
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Persentase biomassa maggot yang terbentuk per kilogram pakan organik (%)
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => setChartView('logs')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  chartView === 'logs'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Per Pemberian
              </button>
              <button
                type="button"
                onClick={() => setChartView('batch')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  chartView === 'batch'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Per Batch
              </button>
            </div>
          </div>

          <div className="w-full h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
              >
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
                  unit="%"
                  domain={[0, 35]}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '12px',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                  formatter={(value, _name, item) => {
                    const num = typeof value === 'number' ? value : Number(value ?? 0);
                    const payload = item?.payload as
                      | { quantityKg?: number; biomassGainKg?: number; feedType?: string }
                      | undefined;
                    return [
                      `${num}% (${payload?.biomassGainKg ?? 0} kg / ${payload?.quantityKg ?? 0} kg pakan)`,
                      payload?.feedType ?? 'Efisiensi',
                    ];
                  }}
                />
                <Bar dataKey="efficiencyPct" radius={[6, 6, 0, 0]} barSize={30}>
                  {chartData.map((entry, idx) => (
                    <Cell
                      key={`${entry.label}-${idx}`}
                      fill={entry.efficiencyPct >= 22 ? '#059669' : '#0284c7'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Form: Record Organic Feed Input */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 bg-stone-50/50 dark:bg-slate-950/30"
        >
          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            Catat Pemberian Pakan Organik
          </h4>

          {formError && (
            <p className="text-xs text-red-600 dark:text-red-400">{formError}</p>
          )}

          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Batch Maggot Tujuan
              </span>
              <select
                value={activeBatch?.id ?? ''}
                onChange={(e) => setSelectedBatchId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.batchCode} · {b.stage} ({b.hubName})
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Jenis Pakan Organik
              </span>
              <select
                value={feedType}
                onChange={(e) =>
                  handleQuantityOrTypeChange(quantityKg, e.target.value as FeedType)
                }
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {FEED_TYPES.map((ft) => (
                  <option key={ft} value={ft}>
                    {ft}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Kuantitas Pakan (kg)
                </span>
                <input
                  type="number"
                  min={0.5}
                  max={50000}
                  step="0.5"
                  required
                  value={quantityKg}
                  onChange={(e) =>
                    handleQuantityOrTypeChange(Number(e.target.value), feedType)
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Biomassa Dihasilkan (kg)
                </span>
                <input
                  type="number"
                  min={0}
                  max={20000}
                  step="0.1"
                  required
                  value={biomassGainKg}
                  onChange={(e) => setBiomassGainKg(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Catatan Teknis (Opsional)
              </span>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.feedNotesMax}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Pakan dicacah halus, kelembaban substrat 68%."
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                <Scale className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                Efisiensi:{' '}
                <strong>
                  {quantityKg > 0 ? ((biomassGainKg / quantityKg) * 100).toFixed(1) : '0.0'}%
                </strong>
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors min-h-[40px]"
              >
                {submitting ? 'Menyimpan...' : 'Catat Pemberian Pakan'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* D3 Visual Feed Efficiency Comparison: Organic vs Market Waste (Monthly) */}
      <FeedCorrelationD3Chart feedLogs={feedLogs} />

      {/* Historical Feed Log Table */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Riwayat Pemberian Pakan Organik ({filteredLogs.length})
          </h4>
          <select
            aria-label="Filter riwayat pakan berdasarkan batch"
            value={filterBatchCode}
            onChange={(e) => setFilterBatchCode(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200"
          >
            <option value="ALL">Semua Batch</option>
            {batches.map((b) => (
              <option key={b.id} value={b.batchCode}>
                {b.batchCode} ({b.stage})
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4 font-medium">Batch &amp; Waktu</th>
                <th className="py-2.5 px-4 font-medium">Jenis Pakan &amp; Catatan</th>
                <th className="py-2.5 px-4 font-medium text-right">Kuantitas</th>
                <th className="py-2.5 px-4 font-medium text-right">Biomassa</th>
                <th className="py-2.5 px-4 font-medium text-right">Efisiensi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {filteredLogs.map((log) => (
                <tr
                  key={log.id}
                  className="hover:bg-stone-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-3 px-4">
                    <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {log.batchCode}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {log.createdAtLabel ?? 'Baru saja'}
                    </p>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-800 dark:text-slate-200">{log.feedType}</p>
                    {log.notes && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{log.notes}</p>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {log.quantityKg.toFixed(1)} kg
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                    +{log.biomassGainKg.toFixed(1)} kg
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-sky-700 dark:text-sky-400">
                    {log.conversionEfficiencyPct.toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

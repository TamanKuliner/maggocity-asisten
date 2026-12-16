import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock,
  RefreshCw,
  Send,
  Truck,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  FleetUnit,
  getSmartRescheduleSlot,
  PICKUP_SLOTS,
  PickupStatus,
  WasteCategory,
  WasteReport,
  WasteSourceType,
} from '../types/maggocity';
import { FleetMapView } from './FleetMapView';

const CATEGORIES: WasteCategory[] = [
  'Sayur & Buah',
  'Sisa Masakan',
  'Ampas Kopi & Teh',
  'Limbah Pasar Organik',
];

const STATUS_SEQUENCE: PickupStatus[] = [
  'Menunggu Kurir',
  'Kurir Menuju Lokasi',
  'Sedang Ditimbang',
  'Diproses di Hub BSF',
];

export function WasteReportDispatch({
  reports,
  fleet,
  liveTracking,
  onToggleLiveTracking,
  onCreateReport,
  onAdvancePickupStatus,
  onDispatchCourierAlert,
  onRescheduleReport,
  onRescheduleAllDelayed,
  onToggleFleetDelay,
}: {
  reports: WasteReport[];
  fleet: FleetUnit[];
  liveTracking: boolean;
  onToggleLiveTracking: () => void;
  onCreateReport: (input: {
    reporterName: string;
    sourceType: WasteSourceType;
    category: WasteCategory;
    weightKg: number;
    zoneAddress: string;
    scheduledSlot: string;
  }) => Promise<void>;
  onAdvancePickupStatus: (report: WasteReport) => Promise<void>;
  onDispatchCourierAlert: (fleetUnit: FleetUnit) => void;
  onRescheduleReport: (report: WasteReport, nextSlot: string) => Promise<void>;
  onRescheduleAllDelayed: (items: Array<{ report: WasteReport; nextSlot: string }>) => Promise<void>;
  onToggleFleetDelay: (fleetId: string) => void;
}) {
  const [sourceType, setSourceType] = useState<WasteSourceType>('tamankuliner');
  const [reporterName, setReporterName] = useState('TamanKuliner Islamicity — Gerai 12');
  const [category, setCategory] = useState<WasteCategory>('Sayur & Buah');
  const [weightKg, setWeightKg] = useState(14.5);
  const [zoneAddress, setZoneAddress] = useState('Jl. TamanKuliner Islamicity Sektor Timur');
  const [scheduledSlot, setScheduledSlot] = useState<string>(PICKUP_SLOTS[0]);
  const [filterSource, setFilterSource] = useState<'all' | WasteSourceType>('all');
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState<string | null>(null);
  const [rescheduledIds, setRescheduledIds] = useState<Record<string, string>>({});
  const [reschedulingId, setReschedulingId] = useState<string | null>(null);

  const filteredReports =
    filterSource === 'all'
      ? reports
      : reports.filter((r) => r.sourceType === filterSource);

  const householdTotal = reports
    .filter((r) => r.sourceType === 'rumah_tangga')
    .reduce((acc, r) => acc + r.weightKg, 0);
  const culinaryTotal = reports
    .filter((r) => r.sourceType === 'tamankuliner')
    .reduce((acc, r) => acc + r.weightKg, 0);

  const delayedFleet = useMemo(
    () => fleet.filter((u) => (u.delayMinutes ?? 0) >= 15 || u.etaMinutes >= 25),
    [fleet]
  );

  const formDelayUnit = useMemo(() => {
    const isImmediateSlot =
      scheduledSlot === 'Pagi 07:00 - 10:00' || scheduledSlot === 'Siang 13:00 - 16:00';
    if (!isImmediateSlot) return null;
    const targetVehicle =
      sourceType === 'rumah_tangga' ? 'Truk Organik Mini' : 'Motor Listrik Cargo';
    return delayedFleet.find((u) => u.vehicleType === targetVehicle) ?? null;
  }, [delayedFleet, scheduledSlot, sourceType]);

  const smartSuggestions = useMemo(() => {
    if (delayedFleet.length === 0) return [];
    const list: Array<{
      report: WasteReport;
      unit: FleetUnit;
      suggestedSlot: string;
      reason: string;
    }> = [];

    for (const rep of reports) {
      if (rep.status === 'Diproses di Hub BSF' || rep.status === 'Sedang Ditimbang') continue;
      if (rescheduledIds[rep.id] === rep.scheduledSlot) continue;

      const directUnit = delayedFleet.find((u) => u.activeRouteStop === rep.reporterName);
      const vehicleForSource =
        rep.sourceType === 'rumah_tangga' ? 'Truk Organik Mini' : 'Motor Listrik Cargo';
      const routeUnit =
        directUnit ??
        (rep.status === 'Menunggu Kurir' &&
        (rep.scheduledSlot === 'Pagi 07:00 - 10:00' ||
          rep.scheduledSlot === 'Siang 13:00 - 16:00')
          ? delayedFleet.find((u) => u.vehicleType === vehicleForSource)
          : undefined);

      if (!routeUnit) continue;

      const suggestedSlot = getSmartRescheduleSlot(rep.scheduledSlot);
      if (suggestedSlot === rep.scheduledSlot) continue;

      list.push({
        report: rep,
        unit: routeUnit,
        suggestedSlot,
        reason:
          routeUnit.delayReason ||
          `${routeUnit.name} mengalami keterlambatan +${routeUnit.delayMinutes ?? 20} mnt (ETA ${routeUnit.etaMinutes} mnt)`,
      });
    }

    return list;
  }, [delayedFleet, reports, rescheduledIds]);

  const suggestionByReportId = useMemo(() => {
    const map = new Map<
      string,
      { unit: FleetUnit; suggestedSlot: string; reason: string }
    >();
    for (const item of smartSuggestions) {
      map.set(item.report.id, {
        unit: item.unit,
        suggestedSlot: item.suggestedSlot,
        reason: item.reason,
      });
    }
    return map;
  }, [smartSuggestions]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reporterName.trim() || !zoneAddress.trim() || weightKg <= 0) {
      setFormMsg('Mohon lengkapi nama pelapor, alamat zona, dan berat limbah valid.');
      return;
    }
    setSubmitting(true);
    setFormMsg(null);
    try {
      await onCreateReport({
        reporterName: reporterName.trim().slice(0, BLUEPRINT_LIMITS.reporterNameMax),
        sourceType,
        category,
        weightKg: Number(weightKg),
        zoneAddress: zoneAddress.trim().slice(0, BLUEPRINT_LIMITS.zoneAddressMax),
        scheduledSlot: scheduledSlot.slice(0, BLUEPRINT_LIMITS.scheduledSlotMax),
      });
      setFormMsg(
        `Laporan tercatat (+${Math.round(weightKg * 15)} MaggoPoints). Kurir menerima notifikasi jadwal ${scheduledSlot}.`
      );
    } catch (err) {
      setFormMsg(err instanceof Error ? err.message : 'Gagal mengirim laporan.');
    } finally {
      setSubmitting(false);
    }
  }

  async function applySingleReschedule(report: WasteReport, nextSlot: string) {
    setReschedulingId(report.id);
    try {
      await onRescheduleReport(report, nextSlot);
      setRescheduledIds((prev) => ({ ...prev, [report.id]: nextSlot }));
    } finally {
      setReschedulingId(null);
    }
  }

  async function applyAllReschedules() {
    if (smartSuggestions.length === 0) return;
    setReschedulingId('ALL');
    try {
      await onRescheduleAllDelayed(
        smartSuggestions.map((s) => ({ report: s.report, nextSlot: s.suggestedSlot }))
      );
      setRescheduledIds((prev) => {
        const next = { ...prev };
        for (const s of smartSuggestions) {
          next[s.report.id] = s.suggestedSlot;
        }
        return next;
      });
    } finally {
      setReschedulingId(null);
    }
  }

  return (
    <div className="space-y-8">
      {/* Reporting Form + TamanKuliner Visual */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                Pelaporan Sisa Dapur Rumah Tangga &amp; TamanKuliner
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Pilah limbah organik untuk penjemputan kurir GPS dan raih +15 MaggoPoints per kg
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setSourceType('rumah_tangga');
                  setReporterName('Warga Klaster Islamicity');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  sourceType === 'rumah_tangga'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Rumah Tangga
              </button>
              <button
                type="button"
                onClick={() => {
                  setSourceType('tamankuliner');
                  setReporterName('TamanKuliner Islamicity — Gerai 12');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  sourceType === 'tamankuliner'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                TamanKuliner
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Nama Rumah Tangga / Gerai Kuliner
              </span>
              <input
                type="text"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                required
                maxLength={80}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Jenis Sisa Organik Terpilah
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as WasteCategory)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Estimasi Berat (kg)
              </span>
              <input
                type="number"
                min={0.5}
                max={10000}
                step="0.5"
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                required
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono tabular-nums"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Jadwal Penjemputan Otomatis
              </span>
              <select
                value={scheduledSlot}
                onChange={(e) => setScheduledSlot(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {PICKUP_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </label>

            {formDelayUnit && (
              <div className="sm:col-span-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-900/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                <p className="text-amber-900 dark:text-amber-200">
                  <strong>Smart Reschedule:</strong> {formDelayUnit.name} sedang terlambat (+
                  {formDelayUnit.delayMinutes ?? 25} mnt). Disarankan pilih slot{' '}
                  <strong>{getSmartRescheduleSlot(scheduledSlot)}</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => setScheduledSlot(getSmartRescheduleSlot(scheduledSlot))}
                  className="px-3 py-1.5 font-semibold rounded-lg bg-amber-700 text-white hover:bg-amber-800 whitespace-nowrap shrink-0"
                >
                  Pakai Slot Saran
                </button>
              </div>
            )}

            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Alamat Titik Jemput GPS
              </span>
              <input
                type="text"
                value={zoneAddress}
                onChange={(e) => setZoneAddress(e.target.value)}
                required
                maxLength={140}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          {formMsg && (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {formMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              Estimasi Poin: +{Math.round(Math.max(0, weightKg) * 15)} pts · Pengurangan CO₂e:{' '}
              {(Math.max(0, weightKg) * 1.9).toFixed(1)} kg
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-semibold rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 min-h-[44px]"
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? 'Mengirim...' : 'Jadwalkan Penjemputan'}
            </button>
          </div>
        </form>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col">
          <div className="relative h-52 sm:h-60 overflow-hidden">
            <img
              src="/src/assets/images/tamankuliner_organic_sorting_1796708900824.jpg"
              alt="Stasiun pemilahan sisa dapur organik di TamanKuliner Islamicity"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent flex flex-col justify-end p-4 text-white">
              <p className="text-xs text-emerald-300">Pemilahan Sumber Aktif</p>
              <p className="text-sm font-semibold">Rumah Tangga &amp; Mitra TamanKuliner</p>
            </div>
          </div>

          <div className="p-5 grid grid-cols-2 gap-4 flex-1 items-center">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Setoran Rumah Tangga</p>
              <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                {householdTotal.toFixed(1)} kg
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Setoran TamanKuliner</p>
              <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                {culinaryTotal.toFixed(1)} kg
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Google Maps Fleet & GPS Routing */}
      <FleetMapView
        reports={reports}
        fleet={fleet}
        liveTracking={liveTracking}
        onToggleLiveTracking={onToggleLiveTracking}
        onDispatchCourierAlert={onDispatchCourierAlert}
      />

      {/* Smart Reschedule Engine Panel */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-amber-600" />
              Smart Reschedule Penjemputan Otomatis
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mendeteksi keterlambatan kurir pada rute aktif dan menyarankan slot waktu penjemputan
              berikutnya secara real-time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {fleet.map((unit) => {
              const isDelayed = (unit.delayMinutes ?? 0) >= 15 || unit.etaMinutes >= 25;
              return (
                <button
                  key={unit.id}
                  type="button"
                  onClick={() => onToggleFleetDelay(unit.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                    isDelayed
                      ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  {unit.name}:{' '}
                  {isDelayed ? `Terlambat +${unit.delayMinutes ?? 25}m (Pulihkan)` : 'Simulasi Delay'}
                </button>
              );
            })}
          </div>
        </div>

        {smartSuggestions.length > 0 ? (
          <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-medium text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {smartSuggestions.length} jadwal penjemputan terdampak keterlambatan rute kurir
              </p>
              <button
                type="button"
                disabled={reschedulingId === 'ALL'}
                onClick={() => void applyAllReschedules()}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-amber-700 text-white hover:bg-amber-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                {reschedulingId === 'ALL'
                  ? 'Menjadwalkan Ulang...'
                  : `Terapkan Semua Saran (${smartSuggestions.length})`}
              </button>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {smartSuggestions.map(({ report, unit, suggestedSlot, reason }) => (
                <div
                  key={report.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {report.reporterName} ·{' '}
                      <span className="font-mono text-amber-700 dark:text-amber-400">
                        {unit.name} (+{unit.delayMinutes ?? 25} mnt)
                      </span>
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {reason} · Slot saat ini: <strong>{report.scheduledSlot}</strong> → Saran
                      baru: <strong className="text-emerald-700 dark:text-emerald-400">{suggestedSlot}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={reschedulingId === report.id || reschedulingId === 'ALL'}
                    onClick={() => void applySingleReschedule(report, suggestedSlot)}
                    className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                  >
                    {reschedulingId === report.id
                      ? 'Memproses...'
                      : `Reschedule ke ${suggestedSlot}`}
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="border-t border-slate-200 dark:border-slate-800 pt-3 flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Semua rute kurir berjalan tepat waktu atau jadwal terdampak sudah disesuaikan ke slot
              berikutnya.
            </span>
          </div>
        )}
      </section>

      {/* Pickup Queue & Status Tracking Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Antrean Penjemputan &amp; Status Pengiriman Real-Time
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Perbarui progres kurir untuk memicu notifikasi status otomatis ke pengguna layanan
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setFilterSource('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                filterSource === 'all'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Semua ({reports.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterSource('rumah_tangga')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                filterSource === 'rumah_tangga'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Rumah Tangga
            </button>
            <button
              type="button"
              onClick={() => setFilterSource('tamankuliner')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                filterSource === 'tamankuliner'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              TamanKuliner
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Sumber &amp; Lokasi</th>
                <th className="py-3 px-4 font-medium">Kategori &amp; Jadwal</th>
                <th className="py-3 px-4 font-medium text-right">Berat</th>
                <th className="py-3 px-4 font-medium text-right">Poin</th>
                <th className="py-3 px-4 font-medium">Status Pengiriman</th>
                <th className="py-3 px-4 font-medium text-right">Aksi Kurir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {filteredReports.map((rep) => {
                const isDone = rep.status === 'Diproses di Hub BSF';
                const currentIdx = STATUS_SEQUENCE.indexOf(rep.status);
                const nextLabel =
                  currentIdx >= 0 && currentIdx < STATUS_SEQUENCE.length - 1
                    ? STATUS_SEQUENCE[currentIdx + 1]
                    : null;
                const rowSuggestion = suggestionByReportId.get(rep.id);
                const wasRescheduled = rescheduledIds[rep.id] === rep.scheduledSlot;
                return (
                  <tr
                    key={rep.id}
                    className="hover:bg-stone-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {rep.reporterName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {rep.sourceType === 'tamankuliner' ? 'TamanKuliner' : 'Rumah Tangga'} ·{' '}
                        {rep.zoneAddress}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                        {rep.category}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 mt-0.5">
                        <CalendarClock className="w-3 h-3" />
                        {rep.scheduledSlot}
                      </p>
                      {wasRescheduled && (
                        <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 mt-0.5">
                          Dijadwalkan ulang via Smart Reschedule
                        </p>
                      )}
                      {rowSuggestion && (
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <span className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                            Rute terlambat · Saran: {rowSuggestion.suggestedSlot}
                          </span>
                          <button
                            type="button"
                            disabled={reschedulingId === rep.id}
                            onClick={() =>
                              void applySingleReschedule(rep, rowSuggestion.suggestedSlot)
                            }
                            className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                          >
                            Pindah Slot
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {rep.weightKg.toFixed(1)} kg
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                      +{rep.pointsEarned}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`text-xs font-semibold ${
                          isDone
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {rep.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {nextLabel ? (
                        <button
                          type="button"
                          onClick={() => void onAdvancePickupStatus(rep)}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          {nextLabel}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400 font-medium">Selesai</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

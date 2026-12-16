import React, { useState } from 'react';
import {
  Thermometer,
  Droplets,
  Wind,
  Plus,
  ArrowRight,
  Check,
  AlertTriangle,
  Wrench,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  evaluateBatchEnvironment,
  FeedLog,
  FeedType,
  IOT_ISSUE_TYPES,
  IOT_OPTIMAL_RANGES,
  IotIssueSeverity,
  IotTechnicalIssue,
  IotIssueType,
  MAGGOT_STAGES,
  MaggotBatch,
  MaggotStage,
} from '../types/maggocity';
import { FeedLogHistory } from './FeedLogHistory';

export function MaggotLifecyclePanel({
  batches,
  iotIssues,
  feedLogs,
  onCreateBatch,
  onAdvanceStage,
  onToggleWorkflow,
  onUpdateBatchTelemetry,
  onCreateIotIssue,
  onAdvanceIotIssueStatus,
  onAddFeedLog,
}: {
  batches: MaggotBatch[];
  iotIssues: IotTechnicalIssue[];
  feedLogs: FeedLog[];
  onCreateBatch: (input: {
    batchCode: string;
    stage: MaggotStage;
    hubName: string;
    trayCount: number;
    eggGrams: number;
    biomassKg: number;
    feedInputKg: number;
  }) => Promise<void>;
  onAdvanceStage: (batch: MaggotBatch) => Promise<void>;
  onToggleWorkflow: (batch: MaggotBatch) => Promise<void>;
  onUpdateBatchTelemetry: (
    batch: MaggotBatch,
    telemetry: { tempC: number; humidityPct: number; ammoniaPpm: number }
  ) => Promise<void>;
  onCreateIotIssue: (input: {
    batch: MaggotBatch;
    issueType: IotIssueType;
    severity: IotIssueSeverity;
    description: string;
  }) => Promise<void>;
  onAdvanceIotIssueStatus: (issue: IotTechnicalIssue) => Promise<void>;
  onAddFeedLog: (input: {
    batch: MaggotBatch;
    feedType: FeedType;
    quantityKg: number;
    biomassGainKg: number;
    notes: string;
  }) => Promise<void>;
}) {
  const [selectedStage, setSelectedStage] = useState<'Semua' | MaggotStage>('Semua');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [batchCode, setBatchCode] = useState('BSF-2026-F03');
  const [stage, setStage] = useState<MaggotStage>('Telur');
  const [hubName, setHubName] = useState('Hub Biokonversi Islamicity');
  const [trayCount, setTrayCount] = useState(40);
  const [eggGrams, setEggGrams] = useState(150);
  const [biomassKg, setBiomassKg] = useState(5);
  const [feedInputKg, setFeedInputKg] = useState(20);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Per-batch IoT Technical Issue Modal State
  const [issueTargetBatch, setIssueTargetBatch] = useState<MaggotBatch | null>(null);
  const [issueType, setIssueType] = useState<IotIssueType>('Sensor Suhu Drift');
  const [issueSeverity, setIssueSeverity] = useState<IotIssueSeverity>('Sedang');
  const [issueDescription, setIssueDescription] = useState('');
  const [issueSubmitting, setIssueSubmitting] = useState(false);
  const [issueError, setIssueError] = useState<string | null>(null);

  // Per-batch IoT Sensor Calibration / Telemetry Test Modal State
  const [telemetryTargetBatch, setTelemetryTargetBatch] = useState<MaggotBatch | null>(null);
  const [editTempC, setEditTempC] = useState(29.5);
  const [editHumidityPct, setEditHumidityPct] = useState(70);
  const [editAmmoniaPpm, setEditAmmoniaPpm] = useState(12);
  const [telemetrySubmitting, setTelemetrySubmitting] = useState(false);

  const filteredBatches =
    selectedStage === 'Semua'
      ? batches
      : batches.filter((b) => b.stage === selectedStage);

  const stageCounts: Record<string, number> = {};
  for (const s of MAGGOT_STAGES) {
    stageCounts[s] = batches.filter((b) => b.stage === s).length;
  }

  const outOfRangeBatches = batches.filter(
    (b) => !evaluateBatchEnvironment(b.tempC, b.humidityPct).isOptimal
  );
  const openIssuesCount = iotIssues.filter((i) => i.status !== 'Selesai').length;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanedCode = batchCode.trim().toUpperCase();
    if (
      cleanedCode.length < 3 ||
      cleanedCode.length > BLUEPRINT_LIMITS.batchCodeMax ||
      !BLUEPRINT_LIMITS.batchCodeRegex.test(cleanedCode)
    ) {
      setFormError('Kode batch hanya boleh huruf kapital, angka, dan tanda hubung (3-32 karakter).');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await onCreateBatch({
        batchCode: cleanedCode,
        stage,
        hubName: hubName.trim().slice(0, BLUEPRINT_LIMITS.hubNameMax),
        trayCount: Number(trayCount),
        eggGrams: Number(eggGrams),
        biomassKg: Number(biomassKg),
        feedInputKg: Number(feedInputKg),
      });
      setShowCreateForm(false);
      setBatchCode(`BSF-2026-N${Math.floor(10 + Math.random() * 89)}`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menambah batch baru.');
    } finally {
      setSubmitting(false);
    }
  }

  function openIssueModal(batch: MaggotBatch) {
    const env = evaluateBatchEnvironment(batch.tempC, batch.humidityPct);
    setIssueTargetBatch(batch);
    setIssueType(
      env.tempOutOfRange
        ? 'Sensor Suhu Drift'
        : env.humidityOutOfRange
          ? 'Sensor Kelembaban Error'
          : 'Kalibrasi Ulang Chamber'
    );
    setIssueSeverity(env.isOptimal ? 'Sedang' : 'Kritis');
    setIssueDescription(
      env.isOptimal
        ? ''
        : `Parameter lingkungan terdeteksi di luar rentang optimal (${env.summary}). Perlu inspeksi unit IoT.`
    );
    setIssueError(null);
  }

  async function handleIssueSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!issueTargetBatch) return;
    const cleanedDesc = issueDescription.trim();
    if (cleanedDesc.length < 3) {
      setIssueError('Mohon isi deskripsi kendala teknis minimal 3 karakter.');
      return;
    }
    setIssueSubmitting(true);
    setIssueError(null);
    try {
      await onCreateIotIssue({
        batch: issueTargetBatch,
        issueType,
        severity: issueSeverity,
        description: cleanedDesc.slice(0, BLUEPRINT_LIMITS.iotDescriptionMax),
      });
      setIssueTargetBatch(null);
      setIssueDescription('');
    } catch (err) {
      setIssueError(err instanceof Error ? err.message : 'Gagal mengirim laporan kendala IoT.');
    } finally {
      setIssueSubmitting(false);
    }
  }

  function openTelemetryModal(batch: MaggotBatch) {
    setTelemetryTargetBatch(batch);
    setEditTempC(batch.tempC);
    setEditHumidityPct(batch.humidityPct);
    setEditAmmoniaPpm(batch.ammoniaPpm);
  }

  async function handleTelemetrySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!telemetryTargetBatch) return;
    setTelemetrySubmitting(true);
    try {
      await onUpdateBatchTelemetry(telemetryTargetBatch, {
        tempC: Number(editTempC),
        humidityPct: Number(editHumidityPct),
        ammoniaPpm: Number(editAmmoniaPpm),
      });
      setTelemetryTargetBatch(null);
    } finally {
      setTelemetrySubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header + Macro Showcase */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                Inventaris Siklus Hidup Maggot BSF Real-Time
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                Pelacakan terpadu dari fase telur, baby maggot (5-DOL), larva dewasa, prepupa, pupa,
                hingga lalat BSF menetaskan telur kembali.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 min-h-[40px]"
            >
              <Plus className="w-4 h-4" />
              Tambah Batch Baru
            </button>
          </div>

          {/* 6-Stage Lifecycle Funnel */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 pt-2">
            {MAGGOT_STAGES.map((st, idx) => {
              const active = selectedStage === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSelectedStage(active ? 'Semua' : st)}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    active
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-stone-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-emerald-500'
                  }`}
                >
                  <p className={`text-[11px] font-mono ${active ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'}`}>
                    0{idx + 1}
                  </p>
                  <p className="text-xs font-semibold mt-0.5 truncate">{st}</p>
                  <p className="text-lg font-bold font-mono tabular-nums mt-1">
                    {stageCounts[st] ?? 0}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden relative min-h-[210px]">
          <img
            src="/src/assets/images/bsf_lifecycle_macro_1796708900812.jpg"
            alt="Larva Black Soldier Fly dalam biopond stainless steel dengan substrat organik"
            referrerPolicy="no-referrer"
            className="w-full h-full lg:h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent flex flex-col justify-end p-4 text-white">
            <p className="text-xs text-emerald-300">Pemantauan Sensor Chamber IoT</p>
            <p className="text-sm font-semibold">
              Optimal: {IOT_OPTIMAL_RANGES.tempMinC}–{IOT_OPTIMAL_RANGES.tempMaxC} °C · Kelembaban{' '}
              {IOT_OPTIMAL_RANGES.humidityMinPct}–{IOT_OPTIMAL_RANGES.humidityMaxPct}%
            </p>
          </div>
        </div>
      </div>

      {/* Automatic Environmental Out-of-Range Banner */}
      {outOfRangeBatches.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 mt-0.5 shrink-0" />
            <div className="text-xs space-y-0.5">
              <p className="font-semibold text-amber-900 dark:text-amber-200">
                Peringatan Otomatis Tim Maintenance Hub · {outOfRangeBatches.length} Batch Di Luar Rentang Optimal
              </p>
              <p className="text-amber-800 dark:text-amber-300">
                Batch terdampak:{' '}
                {outOfRangeBatches
                  .map(
                    (b) =>
                      `${b.batchCode} (${b.tempC}°C / ${b.humidityPct}%)`
                  )
                  .join(', ')}
                . Notifikasi maintenance dipicu otomatis saat suhu di luar {IOT_OPTIMAL_RANGES.tempMinC}–{IOT_OPTIMAL_RANGES.tempMaxC}°C atau kelembaban di luar {IOT_OPTIMAL_RANGES.humidityMinPct}–{IOT_OPTIMAL_RANGES.humidityMaxPct}%.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openIssueModal(outOfRangeBatches[0])}
            className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-amber-700 text-white hover:bg-amber-800 transition-colors whitespace-nowrap shrink-0"
          >
            Lapor Kendala {outOfRangeBatches[0].batchCode}
          </button>
        </div>
      )}

      {/* Create Batch Form */}
      {showCreateForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Registrasi Batch Biokonversi Baru
            </h3>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
            >
              Tutup
            </button>
          </div>

          {formError && (
            <p className="text-xs text-red-600 dark:text-red-400">{formError}</p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Kode Batch
              </span>
              <input
                type="text"
                value={batchCode}
                onChange={(e) => setBatchCode(e.target.value)}
                required
                maxLength={32}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Fase Siklus Awal
              </span>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as MaggotStage)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {MAGGOT_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Lokasi Hub Pengolahan
              </span>
              <input
                type="text"
                value={hubName}
                onChange={(e) => setHubName(e.target.value)}
                required
                maxLength={80}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Jumlah Biopond / Tray
              </span>
              <input
                type="number"
                min={1}
                max={5000}
                value={trayCount}
                onChange={(e) => setTrayCount(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Bobot Telur (gram)
              </span>
              <input
                type="number"
                min={0}
                max={50000}
                value={eggGrams}
                onChange={(e) => setEggGrams(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Biomassa Awal (kg)
              </span>
              <input
                type="number"
                min={0}
                step="0.1"
                value={biomassKg}
                onChange={(e) => setBiomassKg(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Alokasi Pakan Organik (kg)
              </span>
              <input
                type="number"
                min={0}
                step="0.5"
                value={feedInputKg}
                onChange={(e) => setFeedInputKg(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 text-xs font-semibold rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors min-h-[40px]"
              >
                {submitting ? 'Menyimpan...' : 'Simpan Batch'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Filter Bar + Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-slate-800 rounded-xl overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setSelectedStage('Semua')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                selectedStage === 'Semua'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              Semua Fase ({batches.length})
            </button>
            {MAGGOT_STAGES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setSelectedStage(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                  selectedStage === st
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Kode &amp; Hub</th>
                <th className="py-3 px-4 font-medium">Fase Siklus</th>
                <th className="py-3 px-4 font-medium text-right">Tray</th>
                <th className="py-3 px-4 font-medium text-right">Telur / Biomassa</th>
                <th className="py-3 px-4 font-medium">Telemetri Sensor IoT</th>
                <th className="py-3 px-4 font-medium text-right">Aksi &amp; Kendala IoT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {filteredBatches.map((batch) => {
                const nextIdx = (MAGGOT_STAGES.indexOf(batch.stage) + 1) % MAGGOT_STAGES.length;
                const nextStage = MAGGOT_STAGES[nextIdx];
                const envStatus = evaluateBatchEnvironment(batch.tempC, batch.humidityPct);
                return (
                  <tr
                    key={batch.id}
                    className="hover:bg-stone-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <p className="font-semibold font-mono text-slate-900 dark:text-slate-100">
                        {batch.batchCode}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {batch.hubName} · {batch.createdAtLabel ?? 'Aktif'}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        {batch.stage}
                      </span>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Berikutnya: {nextStage}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {batch.trayCount}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                      <p className="text-slate-900 dark:text-slate-100 font-semibold">
                        {batch.biomassKg.toFixed(1)} kg
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {batch.eggGrams} g telur · {batch.feedInputKg} kg pakan
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        <span
                          className={`inline-flex items-center gap-1 ${
                            envStatus.tempOutOfRange
                              ? 'text-red-700 dark:text-red-400 font-semibold'
                              : ''
                          }`}
                        >
                          <Thermometer className="w-3.5 h-3.5 text-amber-600" />
                          {batch.tempC}°C
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 ${
                            envStatus.humidityOutOfRange
                              ? 'text-amber-700 dark:text-amber-400 font-semibold'
                              : ''
                          }`}
                        >
                          <Droplets className="w-3.5 h-3.5 text-sky-600" />
                          {batch.humidityPct}%
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Wind className="w-3.5 h-3.5 text-slate-500" />
                          {batch.ammoniaPpm} ppm
                        </span>
                      </div>
                      <p
                        className={`text-[11px] mt-1 ${
                          envStatus.isOptimal
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400 font-medium'
                        }`}
                      >
                        {envStatus.isOptimal
                          ? 'Parameter Optimal'
                          : 'Di luar rentang optimal · Alert Maintenance Hub'}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex flex-wrap justify-end items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openTelemetryModal(batch)}
                          className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                        >
                          <SlidersHorizontal className="w-3 h-3" />
                          Kalibrasi IoT
                        </button>
                        <button
                          type="button"
                          onClick={() => openIssueModal(batch)}
                          className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 ${
                            envStatus.isOptimal
                              ? 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                              : 'border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/60'
                          }`}
                        >
                          <Wrench className="w-3 h-3" />
                          Lapor Kendala
                        </button>
                        <button
                          type="button"
                          onClick={() => void onToggleWorkflow(batch)}
                          className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 ${
                            batch.autoWorkflow
                              ? 'border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/40'
                              : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          <Check className="w-3 h-3" />
                          Auto {batch.autoWorkflow ? 'On' : 'Off'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onAdvanceStage(batch)}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                        >
                          Lanjut Fase
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* IoT Technical Issues & Automatic Maintenance Hub Log */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Wrench className="w-4 h-4 text-amber-600" />
              Laporan Kendala Teknis IoT &amp; Notifikasi Tim Maintenance Hub
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {openIssuesCount} kendala aktif · Pelaporan manual per batch dan deteksi otomatis
              parameter lingkungan di luar {IOT_OPTIMAL_RANGES.tempMinC}–{IOT_OPTIMAL_RANGES.tempMaxC}°C atau {IOT_OPTIMAL_RANGES.humidityMinPct}–{IOT_OPTIMAL_RANGES.humidityMaxPct}%
            </p>
          </div>
          {batches.length > 0 && (
            <button
              type="button"
              onClick={() => openIssueModal(outOfRangeBatches[0] ?? batches[0])}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              + Buat Laporan Kendala IoT
            </button>
          )}
        </div>

        {iotIssues.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-4 border-t border-slate-200 dark:border-slate-800">
            Seluruh sensor IoT chamber beroperasi normal tanpa kendala teknis.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {iotIssues.map((issue) => (
              <div
                key={issue.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {issue.batchCode}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {issue.issueType}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span
                      className={`font-semibold ${
                        issue.severity === 'Kritis'
                          ? 'text-red-700 dark:text-red-400'
                          : issue.severity === 'Sedang'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Prioritas {issue.severity}
                    </span>
                    {issue.outOfRangeTriggered && (
                      <>
                        <span className="text-slate-400">·</span>
                        <span className="text-amber-700 dark:text-amber-400 font-medium">
                          Pemicu Otomatis Parameter Ekstrem
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {issue.description}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {issue.hubName} · Suhu {issue.tempC}°C · Kelembaban {issue.humidityPct}% ·
                    Penerima: {issue.notifiedTeam} · {issue.createdAtLabel ?? 'Baru saja'}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`text-xs font-semibold ${
                      issue.status === 'Selesai'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : issue.status === 'Ditangani Teknisi'
                          ? 'text-sky-700 dark:text-sky-400'
                          : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {issue.status}
                  </span>
                  {issue.status !== 'Selesai' && (
                    <button
                      type="button"
                      onClick={() => void onAdvanceIotIssueStatus(issue)}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      {issue.status === 'Dilaporkan' ? 'Tangani Teknisi' : 'Tandai Selesai'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* FeedLogHistory: Organic Feed Logging & Bioconversion Efficiency Bar Chart */}
      <FeedLogHistory
        batches={batches}
        feedLogs={feedLogs}
        onAddFeedLog={onAddFeedLog}
      />

      {/* Modal: Report Technical IoT Issue for a Batch */}
      {issueTargetBatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Lapor Kendala Teknis IoT ${issueTargetBatch.batchCode}`}
            className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Lapor Kendala Teknis IoT · {issueTargetBatch.batchCode}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {issueTargetBatch.hubName} · Suhu {issueTargetBatch.tempC}°C · Kelembaban{' '}
                  {issueTargetBatch.humidityPct}%
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIssueTargetBatch(null)}
                aria-label="Tutup form kendala IoT"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!evaluateBatchEnvironment(
              issueTargetBatch.tempC,
              issueTargetBatch.humidityPct
            ).isOptimal && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300">
                Parameter chamber berada di luar rentang optimal ({IOT_OPTIMAL_RANGES.tempMinC}–
                {IOT_OPTIMAL_RANGES.tempMaxC}°C / {IOT_OPTIMAL_RANGES.humidityMinPct}–
                {IOT_OPTIMAL_RANGES.humidityMaxPct}%). Notifikasi prioritas otomatis dikirim ke
                Tim Maintenance Hub.
              </div>
            )}

            <form onSubmit={handleIssueSubmit} className="space-y-4">
              {issueError && (
                <p className="text-xs text-red-600 dark:text-red-400">{issueError}</p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Jenis Kendala IoT
                  </span>
                  <select
                    value={issueType}
                    onChange={(e) => setIssueType(e.target.value as IotIssueType)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    {IOT_ISSUE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Tingkat Prioritas
                  </span>
                  <select
                    value={issueSeverity}
                    onChange={(e) => setIssueSeverity(e.target.value as IotIssueSeverity)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Rendah">Rendah</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Kritis">Kritis</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Deskripsi Kendala Teknis untuk Tim Maintenance Hub
                </span>
                <textarea
                  rows={3}
                  required
                  maxLength={BLUEPRINT_LIMITS.iotDescriptionMax}
                  value={issueDescription}
                  onChange={(e) => setIssueDescription(e.target.value)}
                  placeholder="Contoh: Pembacaan sensor DHT22 melonjak tidak stabil atau pompa misting tidak merespons."
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </label>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIssueTargetBatch(null)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={issueSubmitting}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-amber-700 text-white hover:bg-amber-800 disabled:opacity-60"
                >
                  {issueSubmitting ? 'Mengirim...' : 'Kirim ke Tim Maintenance Hub'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Update / Test IoT Telemetry Readings (auto-triggers Maintenance Hub alert when out-of-range) */}
      {telemetryTargetBatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Kalibrasi & Uji Sensor IoT ${telemetryTargetBatch.batchCode}`}
            className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Kalibrasi &amp; Uji Sensor IoT · {telemetryTargetBatch.batchCode}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Rentang optimal: {IOT_OPTIMAL_RANGES.tempMinC}–{IOT_OPTIMAL_RANGES.tempMaxC}°C ·
                  Kelembaban {IOT_OPTIMAL_RANGES.humidityMinPct}–{IOT_OPTIMAL_RANGES.humidityMaxPct}%
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTelemetryTargetBatch(null)}
                aria-label="Tutup kalibrasi sensor"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditTempC(34.2);
                  setEditHumidityPct(70);
                }}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40"
              >
                Simulasi Suhu Panas (34.2°C)
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditTempC(29.2);
                  setEditHumidityPct(52);
                }}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40"
              >
                Simulasi Kelembaban Kering (52%)
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditTempC(29.5);
                  setEditHumidityPct(70);
                  setEditAmmoniaPpm(10);
                }}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
              >
                Kembalikan Optimal
              </button>
            </div>

            <form onSubmit={handleTelemetrySubmit} className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Suhu (°C)
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    min={10}
                    max={55}
                    value={editTempC}
                    onChange={(e) => setEditTempC(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Kelembaban (%)
                  </span>
                  <input
                    type="number"
                    step="1"
                    min={10}
                    max={100}
                    value={editHumidityPct}
                    onChange={(e) => setEditHumidityPct(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    NH₃ (ppm)
                  </span>
                  <input
                    type="number"
                    step="1"
                    min={0}
                    max={200}
                    value={editAmmoniaPpm}
                    onChange={(e) => setEditAmmoniaPpm(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </label>
              </div>

              {!evaluateBatchEnvironment(editTempC, editHumidityPct).isOptimal && (
                <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-xl p-3">
                  Nilai di luar rentang optimal! Menyimpan pembacaan ini akan otomatis mengirim
                  notifikasi alert &amp; tiket maintenance ke Tim Maintenance Hub.
                </p>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTelemetryTargetBatch(null)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={telemetrySubmitting}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {telemetrySubmitting ? 'Menyimpan...' : 'Simpan Telemetri Sensor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

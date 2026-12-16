import { useMemo, useState } from 'react';
import { Download, FileDown, Layers, MapPin, Printer, ShieldCheck, Target } from 'lucide-react';
import { jsPDF } from 'jspdf';
import {
  Bar,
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
  MONTHLY_ENVIRONMENTAL_SERIES,
  WasteReport,
} from '../types/maggocity';
import { generateCsrSdgAuditPdf } from '../utils/csrSdgPdfReport';

type HubRegionFilter = 'ALL' | 'Islamicity' | 'TamanKuliner' | 'Serpong';

const HUB_REGIONS: Array<{
  key: HubRegionFilter;
  label: string;
  subLabel: string;
  householdShare: number;
  culinaryShare: number;
  wasteFactor: number;
}> = [
  {
    key: 'ALL',
    label: 'Semua Wilayah',
    subLabel: 'Gabungan seluruh Hub BSF',
    householdShare: 1,
    culinaryShare: 1,
    wasteFactor: 1,
  },
  {
    key: 'Islamicity',
    label: 'Islamicity',
    subLabel: 'Hub Biokonversi & Klaster',
    householdShare: 0.72,
    culinaryShare: 0.22,
    wasteFactor: 0.38,
  },
  {
    key: 'TamanKuliner',
    label: 'TamanKuliner',
    subLabel: 'Sentra Organik & Kuliner',
    householdShare: 0.14,
    culinaryShare: 0.62,
    wasteFactor: 0.46,
  },
  {
    key: 'Serpong',
    label: 'Serpong',
    subLabel: 'Koridor Serpong & Insektarium',
    householdShare: 0.14,
    culinaryShare: 0.16,
    wasteFactor: 0.16,
  },
];

function matchRegionText(text: string, region: HubRegionFilter): boolean {
  if (region === 'ALL') return true;
  const lower = text.toLowerCase();
  if (region === 'Islamicity') {
    return (
      (lower.includes('islamicity') || lower.includes('melati')) &&
      !lower.includes('tamankuliner')
    );
  }
  if (region === 'TamanKuliner') {
    return lower.includes('tamankuliner') || lower.includes('kuliner') || lower.includes('kopi');
  }
  return (
    lower.includes('serpong') ||
    lower.includes('insektarium') ||
    lower.includes('oviposisi')
  );
}

export function ImpactMonthlyReport({
  reports,
  batches,
  feedLogs = [],
  totalWasteManagedKg,
  userDisplayName,
}: {
  reports: WasteReport[];
  batches: MaggotBatch[];
  feedLogs?: FeedLog[];
  totalWasteManagedKg: number;
  userDisplayName: string;
}) {
  const [regionFilter, setRegionFilter] = useState<HubRegionFilter>('ALL');
  const [sdgChartMetric, setSdgChartMetric] = useState<'maggot' | 'co2'>('maggot');
  const [feedTrendView, setFeedTrendView] = useState<'monthly' | 'batches'>('monthly');
  const [pdfFeedback, setPdfFeedback] = useState<string | null>(null);

  const activeRegionConfig =
    HUB_REGIONS.find((r) => r.key === regionFilter) ?? HUB_REGIONS[0];

  const scopedBatches = useMemo(() => {
    if (regionFilter === 'ALL') return batches;
    return batches.filter((b) => matchRegionText(b.hubName, regionFilter));
  }, [batches, regionFilter]);

  const scopedReports = useMemo(() => {
    if (regionFilter === 'ALL') return reports;
    return reports.filter((r) => {
      if (regionFilter === 'TamanKuliner' && r.sourceType === 'tamankuliner') return true;
      return matchRegionText(`${r.reporterName} ${r.zoneAddress}`, regionFilter);
    });
  }, [reports, regionFilter]);

  const scopedFeedLogs = useMemo(() => {
    if (regionFilter === 'ALL') return feedLogs;
    const batchCodes = new Set(scopedBatches.map((b) => b.batchCode));
    return feedLogs.filter(
      (log) => batchCodes.has(log.batchCode) || matchRegionText(log.hubName, regionFilter)
    );
  }, [feedLogs, scopedBatches, regionFilter]);

  const scopedMonthlySeries = useMemo(() => {
    return MONTHLY_ENVIRONMENTAL_SERIES.map((item) => {
      const householdKg = Math.round(item.householdKg * activeRegionConfig.householdShare);
      const culinaryKg = Math.round(item.culinaryKg * activeRegionConfig.culinaryShare);
      const co2Kg = Math.round((householdKg + culinaryKg) * 1.9);
      return {
        month: item.month,
        householdKg,
        culinaryKg,
        co2Kg,
      };
    });
  }, [activeRegionConfig]);

  const personalReportsKg = scopedReports.reduce((acc, r) => acc + r.weightKg, 0);
  const scopedBaseWasteKg = Number(
    (totalWasteManagedKg * activeRegionConfig.wasteFactor).toFixed(1)
  );
  const currentMonthTotalKg = Math.max(scopedBaseWasteKg, personalReportsKg);
  const co2PreventedKg = currentMonthTotalKg * 1.9;
  const proteinFeedProducedKg = currentMonthTotalKg * 0.19;
  const kasgotProducedKg = currentMonthTotalKg * 0.31;
  const currentLiveBiomassKg = scopedBatches.reduce((a, b) => a + b.biomassKg, 0);

  const maggotVsSdgHistory = useMemo(() => {
    const baseSdgMaggotTargets = [310, 345, 385, 445, 510, 580];
    const baseSdgCo2Targets = [3000, 3400, 3900, 4500, 5200, 5950];
    return scopedMonthlySeries.map((item, idx) => {
      const totalWaste = item.householdKg + item.culinaryKg;
      const isLatest = idx === scopedMonthlySeries.length - 1;
      const maggotProdKg = Math.round(
        totalWaste * 0.19 + (isLatest ? currentLiveBiomassKg * 0.08 : 0)
      );
      const sdgMaggotTargetKg = Math.max(
        40,
        Math.round((baseSdgMaggotTargets[idx] ?? 550) * activeRegionConfig.wasteFactor)
      );
      const sdgCo2TargetKg = Math.max(
        350,
        Math.round((baseSdgCo2Targets[idx] ?? 5500) * activeRegionConfig.wasteFactor)
      );
      const attainmentPct = Math.round((maggotProdKg / sdgMaggotTargetKg) * 100);
      return {
        month: item.month,
        maggotProdKg,
        sdgMaggotTargetKg,
        co2PreventedKg: item.co2Kg,
        sdgCo2TargetKg,
        attainmentPct,
      };
    });
  }, [scopedMonthlySeries, currentLiveBiomassKg, activeRegionConfig.wasteFactor]);

  const totalMaggotHistoryKg = maggotVsSdgHistory.reduce((acc, r) => acc + r.maggotProdKg, 0);
  const totalMaggotTargetKg = maggotVsSdgHistory.reduce((acc, r) => acc + r.sdgMaggotTargetKg, 0);
  const overallMaggotSdgPct = Math.round(
    (totalMaggotHistoryKg / Math.max(1, totalMaggotTargetKg)) * 100
  );

  const sdgGoalsProgress = useMemo(() => {
    const totalCo2History = maggotVsSdgHistory.reduce((acc, r) => acc + r.co2PreventedKg, 0);
    const totalCo2Target = maggotVsSdgHistory.reduce((acc, r) => acc + r.sdgCo2TargetKg, 0);
    const regionWasteTarget = Math.round(13500 * activeRegionConfig.wasteFactor);
    const regionActualWaste = Math.round(
      currentMonthTotalKg + 13175 * activeRegionConfig.wasteFactor
    );
    return [
      {
        code: 'SDG 2',
        title: 'Ketahanan Pangan · Produksi Protein Maggot',
        actualLabel: `${totalMaggotHistoryKg.toLocaleString('id-ID')} kg`,
        targetLabel: `${totalMaggotTargetKg.toLocaleString('id-ID')} kg`,
        pct: overallMaggotSdgPct,
      },
      {
        code: 'SDG 12',
        title: 'Konsumsi & Produksi Bertanggung Jawab',
        actualLabel: `${regionActualWaste.toLocaleString('id-ID')} kg`,
        targetLabel: `${regionWasteTarget.toLocaleString('id-ID')} kg`,
        pct: Math.min(125, Math.round((regionActualWaste / Math.max(1, regionWasteTarget)) * 100)),
      },
      {
        code: 'SDG 13',
        title: 'Penanganan Perubahan Iklim · Reduksi CO₂e',
        actualLabel: `${totalCo2History.toLocaleString('id-ID')} kg`,
        targetLabel: `${totalCo2Target.toLocaleString('id-ID')} kg`,
        pct: Math.round((totalCo2History / Math.max(1, totalCo2Target)) * 100),
      },
    ];
  }, [
    maggotVsSdgHistory,
    totalMaggotHistoryKg,
    totalMaggotTargetKg,
    overallMaggotSdgPct,
    currentMonthTotalKg,
    activeRegionConfig.wasteFactor,
  ]);

  const maxMonthlyKg = Math.max(
    1,
    ...scopedMonthlySeries.map((m) => m.householdKg + m.culinaryKg)
  );

  const batchFeedDistribution = useMemo(() => {
    const feedingBatches = scopedBatches.filter(
      (b) =>
        b.feedInputKg > 0 ||
        b.stage === 'Telur' ||
        b.stage === 'Baby Maggot' ||
        b.stage === 'Larva Dewasa' ||
        b.stage === 'Prepupa'
    );
    const totalFeedAll = feedingBatches.reduce((sum, b) => sum + b.feedInputKg, 0);

    return feedingBatches.map((batch) => {
      const batchLogs = scopedFeedLogs.filter(
        (log) => log.batchId === batch.id || log.batchCode === batch.batchCode
      );
      const conversionPct =
        batch.feedInputKg > 0
          ? Number(((batch.biomassKg / batch.feedInputKg) * 100).toFixed(1))
          : 0;
      const avgLogEfficiency =
        batchLogs.length > 0
          ? Number(
              (
                batchLogs.reduce((acc, log) => acc + log.conversionEfficiencyPct, 0) /
                batchLogs.length
              ).toFixed(1)
            )
          : conversionPct;
      const distributionSharePct =
        totalFeedAll > 0 ? Number(((batch.feedInputKg / totalFeedAll) * 100).toFixed(1)) : 0;
      const optimalTemp = batch.tempC >= 28 && batch.tempC <= 31;
      const optimalHumidity = batch.humidityPct >= 65 && batch.humidityPct <= 75;
      const distributionEfficiencyPct = Number(
        Math.min(
          98.5,
          Math.max(
            68,
            74 +
              conversionPct * 0.72 +
              (optimalTemp ? 3.2 : -2.5) +
              (optimalHumidity ? 2.4 : -2.0)
          )
        ).toFixed(1)
      );

      return {
        id: batch.id,
        batchCode: batch.batchCode,
        stage: batch.stage,
        hubName: batch.hubName,
        feedInputKg: Number(batch.feedInputKg.toFixed(1)),
        biomassKg: Number(batch.biomassKg.toFixed(1)),
        conversionPct,
        avgLogEfficiency,
        distributionSharePct,
        distributionEfficiencyPct,
        logCount: batchLogs.length,
      };
    });
  }, [scopedBatches, scopedFeedLogs]);

  const monthlyFeedTrendSeries = useMemo(() => {
    const stageSums = scopedBatches.reduce(
      (acc, batch) => {
        if (batch.stage === 'Telur' || batch.stage === 'Baby Maggot') {
          acc.telurBaby += batch.feedInputKg;
        } else if (batch.stage === 'Larva Dewasa') {
          acc.larvaDewasa += batch.feedInputKg;
        } else if (batch.stage === 'Prepupa') {
          acc.prepupa += batch.feedInputKg;
        } else {
          acc.prepupa += batch.feedInputKg;
        }
        return acc;
      },
      { telurBaby: 0, larvaDewasa: 0, prepupa: 0 }
    );

    const liveBatchTotal = Math.max(
      1,
      stageSums.telurBaby + stageSums.larvaDewasa + stageSums.prepupa
    );
    const liveTelurRatio = stageSums.telurBaby / liveBatchTotal;
    const liveLarvaRatio = stageSums.larvaDewasa / liveBatchTotal;
    const livePrepupaRatio = Math.max(0.05, 1 - liveTelurRatio - liveLarvaRatio);

    const avgBatchEff =
      batchFeedDistribution.length > 0
        ? batchFeedDistribution.reduce((s, b) => s + b.distributionEfficiencyPct, 0) /
          batchFeedDistribution.length
        : 91.5;

    const historicalUtilization = [0.78, 0.81, 0.84, 0.87, 0.9, 0.92];
    const historicalEfficiency = [83.4, 85.8, 87.9, 89.6, 91.5, Number(avgBatchEff.toFixed(1))];

    return scopedMonthlySeries.map((item, idx) => {
      const isLatest = idx === scopedMonthlySeries.length - 1;
      const organicWasteTotal = item.householdKg + item.culinaryKg;

      if (isLatest) {
        const currentFeedTotal = Math.max(
          Math.round(organicWasteTotal * (historicalUtilization[idx] ?? 0.92)),
          Math.round(stageSums.telurBaby + stageSums.larvaDewasa + stageSums.prepupa)
        );
        const telurBabyKg = Math.round(currentFeedTotal * liveTelurRatio);
        const larvaDewasaKg = Math.round(currentFeedTotal * liveLarvaRatio);
        const prepupaKg = Math.max(0, currentFeedTotal - telurBabyKg - larvaDewasaKg);
        return {
          month: item.month,
          telurBabyKg,
          larvaDewasaKg,
          prepupaKg,
          totalFeedKg: telurBabyKg + larvaDewasaKg + prepupaKg,
          distributionEfficiencyPct: historicalEfficiency[idx] ?? 93.0,
        };
      }

      const feedTotal = Math.round(organicWasteTotal * (historicalUtilization[idx] ?? 0.84));
      const telurShare = 0.14 + (idx % 2) * 0.01;
      const larvaShare = 0.59 + idx * 0.006;
      const telurBabyKg = Math.round(feedTotal * telurShare);
      const larvaDewasaKg = Math.round(feedTotal * larvaShare);
      const prepupaKg = Math.max(0, feedTotal - telurBabyKg - larvaDewasaKg);
      void livePrepupaRatio;

      return {
        month: item.month,
        telurBabyKg,
        larvaDewasaKg,
        prepupaKg,
        totalFeedKg: telurBabyKg + larvaDewasaKg + prepupaKg,
        distributionEfficiencyPct: historicalEfficiency[idx] ?? 88.0,
      };
    });
  }, [scopedBatches, scopedMonthlySeries, batchFeedDistribution]);

  const latestMonthFeed =
    monthlyFeedTrendSeries[monthlyFeedTrendSeries.length - 1] ?? {
      totalFeedKg: 0,
      distributionEfficiencyPct: 0,
    };
  const totalSixMonthFeedKg = monthlyFeedTrendSeries.reduce((s, m) => s + m.totalFeedKg, 0);
  const avgSixMonthFeedEff =
    monthlyFeedTrendSeries.length > 0
      ? monthlyFeedTrendSeries.reduce((s, m) => s + m.distributionEfficiencyPct, 0) /
        monthlyFeedTrendSeries.length
      : 0;
  const topEfficientBatch = useMemo(() => {
    if (batchFeedDistribution.length === 0) return null;
    return [...batchFeedDistribution].sort(
      (a, b) => b.distributionEfficiencyPct - a.distributionEfficiencyPct
    )[0];
  }, [batchFeedDistribution]);

  function escapeCsvCell(value: string | number): string {
    const str = String(value ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function downloadCsvReport() {
    const exportedAt = new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

    const rows: Array<Array<string | number>> = [
      ['MAGGOCITY - EKSPOR DATA LAPORAN BULANAN & ANALITIK SDGs'],
      [
        'Akun Pelapor',
        userDisplayName,
        'Wilayah Hub BSF',
        activeRegionConfig.label,
        'Tanggal Ekspor',
        exportedAt,
      ],
      [
        'Total Sampah Dikelola (kg)',
        currentMonthTotalKg.toFixed(1),
        'Reduksi CO2e (kg)',
        co2PreventedKg.toFixed(1),
        'Pakan Maggot (kg)',
        proteinFeedProducedKg.toFixed(1),
        'Pupuk Kasgot (kg)',
        kasgotProducedKg.toFixed(1),
      ],
      [],
      ['BAGIAN 1: TREN BULANAN LIMBAH, PAKAN, PRODUKSI MAGGOT & SDGs'],
      [
        'Bulan',
        'Rumah Tangga (kg)',
        'TamanKuliner (kg)',
        'Total Limbah (kg)',
        'Pakan Terdistribusi (kg)',
        'Efisiensi Distribusi Pakan (%)',
        'Produksi Maggot Aktual (kg)',
        'Target SDG Maggot (kg)',
        'Reduksi CO2e Aktual (kg)',
        'Target SDG CO2e (kg)',
      ],
      ...scopedMonthlySeries.map((m, idx) => {
        const totalWaste = m.householdKg + m.culinaryKg;
        const feedRow = monthlyFeedTrendSeries[idx];
        const sdgRow = maggotVsSdgHistory[idx];
        return [
          m.month,
          m.householdKg,
          m.culinaryKg,
          totalWaste,
          feedRow?.totalFeedKg ?? 0,
          feedRow?.distributionEfficiencyPct ?? 0,
          sdgRow?.maggotProdKg ?? 0,
          sdgRow?.sdgMaggotTargetKg ?? 0,
          m.co2Kg,
          sdgRow?.sdgCo2TargetKg ?? 0,
        ];
      }),
      [],
      ['BAGIAN 2: EFISIENSI DISTRIBUSI PAKAN PER BATCH MAGGOT'],
      [
        'Kode Batch',
        'Fase Siklus',
        'Lokasi Hub',
        'Pakan Tersalurkan (kg)',
        'Biomassa (kg)',
        'Konversi Pakan (%)',
        'Efisiensi Distribusi (%)',
        'Porsi Distribusi (%)',
      ],
      ...batchFeedDistribution.map((b) => [
        b.batchCode,
        b.stage,
        b.hubName,
        b.feedInputKg,
        b.biomassKg,
        b.conversionPct,
        b.distributionEfficiencyPct,
        b.distributionSharePct,
      ]),
      [],
      ['BAGIAN 3: RINCIAN SETORAN & PENJEMPUTAN TERKINI'],
      ['Sumber Setoran', 'Kategori', 'Berat (kg)', 'Slot Jadwal', 'Status'],
      ...scopedReports.map((r) => [
        r.reporterName,
        r.category,
        r.weightKg.toFixed(1),
        r.scheduledSlot,
        r.status,
      ]),
      [],
      ['BAGIAN 4: PROGRES PILAR SDGs'],
      ['Pilar', 'Deskripsi Indikator', 'Realisasi', 'Target SDGs', 'Capaian (%)'],
      ...sdgGoalsProgress.map((g) => [
        g.code,
        g.title,
        g.actualLabel,
        g.targetLabel,
        `${g.pct}%`,
      ]),
    ];

    const csvContent =
      '\uFEFF' + rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeSlug = userDisplayName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    link.href = url;
    link.download = `data-laporan-bulanan-maggocity-${safeSlug || 'mitra'}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setPdfFeedback(
      `Data laporan bulanan (${rows.length} baris metrik, batch, dan SDGs) berhasil diekspor ke CSV siap olah spreadsheet.`
    );
  }

  function downloadPdfReport() {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 16;
    const contentWidth = pageWidth - margin * 2;
    const printedAt = new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

    // Header band
    doc.setFillColor(4, 120, 87);
    doc.rect(0, 0, pageWidth, 34, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('MaggoCity', margin, 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text('Laporan Bulanan Kontribusi Lingkungan & Biokonversi Sirkular (SDGs)', margin, 21);
    doc.setFontSize(8.5);
    doc.text(
      `Akun: ${userDisplayName}  |  Wilayah: ${activeRegionConfig.label}  |  Cetak: ${printedAt}`,
      margin,
      28
    );

    // Executive KPI summary cards
    let y = 44;
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Ringkasan Kinerja Bulan Berjalan', margin, y);
    y += 5;

    const kpis = [
      { label: 'Total Sampah Dikelola', value: `${currentMonthTotalKg.toFixed(1)} kg`, sub: 'SDG 12' },
      { label: 'Reduksi Emisi CO2e', value: `${co2PreventedKg.toFixed(1)} kg`, sub: 'SDG 13' },
      { label: 'Pakan Maggot BSF', value: `${proteinFeedProducedKg.toFixed(1)} kg`, sub: 'SDG 2' },
      { label: 'Pupuk Kasgot Organik', value: `${kasgotProducedKg.toFixed(1)} kg`, sub: 'SDG 11' },
    ];

    const boxGap = 3;
    const boxW = (contentWidth - boxGap * 3) / 4;
    kpis.forEach((kpi, idx) => {
      const bx = margin + idx * (boxW + boxGap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(bx, y, boxW, 22, 2, 2, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(kpi.label, bx + 3, y + 6);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42);
      doc.text(kpi.value, bx + 3, y + 14);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(4, 120, 87);
      doc.text(kpi.sub, bx + 3, y + 19.5);
    });

    // Monthly Trend Table
    y += 32;
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Tren Pengolahan Limbah Organik 6 Bulan Terakhir', margin, y);
    y += 4;

    const colX = [margin, margin + 28, margin + 68, margin + 108, margin + 144];
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentWidth, 8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text('Bulan', colX[0] + 2, y + 5.5);
    doc.text('Rumah Tangga', colX[1] + 2, y + 5.5);
    doc.text('TamanKuliner', colX[2] + 2, y + 5.5);
    doc.text('Total Kelola', colX[3] + 2, y + 5.5);
    doc.text('CO2e Dicegah', colX[4] + 2, y + 5.5);
    y += 8;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    scopedMonthlySeries.forEach((item, index) => {
      if (index % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, 7.5, 'F');
      }
      const total = item.householdKg + item.culinaryKg;
      doc.setTextColor(30, 41, 59);
      doc.text(item.month, colX[0] + 2, y + 5.2);
      doc.text(`${item.householdKg.toLocaleString('id-ID')} kg`, colX[1] + 2, y + 5.2);
      doc.text(`${item.culinaryKg.toLocaleString('id-ID')} kg`, colX[2] + 2, y + 5.2);
      doc.text(`${total.toLocaleString('id-ID')} kg`, colX[3] + 2, y + 5.2);
      doc.text(`${item.co2Kg.toLocaleString('id-ID')} kg`, colX[4] + 2, y + 5.2);
      y += 7.5;
    });

    // Recent Personal & TamanKuliner Reports
    y += 10;
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Rincian Setoran & Penjemputan Terkini', margin, y);
    y += 4;

    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentWidth, 8, 'F');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text('Sumber Setoran', margin + 2, y + 5.5);
    doc.text('Kategori', margin + 72, y + 5.5);
    doc.text('Berat', margin + 114, y + 5.5);
    doc.text('Status', margin + 138, y + 5.5);
    y += 8;

    doc.setFont('helvetica', 'normal');
    const reportSlice = scopedReports.slice(0, 6);
    if (reportSlice.length === 0) {
      doc.setTextColor(100, 116, 139);
      doc.text('Belum ada laporan setoran tercatat pada wilayah ini.', margin + 2, y + 6);
      y += 10;
    } else {
      reportSlice.forEach((rep, index) => {
        if (index % 2 === 1) {
          doc.setFillColor(248, 250, 252);
          doc.rect(margin, y, contentWidth, 7.5, 'F');
        }
        doc.setTextColor(30, 41, 59);
        doc.text(rep.reporterName.slice(0, 34), margin + 2, y + 5.2);
        doc.text(rep.category.slice(0, 20), margin + 72, y + 5.2);
        doc.text(`${rep.weightKg.toFixed(1)} kg`, margin + 114, y + 5.2);
        doc.text(rep.status.slice(0, 24), margin + 138, y + 5.2);
        y += 7.5;
      });
    }

    // SDGs & Hub Summary
    y += 10;
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y, pageWidth - margin, y);
    y += 7;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`Ringkasan Dampak SDGs & Kapasitas Hub (${activeRegionConfig.label})`, margin, y);
    y += 6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    const totalBiomass = scopedBatches.reduce((a, b) => a + b.biomassKg, 0).toFixed(1);
    const cumulativeCo2Tons = (
      scopedMonthlySeries.reduce((a, m) => a + m.co2Kg, 0) / 1000
    ).toFixed(2);
    const summaryLines = [
      `• SDG 2 (Pakan Protein Sirkular): ${totalBiomass} kg biomassa aktif · Capaian histori maggot ${overallMaggotSdgPct}% vs target SDGs.`,
      `• SDG 11 (Pengangkutan Bersih EV): ${scopedReports.length} titik jemput terintegrasi rute GPS tercepat.`,
      '• SDG 12 (Zero Food Waste Hub): 94.2% limbah dapur rumah tangga & TamanKuliner berhasil diolah.',
      `• SDG 13 (Penanganan Perubahan Iklim): ${cumulativeCo2Tons} ton CO2e emisi metana berhasil dicegah.`,
    ];
    summaryLines.forEach((line) => {
      doc.text(line, margin, y);
      y += 5.5;
    });

    // Footer
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Dokumen ini dibuat otomatis oleh MaggoCity · Terintegrasi SiklusKita & Standar Sirkular SDGs',
      margin,
      284
    );

    const safeSlug = userDisplayName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    doc.save(`laporan-bulanan-maggocity-${safeSlug || 'pengguna'}.pdf`);
  }

  function handleDownloadCsrSdgPdf() {
    const auditDocId = generateCsrSdgAuditPdf({
      userDisplayName,
      regionLabel: `Hub BSF ${activeRegionConfig.label}`,
      totalWasteManagedKg: currentMonthTotalKg,
      reports: scopedReports,
      batches: scopedBatches,
      feedLogs: scopedFeedLogs,
    });
    setPdfFeedback(
      `Laporan PDF Audit SDGs & CSR (${auditDocId} · Wilayah ${activeRegionConfig.label}) berhasil diunduh.`
    );
  }

  return (
    <div className="space-y-8">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Laporan Bulanan &amp; Analitik Dampak Lingkungan (SDGs)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Rekap otomatis untuk akun <strong>{userDisplayName}</strong> · Kontribusi nyata pengurangan metana dan produksi pakan sirkular
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={downloadCsvReport}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 min-h-[40px]"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor Data CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 min-h-[40px]"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak Laporan
            </button>
            <button
              type="button"
              onClick={downloadPdfReport}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-950/80 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 min-h-[40px]"
            >
              <FileDown className="w-3.5 h-3.5" />
              Unduh Ringkasan PDF
            </button>
            <button
              type="button"
              onClick={handleDownloadCsrSdgPdf}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 min-h-[40px]"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Unduh PDF Audit SDGs &amp; CSR
            </button>
          </div>
        </div>

        {/* Hub BSF Operational Region Filter Strip */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <MapPin className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <span className="font-semibold">Filter Wilayah Hub BSF:</span>
            <span className="text-slate-500 dark:text-slate-400">
              {scopedBatches.length} batch · {scopedReports.length} titik jemput
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {HUB_REGIONS.map((region) => {
              const active = regionFilter === region.key;
              return (
                <button
                  key={region.key}
                  type="button"
                  onClick={() => setRegionFilter(region.key)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-stone-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {region.label}
                </button>
              );
            })}
          </div>
        </div>

        {pdfFeedback && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200 no-print">
            {pdfFeedback}
          </div>
        )}
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Sampah Dikelola</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {currentMonthTotalKg.toFixed(1)} kg
          </p>
          <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
            SDG 12 Konsumsi Bertanggung Jawab
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Reduksi Emisi CO₂e</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {co2PreventedKg.toFixed(1)} kg
          </p>
          <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
            SDG 13 Penanganan Iklim
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Pakan Maggot Dihasilkan</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {proteinFeedProducedKg.toFixed(1)} kg
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            SDG 2 Ketahanan Pangan
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Pupuk Kasgot Organik</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {kasgotProducedKg.toFixed(1)} kg
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            SDG 11 Kota Berkelanjutan
          </p>
        </div>
      </div>

      {/* Monthly Trend Bar Chart + Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Tren Pengolahan Limbah Organik 6 Bulan Terakhir
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Perbandingan kontribusi Rumah Tangga vs TamanKuliner (kg/bulan)
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 inline-block" />
                TamanKuliner
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-sky-600 inline-block" />
                Rumah Tangga
              </span>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-3 items-end h-56 pt-6 border-t border-slate-200 dark:border-slate-800">
            {scopedMonthlySeries.map((item) => {
              const total = Math.max(1, item.householdKg + item.culinaryKg);
              const totalHeightPct = Math.round((total / maxMonthlyKg) * 100);
              const culinaryPct = Math.round((item.culinaryKg / total) * 100);
              const householdPct = 100 - culinaryPct;
              return (
                <div key={item.month} className="flex flex-col items-center h-full justify-end gap-2">
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {total}
                  </span>
                  <div
                    className="w-full max-w-[44px] rounded-t-lg overflow-hidden flex flex-col justify-end bg-slate-100 dark:bg-slate-800"
                    style={{ height: `${Math.max(16, totalHeightPct)}%` }}
                  >
                    <div className="bg-sky-600 w-full" style={{ height: `${householdPct}%` }} />
                    <div className="bg-emerald-600 w-full" style={{ height: `${culinaryPct}%` }} />
                  </div>
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {item.month}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Ringkasan Kinerja SDGs &amp; Batch ({activeRegionConfig.label})
          </h3>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            <div className="py-3 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">SDG 2 · Pakan Protein Sirkular</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {scopedBatches.reduce((a, b) => a + b.biomassKg, 0).toFixed(1)} kg biomassa
              </span>
            </div>
            <div className="py-3 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">SDG 11 · Pengangkutan Bersih EV</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {scopedReports.length} titik terjadwal
              </span>
            </div>
            <div className="py-3 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">SDG 12 · Zero Food Waste Hub</span>
              <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                94.2% terolah
              </span>
            </div>
            <div className="py-3 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">SDG 13 · Emisi Metana Dicegah</span>
              <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                {(scopedMonthlySeries.reduce((a, m) => a + m.co2Kg, 0) / 1000).toFixed(2)} ton CO₂e
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Historical Maggot Production vs SDGs Target Comparison */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Target className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              Perbandingan Histori Produksi Maggot vs Target SDGs
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Evaluasi visual progres produksi pakan maggot BSF dan reduksi emisi terhadap benchmark
              target SDGs 6 bulan terakhir (capaian kumulatif:{' '}
              <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                {overallMaggotSdgPct}%
              </span>
              )
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-slate-800 rounded-xl no-print">
            <button
              type="button"
              onClick={() => setSdgChartMetric('maggot')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                sdgChartMetric === 'maggot'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Produksi Maggot (kg)
            </button>
            <button
              type="button"
              onClick={() => setSdgChartMetric('co2')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                sdgChartMetric === 'co2'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Reduksi CO₂e (kg)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-2.5 rounded-sm bg-emerald-600 inline-block" />
                {sdgChartMetric === 'maggot'
                  ? 'Histori Produksi Maggot Aktual (kg)'
                  : 'Reduksi Emisi CO₂e Aktual (kg)'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-1 rounded-full bg-sky-600 inline-block" />
                {sdgChartMetric === 'maggot'
                  ? 'Target SDGs 2 & 12 (kg)'
                  : 'Target SDGs 13 (kg)'}
              </span>
            </div>

            <div className="w-full h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={maggotVsSdgHistory}
                  margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(148, 163, 184, 0.22)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="month"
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
                      if (name === 'maggotProdKg')
                        return [`${num.toLocaleString('id-ID')} kg`, 'Produksi Maggot Aktual'];
                      if (name === 'sdgMaggotTargetKg')
                        return [`${num.toLocaleString('id-ID')} kg`, 'Target SDGs Maggot'];
                      if (name === 'co2PreventedKg')
                        return [`${num.toLocaleString('id-ID')} kg`, 'Reduksi CO₂e Aktual'];
                      return [`${num.toLocaleString('id-ID')} kg`, 'Target SDGs 13'];
                    }}
                  />
                  <Bar
                    dataKey={sdgChartMetric === 'maggot' ? 'maggotProdKg' : 'co2PreventedKg'}
                    fill="#059669"
                    radius={[6, 6, 0, 0]}
                    barSize={28}
                  />
                  <Line
                    type="monotone"
                    dataKey={sdgChartMetric === 'maggot' ? 'sdgMaggotTargetKg' : 'sdgCo2TargetKg'}
                    stroke="#0284c7"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: '#0284c7' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Progres Dampak Lingkungan per Pilar SDGs
            </p>
            <div className="space-y-4">
              {sdgGoalsProgress.map((goal) => {
                const barWidth = Math.min(100, Math.max(8, goal.pct));
                const exceeded = goal.pct >= 100;
                return (
                  <div
                    key={goal.code}
                    className="p-3.5 rounded-xl bg-stone-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {goal.code} · {goal.title}
                      </span>
                      <span
                        className={`font-mono tabular-nums font-semibold shrink-0 ${
                          exceeded
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-sky-700 dark:text-sky-400'
                        }`}
                      >
                        {goal.pct}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          exceeded ? 'bg-emerald-600' : 'bg-sky-600'
                        }`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      <span>Aktual: {goal.actualLabel}</span>
                      <span>Target SDGs: {goal.targetLabel}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Monthly Organic Feed Usage Trend & Batch Distribution Efficiency */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              Tren Penggunaan Pakan Organik Bulanan &amp; Efisiensi Distribusi Batch
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Visualisasi penyaluran pakan organik ke kelompok batch maggot dan tingkat efisiensi
              penyerapan pakan 6 bulan terakhir (rata-rata efisiensi:{' '}
              <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                {avgSixMonthFeedEff.toFixed(1)}%
              </span>
              )
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-slate-800 rounded-xl no-print">
            <button
              type="button"
              onClick={() => setFeedTrendView('monthly')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                feedTrendView === 'monthly'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Tren Bulanan (Jul–Des)
            </button>
            <button
              type="button"
              onClick={() => setFeedTrendView('batches')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                feedTrendView === 'batches'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Efisiensi per Batch
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-stone-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Total Pakan Tersalurkan (6 Bulan)
            </p>
            <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              {totalSixMonthFeedKg.toLocaleString('id-ID')} kg
            </p>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1 font-mono tabular-nums">
              Desember aktif: {latestMonthFeed.totalFeedKg.toLocaleString('id-ID')} kg
            </p>
          </div>

          <div className="p-4 rounded-xl bg-stone-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Efisiensi Distribusi Bulan Berjalan
            </p>
            <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              {latestMonthFeed.distributionEfficiencyPct.toFixed(1)}%
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {scopedFeedLogs.length} catatan pemberian pakan terhubung ({activeRegionConfig.label})
            </p>
          </div>

          <div className="p-4 rounded-xl bg-stone-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70">
            <p className="text-xs text-slate-500 dark:text-slate-400">Batch Paling Efisien</p>
            <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
              {topEfficientBatch ? topEfficientBatch.batchCode : '-'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
              {topEfficientBatch
                ? `${topEfficientBatch.stage} · ${topEfficientBatch.distributionEfficiencyPct}% distribusi (${topEfficientBatch.conversionPct}% konversi)`
                : 'Belum ada batch pakan'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            {feedTrendView === 'monthly' ? (
              <>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-2.5 rounded-sm bg-sky-500 inline-block" />
                    Telur &amp; Baby Maggot (kg)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-2.5 rounded-sm bg-emerald-600 inline-block" />
                    Larva Dewasa (kg)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-2.5 rounded-sm bg-amber-500 inline-block" />
                    Prepupa (kg)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-1 rounded-full bg-indigo-500 inline-block" />
                    Efisiensi Distribusi (%)
                  </span>
                </div>

                <div className="w-full h-[270px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={monthlyFeedTrendSeries}
                      margin={{ top: 10, right: 4, left: -10, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(148, 163, 184, 0.22)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="month"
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
                        yAxisId="eff"
                        orientation="right"
                        domain={[70, 100]}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                        unit="%"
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
                          if (name === 'telurBabyKg')
                            return [`${num.toLocaleString('id-ID')} kg`, 'Telur & Baby Maggot'];
                          if (name === 'larvaDewasaKg')
                            return [`${num.toLocaleString('id-ID')} kg`, 'Larva Dewasa'];
                          if (name === 'prepupaKg')
                            return [`${num.toLocaleString('id-ID')} kg`, 'Prepupa'];
                          return [`${num.toFixed(1)}%`, 'Efisiensi Distribusi'];
                        }}
                      />
                      <Bar
                        yAxisId="kg"
                        dataKey="telurBabyKg"
                        stackId="feed"
                        fill="#0ea5e9"
                        barSize={30}
                      />
                      <Bar
                        yAxisId="kg"
                        dataKey="larvaDewasaKg"
                        stackId="feed"
                        fill="#059669"
                        barSize={30}
                      />
                      <Bar
                        yAxisId="kg"
                        dataKey="prepupaKg"
                        stackId="feed"
                        fill="#f59e0b"
                        radius={[6, 6, 0, 0]}
                        barSize={30}
                      />
                      <Line
                        yAxisId="eff"
                        type="monotone"
                        dataKey="distributionEfficiencyPct"
                        stroke="#6366f1"
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: '#6366f1' }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-2.5 rounded-sm bg-emerald-600 inline-block" />
                    Pakan Tersalurkan (kg)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-2.5 rounded-sm bg-sky-500 inline-block" />
                    Biomassa Maggot (kg)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-1 rounded-full bg-amber-500 inline-block" />
                    Efisiensi Distribusi (%)
                  </span>
                </div>

                <div className="w-full h-[270px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={batchFeedDistribution}
                      margin={{ top: 10, right: 4, left: -10, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(148, 163, 184, 0.22)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="batchCode"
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
                        yAxisId="eff"
                        orientation="right"
                        domain={[60, 100]}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                        unit="%"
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
                          if (name === 'feedInputKg')
                            return [`${num.toLocaleString('id-ID')} kg`, 'Pakan Tersalurkan'];
                          if (name === 'biomassKg')
                            return [`${num.toLocaleString('id-ID')} kg`, 'Biomassa Maggot'];
                          return [`${num.toFixed(1)}%`, 'Efisiensi Distribusi'];
                        }}
                      />
                      <Bar
                        yAxisId="kg"
                        dataKey="feedInputKg"
                        fill="#059669"
                        radius={[6, 6, 0, 0]}
                        barSize={24}
                      />
                      <Bar
                        yAxisId="kg"
                        dataKey="biomassKg"
                        fill="#0ea5e9"
                        radius={[6, 6, 0, 0]}
                        barSize={24}
                      />
                      <Line
                        yAxisId="eff"
                        type="monotone"
                        dataKey="distributionEfficiencyPct"
                        stroke="#f59e0b"
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: '#f59e0b' }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </>
            )}
          </div>

          <div className="lg:col-span-5 space-y-3">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Rincian Distribusi Pakan ke Batch Maggot Aktif
            </p>
            <div className="space-y-2.5">
              {batchFeedDistribution.length === 0 ? (
                <div className="p-4 rounded-xl bg-stone-50 dark:bg-slate-800/60 border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
                  Belum ada batch pakan aktif yang terdaftar di wilayah {activeRegionConfig.label}.
                </div>
              ) : (
                batchFeedDistribution.map((batch) => (
                  <div
                    key={batch.id}
                    className="p-3 rounded-xl bg-stone-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {batch.batchCode}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 ml-1.5">
                          · {batch.stage}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                        {batch.distributionEfficiencyPct}% efisien
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-all"
                        style={{
                          width: `${Math.min(100, Math.max(8, batch.distributionSharePct))}%`,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      <span>
                        Pakan: {batch.feedInputKg.toLocaleString('id-ID')} kg (
                        {batch.distributionSharePct}%)
                      </span>
                      <span>Konversi: {batch.conversionPct}%</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

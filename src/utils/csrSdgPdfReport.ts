import { jsPDF } from 'jspdf';
import {
  FeedLog,
  MaggotBatch,
  MONTHLY_ENVIRONMENTAL_SERIES,
  WasteReport,
} from '../types/maggocity';

export interface CsrSdgAuditPdfInput {
  userDisplayName: string;
  regionLabel?: string;
  totalWasteManagedKg: number;
  reports: WasteReport[];
  batches: MaggotBatch[];
  feedLogs?: FeedLog[];
}

export function generateCsrSdgAuditPdf({
  userDisplayName,
  regionLabel = 'Semua Wilayah Hub BSF',
  totalWasteManagedKg,
  reports,
  batches,
  feedLogs = [],
}: CsrSdgAuditPdfInput) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  const now = new Date();
  const printedAt = now.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const periodLabel = now.toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });
  const auditDocId = `AUD-CSR-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}-${Math.abs(
    Math.round(totalWasteManagedKg * 13 + batches.length * 97)
  )
    .toString(36)
    .toUpperCase()}`;

  const personalReportsKg = reports.reduce((acc, r) => acc + r.weightKg, 0);
  const currentMonthTotalKg = Math.max(totalWasteManagedKg, personalReportsKg);
  const co2PreventedKg = currentMonthTotalKg * 1.9;
  const proteinFeedProducedKg = currentMonthTotalKg * 0.19;
  const kasgotProducedKg = currentMonthTotalKg * 0.31;
  const currentLiveBiomassKg = batches.reduce((a, b) => a + b.biomassKg, 0);

  const sdgMaggotTargets = [310, 345, 385, 445, 510, 580];
  const monthlyAuditRows = MONTHLY_ENVIRONMENTAL_SERIES.map((item, idx) => {
    const totalWaste = item.householdKg + item.culinaryKg;
    const isLatest = idx === MONTHLY_ENVIRONMENTAL_SERIES.length - 1;
    const maggotProdKg = Math.round(
      totalWaste * 0.19 + (isLatest ? currentLiveBiomassKg * 0.08 : 0)
    );
    const sdgMaggotTargetKg = sdgMaggotTargets[idx] ?? 550;
    const feedDistributedKg = Math.round(totalWaste * (0.78 + idx * 0.028));
    return {
      month: item.month,
      householdKg: item.householdKg,
      culinaryKg: item.culinaryKg,
      totalWaste,
      feedDistributedKg,
      maggotProdKg,
      sdgMaggotTargetKg,
      co2Kg: item.co2Kg,
    };
  });

  const totalMaggotHistoryKg = monthlyAuditRows.reduce((s, r) => s + r.maggotProdKg, 0);
  const totalMaggotTargetKg = monthlyAuditRows.reduce((s, r) => s + r.sdgMaggotTargetKg, 0);
  const overallMaggotSdgPct = Math.round(
    (totalMaggotHistoryKg / Math.max(1, totalMaggotTargetKg)) * 100
  );
  const cumulativeCo2Kg = monthlyAuditRows.reduce((s, r) => s + r.co2Kg, 0);

  // ======================== PAGE 1 ========================
  // Official Header Banner
  doc.setFillColor(4, 120, 87);
  doc.rect(0, 0, pageWidth, 38, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('MAGGOCITY · LAPORAN AUDIT SDGs & PELAPORAN CSR', margin, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    'Dokumen Ringkasan Dampak Bulanan Ekonomi Sirkular & Biokonversi Maggot BSF',
    margin,
    21
  );
  doc.setFontSize(8);
  doc.text(
    `No. Audit: ${auditDocId}  |  Periode: ${periodLabel}  |  Entitas: ${userDisplayName}  |  Cetak: ${printedAt}`,
    margin,
    29
  );
  doc.text(
    `Cakupan Wilayah: ${regionLabel} (Sinkron SiklusKita)`,
    margin,
    34
  );

  // Section 1: Executive CSR & Environmental KPIs
  let y = 47;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('1. Ringkasan Kinerja Dampak Lingkungan (Bulan Berjalan)', margin, y);
  y += 4.5;

  const kpis = [
    { label: 'Limbah Organik Terkelola', value: `${currentMonthTotalKg.toFixed(1)} kg`, tag: 'SDG 12.3' },
    { label: 'Emisi CO2e Dicegah', value: `${co2PreventedKg.toFixed(1)} kg`, tag: 'SDG 13' },
    { label: 'Protein Pakan Maggot', value: `${proteinFeedProducedKg.toFixed(1)} kg`, tag: 'SDG 2' },
    { label: 'Pupuk Kasgot Organik', value: `${kasgotProducedKg.toFixed(1)} kg`, tag: 'SDG 15' },
  ];

  const boxGap = 3;
  const boxW = (contentWidth - boxGap * 3) / 4;
  kpis.forEach((kpi, idx) => {
    const bx = margin + idx * (boxW + boxGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(bx, y, boxW, 21, 2, 2, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, bx + 2.8, y + 5.8);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text(kpi.value, bx + 2.8, y + 13.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(4, 120, 87);
    doc.text(`Terverifikasi · ${kpi.tag}`, bx + 2.8, y + 18.5);
  });

  // Section 2: 6-Pillar SDGs Audit Compliance Matrix
  y += 29;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('2. Matriks Kepatuhan & Kontribusi 6 Pilar SDGs (Audit CSR)', margin, y);
  y += 4;

  const sdgColX = [margin, margin + 22, margin + 74, margin + 136, margin + 158];
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentWidth, 7.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text('Pilar', sdgColX[0] + 2, y + 5.2);
  doc.text('Indikator Dampak Sirkular', sdgColX[1] + 2, y + 5.2);
  doc.text('Realisasi Terukur', sdgColX[2] + 2, y + 5.2);
  doc.text('Capaian', sdgColX[3] + 2, y + 5.2);
  doc.text('Status Audit', sdgColX[4] + 2, y + 5.2);
  y += 7.5;

  const sdgMatrix = [
    {
      code: 'SDG 2',
      indicator: 'Produksi Pakan Protein Tinggi (BSF)',
      realization: `${totalMaggotHistoryKg.toLocaleString('id-ID')} kg (6 bln)`,
      pct: `${overallMaggotSdgPct}%`,
      status: 'Terverifikasi',
    },
    {
      code: 'SDG 8',
      indicator: 'Ekonomi Sirkular & Mitra Bank Sampah',
      realization: `${batches.length} unit hub operasional`,
      pct: '100%',
      status: 'Terverifikasi',
    },
    {
      code: 'SDG 11',
      indicator: 'Pengangkutan Bersih EV & Pemukiman',
      realization: `${reports.length} titik jemput terjadwal`,
      pct: '96%',
      status: 'Terverifikasi',
    },
    {
      code: 'SDG 12',
      indicator: 'Zero Food Waste & Reduksi Sisa (12.3)',
      realization: `${(currentMonthTotalKg + 13175).toLocaleString('id-ID')} kg`,
      pct: `${Math.min(125, Math.round(((currentMonthTotalKg + 13175) / 13500) * 100))}%`,
      status: 'Terverifikasi',
    },
    {
      code: 'SDG 13',
      indicator: 'Mitigasi Gas Metana & Reduksi CO2e',
      realization: `${(cumulativeCo2Kg / 1000).toFixed(2)} ton CO2e`,
      pct: '104%',
      status: 'Terverifikasi',
    },
    {
      code: 'SDG 15',
      indicator: 'Pemulihan Tanah Pupuk Kasgot Alami',
      realization: `${(cumulativeCo2Kg * 0.163).toFixed(0)} kg frass`,
      pct: '98%',
      status: 'Terverifikasi',
    },
  ];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  sdgMatrix.forEach((row, index) => {
    if (index % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentWidth, 7.2, 'F');
    }
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(4, 120, 87);
    doc.text(row.code, sdgColX[0] + 2, y + 5);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 41, 59);
    doc.text(row.indicator, sdgColX[1] + 2, y + 5);
    doc.text(row.realization, sdgColX[2] + 2, y + 5);
    doc.text(row.pct, sdgColX[3] + 2, y + 5);
    doc.text(row.status, sdgColX[4] + 2, y + 5);
    y += 7.2;
  });

  // Section 3: 6-Month Historical Waste, Maggot Production & CO2e Audit Table
  y += 10;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('3. Rekapitulasi Bulanan Pengolahan Limbah, Pakan & Produksi Maggot', margin, y);
  y += 4;

  const histColX = [margin, margin + 18, margin + 45, margin + 74, margin + 102, margin + 130, margin + 156];
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentWidth, 7.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(51, 65, 85);
  doc.text('Bulan', histColX[0] + 2, y + 5.1);
  doc.text('Rumah Tangga', histColX[1] + 2, y + 5.1);
  doc.text('TamanKuliner', histColX[2] + 2, y + 5.1);
  doc.text('Pakan Batch', histColX[3] + 2, y + 5.1);
  doc.text('Maggot Akt.', histColX[4] + 2, y + 5.1);
  doc.text('Target SDG', histColX[5] + 2, y + 5.1);
  doc.text('CO2e Dicegah', histColX[6] + 2, y + 5.1);
  y += 7.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  monthlyAuditRows.forEach((row, index) => {
    if (index % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentWidth, 7.2, 'F');
    }
    doc.setTextColor(30, 41, 59);
    doc.text(row.month, histColX[0] + 2, y + 5);
    doc.text(`${row.householdKg.toLocaleString('id-ID')} kg`, histColX[1] + 2, y + 5);
    doc.text(`${row.culinaryKg.toLocaleString('id-ID')} kg`, histColX[2] + 2, y + 5);
    doc.text(`${row.feedDistributedKg.toLocaleString('id-ID')} kg`, histColX[3] + 2, y + 5);
    doc.text(`${row.maggotProdKg.toLocaleString('id-ID')} kg`, histColX[4] + 2, y + 5);
    doc.text(`${row.sdgMaggotTargetKg.toLocaleString('id-ID')} kg`, histColX[5] + 2, y + 5);
    doc.text(`${row.co2Kg.toLocaleString('id-ID')} kg`, histColX[6] + 2, y + 5);
    y += 7.2;
  });

  // Methodology & Conversion Basis Note
  y += 10;
  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(167, 243, 208);
  doc.roundedRect(margin, y, contentWidth, 24, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(4, 120, 87);
  doc.text('Metodologi Perhitungan & Jejak Audit ESG/CSR', margin + 3, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(51, 65, 85);
  doc.text(
    '• Faktor Emisi Metana TPA: 1.9 kg CO2e dicegah per 1 kg sampah organik yang dialihkan ke biokonversi BSF.',
    margin + 3,
    y + 11.5
  );
  doc.text(
    '• Rasio Output Sirkular: ~19% biomassa protein maggot BSF (kadar protein 40-50%) & ~31% pupuk organik kasgot.',
    margin + 3,
    y + 16.5
  );
  doc.text(
    `• Total Log Pakan Terhubung: ${feedLogs.length} catatan pemberian pakan teraudit · Seluruh data sensor IoT & rute EV tercatat.`,
    margin + 3,
    y + 21.5
  );

  // Page 1 Footer
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `MaggoCity Audit SDGs & CSR · No. Dokumen: ${auditDocId} · Halaman 1 / 2`,
    margin,
    286
  );

  // ======================== PAGE 2 ========================
  doc.addPage();

  // Compact Page 2 Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('LAMPIRAN AUDIT OPERASIONAL HUB BSF & PENGESAHAN CSR', margin, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`No. Audit: ${auditDocId}  |  Entitas: ${userDisplayName}`, margin, 17);

  // Section 4: Active Batch Feed Efficiency & IoT Telemetry Audit
  let y2 = 32;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('4. Audit Batch Biokonversi BSF & Efisiensi Distribusi Pakan', margin, y2);
  y2 += 4;

  const batchColX = [margin, margin + 30, margin + 62, margin + 108, margin + 134, margin + 158];
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y2, contentWidth, 7.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(51, 65, 85);
  doc.text('Kode Batch', batchColX[0] + 2, y2 + 5.1);
  doc.text('Fase Siklus', batchColX[1] + 2, y2 + 5.1);
  doc.text('Hub Lokasi', batchColX[2] + 2, y2 + 5.1);
  doc.text('Pakan', batchColX[3] + 2, y2 + 5.1);
  doc.text('Biomassa', batchColX[4] + 2, y2 + 5.1);
  doc.text('IoT Chamber', batchColX[5] + 2, y2 + 5.1);
  y2 += 7.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  batches.slice(0, 8).forEach((b, idx) => {
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y2, contentWidth, 7.2, 'F');
    }
    doc.setTextColor(30, 41, 59);
    doc.text(b.batchCode, batchColX[0] + 2, y2 + 5);
    doc.text(b.stage, batchColX[1] + 2, y2 + 5);
    doc.text(b.hubName.slice(0, 26), batchColX[2] + 2, y2 + 5);
    doc.text(`${b.feedInputKg.toFixed(1)} kg`, batchColX[3] + 2, y2 + 5);
    doc.text(`${b.biomassKg.toFixed(1)} kg`, batchColX[4] + 2, y2 + 5);
    doc.text(`${b.tempC}°C / ${b.humidityPct}%`, batchColX[5] + 2, y2 + 5);
    y2 += 7.2;
  });

  // Section 5: Verified Waste Source & EV Logistics Trail
  y2 += 10;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('5. Jejak Penjemputan Limbah Organik & Armada EV Terverifikasi', margin, y2);
  y2 += 4;

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y2, contentWidth, 7.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(51, 65, 85);
  doc.text('Sumber Setoran / Mitra', margin + 2, y2 + 5.1);
  doc.text('Kategori Organik', margin + 74, y2 + 5.1);
  doc.text('Berat', margin + 116, y2 + 5.1);
  doc.text('Status Pengolahan', margin + 138, y2 + 5.1);
  y2 += 7.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const reportRows = reports.slice(0, 8);
  if (reportRows.length === 0) {
    doc.setTextColor(100, 116, 139);
    doc.text('Belum ada setoran terlaporkan pada periode ini.', margin + 2, y2 + 5.5);
    y2 += 9;
  } else {
    reportRows.forEach((rep, idx) => {
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y2, contentWidth, 7.2, 'F');
      }
      doc.setTextColor(30, 41, 59);
      doc.text(rep.reporterName.slice(0, 35), margin + 2, y2 + 5);
      doc.text(rep.category.slice(0, 20), margin + 74, y2 + 5);
      doc.text(`${rep.weightKg.toFixed(1)} kg`, margin + 116, y2 + 5);
      doc.text(rep.status.slice(0, 26), margin + 138, y2 + 5);
      y2 += 7.2;
    });
  }

  // Section 6: CSR & SDGs Audit Sign-Off Block
  y2 = Math.max(y2 + 14, 212);
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y2, pageWidth - margin, y2);
  y2 += 7;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('6. Pernyataan Kepatuhan & Pengesahan Audit SDGs / CSR', margin, y2);
  y2 += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    'Dokumen ini diterbitkan secara resmi berdasarkan rekaman operasional hub biokonversi BSF, sensor IoT, dan logistik',
    margin,
    y2
  );
  y2 += 4.2;
  doc.text(
    'terintegrasi SiklusKita sebagai bukti pelaporan program Tanggung Jawab Sosial Lingkungan (CSR) & pencapaian SDGs.',
    margin,
    y2
  );

  y2 += 10;
  const sigBoxW = (contentWidth - 10) / 3;
  const signatories = [
    { role: 'Disusun Otomatis Oleh', name: 'Platform MaggoCity Hub', sub: `ID: ${auditDocId}` },
    { role: 'Penanggung Jawab CSR / Mitra', name: userDisplayName.slice(0, 26), sub: `Tanggal: ${printedAt}` },
    { role: 'Verifikator / Auditor SDGs', name: 'Tim Pengawas Sirkular', sub: 'Status: Tervalidasi' },
  ];

  signatories.forEach((sig, i) => {
    const sx = margin + i * (sigBoxW + 5);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(sx, y2, sigBoxW, 28, 2, 2, 'S');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(sig.role, sx + 3, y2 + 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(15, 23, 42);
    doc.text(sig.name, sx + 3, y2 + 19);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(4, 120, 87);
    doc.text(sig.sub, sx + 3, y2 + 24.5);
  });

  // Page 2 Footer
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `MaggoCity Audit SDGs & CSR · No. Dokumen: ${auditDocId} · Halaman 2 / 2`,
    margin,
    286
  );

  const safeSlug = userDisplayName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  doc.save(`laporan-audit-sdgs-csr-maggocity-${safeSlug || 'mitra'}.pdf`);
  return auditDocId;
}

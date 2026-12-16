export type MaggotStage =
  | 'Telur'
  | 'Baby Maggot'
  | 'Larva Dewasa'
  | 'Prepupa'
  | 'Pupa'
  | 'Lalat BSF';

export const MAGGOT_STAGES: MaggotStage[] = [
  'Telur',
  'Baby Maggot',
  'Larva Dewasa',
  'Prepupa',
  'Pupa',
  'Lalat BSF',
];

export type WasteSourceType = 'rumah_tangga' | 'tamankuliner';
export type WasteCategory =
  | 'Sayur & Buah'
  | 'Sisa Masakan'
  | 'Ampas Kopi & Teh'
  | 'Limbah Pasar Organik';

export type PickupStatus =
  | 'Menunggu Kurir'
  | 'Kurir Menuju Lokasi'
  | 'Sedang Ditimbang'
  | 'Diproses di Hub BSF';

export type PaymentMethod = 'QRIS' | 'GoPay' | 'OVO' | 'Dana' | 'Virtual Account';
export type FontScaleOption = 'normal' | 'large' | 'xlarge';

export interface MaggotBatch {
  id: string;
  ownerId: string;
  batchCode: string;
  stage: MaggotStage;
  hubName: string;
  trayCount: number;
  eggGrams: number;
  biomassKg: number;
  feedInputKg: number;
  tempC: number;
  humidityPct: number;
  moisturePct: number;
  ammoniaPpm: number;
  autoWorkflow: boolean;
  isSharedHub: boolean;
  createdAtLabel?: string;
}

export interface WasteReport {
  id: string;
  ownerId: string;
  reporterName: string;
  sourceType: WasteSourceType;
  category: WasteCategory;
  weightKg: number;
  zoneAddress: string;
  scheduledSlot: string;
  status: PickupStatus;
  pointsEarned: number;
  lat: number;
  lng: number;
  createdAtLabel?: string;
}

export interface FleetUnit {
  id: string;
  name: string;
  driverName: string;
  vehicleType: 'Motor Listrik Cargo' | 'Truk Organik Mini';
  lat: number;
  lng: number;
  loadKg: number;
  capacityKg: number;
  etaMinutes: number;
  delayMinutes?: number;
  delayReason?: string;
  statusLabel: string;
  activeRouteStop: string;
}

export const PICKUP_SLOTS = [
  'Pagi 07:00 - 10:00',
  'Siang 13:00 - 16:00',
  'Sore 17:00 - 20:00',
  'Besok Pagi 07:00 - 10:00',
  'Besok Siang 13:00 - 16:00',
] as const;

export function getSmartRescheduleSlot(currentSlot: string): string {
  switch (currentSlot) {
    case 'Pagi 07:00 - 10:00':
      return 'Siang 13:00 - 16:00';
    case 'Siang 13:00 - 16:00':
      return 'Sore 17:00 - 20:00';
    case 'Sore 17:00 - 20:00':
      return 'Besok Pagi 07:00 - 10:00';
    case 'Besok Pagi 07:00 - 10:00':
      return 'Besok Siang 13:00 - 16:00';
    default:
      return 'Besok Pagi 07:00 - 10:00';
  }
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  segment: 'rumah_tangga' | 'tamankuliner';
  points: number;
  streakDays: number;
  totalWasteKg: number;
  badges: string[];
  isPublic: boolean;
}

export interface RewardRedemption {
  id: string;
  ownerId: string;
  partnerName: string;
  rewardItem: string;
  pointsSpent: number;
  voucherCode: string;
  status: 'Aktif' | 'Ditukar';
  createdAtLabel: string;
}

export interface DigitalTransaction {
  id: string;
  ownerId: string;
  itemLabel: string;
  paymentMethod: PaymentMethod;
  amountIdr: number;
  status: 'Menunggu' | 'Lunas';
  referenceCode: string;
  createdAtLabel: string;
}

export interface AppNotification {
  id: string;
  ownerId: string;
  title: string;
  body: string;
  category: 'jadwal' | 'kurir' | 'poin' | 'sikluskita' | 'maintenance';
  isRead: boolean;
  createdAtLabel: string;
}

export type IotIssueType =
  | 'Sensor Suhu Drift'
  | 'Sensor Kelembaban Error'
  | 'Aktuator Misting Macet'
  | 'Koneksi Gateway Putus'
  | 'Kalibrasi Ulang Chamber';

export const IOT_ISSUE_TYPES: IotIssueType[] = [
  'Sensor Suhu Drift',
  'Sensor Kelembaban Error',
  'Aktuator Misting Macet',
  'Koneksi Gateway Putus',
  'Kalibrasi Ulang Chamber',
];

export type IotIssueSeverity = 'Rendah' | 'Sedang' | 'Kritis';
export type IotIssueStatus = 'Dilaporkan' | 'Ditangani Teknisi' | 'Selesai';

export interface IotTechnicalIssue {
  id: string;
  ownerId: string;
  batchId: string;
  batchCode: string;
  hubName: string;
  issueType: IotIssueType;
  severity: IotIssueSeverity;
  description: string;
  tempC: number;
  humidityPct: number;
  outOfRangeTriggered: boolean;
  notifiedTeam: string;
  status: IotIssueStatus;
  isSharedHubIssue: boolean;
  createdAtLabel?: string;
}

export const IOT_OPTIMAL_RANGES = {
  tempMinC: 28,
  tempMaxC: 31,
  humidityMinPct: 65,
  humidityMaxPct: 75,
};

export function evaluateBatchEnvironment(tempC: number, humidityPct: number) {
  const tempOutOfRange =
    tempC < IOT_OPTIMAL_RANGES.tempMinC || tempC > IOT_OPTIMAL_RANGES.tempMaxC;
  const humidityOutOfRange =
    humidityPct < IOT_OPTIMAL_RANGES.humidityMinPct ||
    humidityPct > IOT_OPTIMAL_RANGES.humidityMaxPct;
  const reasons: string[] = [];
  if (tempOutOfRange) {
    reasons.push(
      `Suhu ${tempC}°C (${tempC < IOT_OPTIMAL_RANGES.tempMinC ? 'di bawah' : 'melebihi'} rentang optimal ${IOT_OPTIMAL_RANGES.tempMinC}–${IOT_OPTIMAL_RANGES.tempMaxC}°C)`
    );
  }
  if (humidityOutOfRange) {
    reasons.push(
      `Kelembaban ${humidityPct}% (${humidityPct < IOT_OPTIMAL_RANGES.humidityMinPct ? 'di bawah' : 'melebihi'} rentang optimal ${IOT_OPTIMAL_RANGES.humidityMinPct}–${IOT_OPTIMAL_RANGES.humidityMaxPct}%)`
    );
  }
  return {
    isOptimal: !tempOutOfRange && !humidityOutOfRange,
    tempOutOfRange,
    humidityOutOfRange,
    reasons,
    summary: reasons.join(' & '),
  };
}

export type FeedType =
  | 'Sayur & Buah'
  | 'Sisa Masakan'
  | 'Ampas Kopi & Teh'
  | 'Limbah Pasar Organik'
  | 'Dedak & Fermentasi Organik';

export const FEED_TYPES: FeedType[] = [
  'Sayur & Buah',
  'Sisa Masakan',
  'Ampas Kopi & Teh',
  'Limbah Pasar Organik',
  'Dedak & Fermentasi Organik',
];

export interface FeedLog {
  id: string;
  ownerId: string;
  batchId: string;
  batchCode: string;
  hubName: string;
  feedType: FeedType;
  quantityKg: number;
  biomassGainKg: number;
  conversionEfficiencyPct: number;
  notes: string;
  isSharedHubFeed: boolean;
  createdAtLabel?: string;
}

export interface SiklusKitaLog {
  id: string;
  ownerId: string;
  hubCode: string;
  syncedWasteKg: number;
  syncedBatchesCount: number;
  syncStatus: 'Tersinkron' | 'Tertunda';
  isSharedSync: boolean;
  createdAtLabel: string;
}

export interface PredictiveResult {
  projectedFeedYieldKg: number;
  projectedKasgotKg: number;
  optimalHarvestHours: number;
  feedConversionEfficiency: number;
  co2PreventedKg: number;
  logisticsRecommendation: string;
  climateActionAlert: string;
  sdgImpactSummary: string;
}

// Validation limits synchronized with firebase-blueprint.json
export const BLUEPRINT_LIMITS = {
  batchCodeMax: 32,
  batchCodeRegex: /^[A-Z0-9-]+$/,
  hubNameMax: 80,
  reporterNameMax: 80,
  zoneAddressMax: 140,
  scheduledSlotMax: 60,
  displayNameMax: 80,
  iotDescriptionMax: 240,
  iotNotifiedTeamMax: 60,
  feedNotesMax: 160,
};

export const HUB_CENTER = { lat: -6.2383, lng: 106.6324 }; // Hub Biokonversi Islamicity / Tangerang Selatan

export const INITIAL_BATCHES: MaggotBatch[] = [
  {
    id: 'batch_bsf_01',
    ownerId: 'hub_system',
    batchCode: 'BSF-2026-A01',
    stage: 'Telur',
    hubName: 'Hub Biokonversi Islamicity',
    trayCount: 48,
    eggGrams: 185,
    biomassKg: 4.2,
    feedInputKg: 25,
    tempC: 29.4,
    humidityPct: 72,
    moisturePct: 68,
    ammoniaPpm: 8,
    autoWorkflow: true,
    isSharedHub: true,
    createdAtLabel: 'Hari ini · 06:30',
  },
  {
    id: 'batch_bsf_02',
    ownerId: 'hub_system',
    batchCode: 'BSF-2026-A02',
    stage: 'Baby Maggot',
    hubName: 'Hub Biokonversi Islamicity',
    trayCount: 120,
    eggGrams: 420,
    biomassKg: 68.5,
    feedInputKg: 310,
    tempC: 30.1,
    humidityPct: 69,
    moisturePct: 71,
    ammoniaPpm: 14,
    autoWorkflow: true,
    isSharedHub: true,
    createdAtLabel: '3 hari lalu',
  },
  {
    id: 'batch_bsf_03',
    ownerId: 'hub_system',
    batchCode: 'BSF-2026-B04',
    stage: 'Larva Dewasa',
    hubName: 'Sentra Organik TamanKuliner',
    trayCount: 240,
    eggGrams: 600,
    biomassKg: 342.0,
    feedInputKg: 1480,
    tempC: 31.2,
    humidityPct: 66,
    moisturePct: 65,
    ammoniaPpm: 21,
    autoWorkflow: true,
    isSharedHub: true,
    createdAtLabel: '9 hari lalu',
  },
  {
    id: 'batch_bsf_04',
    ownerId: 'hub_system',
    batchCode: 'BSF-2026-C07',
    stage: 'Prepupa',
    hubName: 'Hub Biokonversi Islamicity',
    trayCount: 96,
    eggGrams: 240,
    biomassKg: 148.4,
    feedInputKg: 690,
    tempC: 28.6,
    humidityPct: 64,
    moisturePct: 54,
    ammoniaPpm: 11,
    autoWorkflow: true,
    isSharedHub: true,
    createdAtLabel: '14 hari lalu',
  },
  {
    id: 'batch_bsf_05',
    ownerId: 'hub_system',
    batchCode: 'BSF-2026-D02',
    stage: 'Pupa',
    hubName: 'Insektarium Induk BSF',
    trayCount: 64,
    eggGrams: 160,
    biomassKg: 88.0,
    feedInputKg: 0,
    tempC: 27.8,
    humidityPct: 74,
    moisturePct: 48,
    ammoniaPpm: 5,
    autoWorkflow: true,
    isSharedHub: true,
    createdAtLabel: '18 hari lalu',
  },
  {
    id: 'batch_bsf_06',
    ownerId: 'hub_system',
    batchCode: 'BSF-2026-E01',
    stage: 'Lalat BSF',
    hubName: 'Kandang Kawin & Oviposisi',
    trayCount: 32,
    eggGrams: 510,
    biomassKg: 26.5,
    feedInputKg: 0,
    tempC: 29.8,
    humidityPct: 78,
    moisturePct: 60,
    ammoniaPpm: 4,
    autoWorkflow: true,
    isSharedHub: true,
    createdAtLabel: '22 hari lalu',
  },
];

export const INITIAL_REPORTS: WasteReport[] = [
  {
    id: 'rep_tk_01',
    ownerId: 'hub_system',
    reporterName: 'TamanKuliner Islamicity — Blok A',
    sourceType: 'tamankuliner',
    category: 'Sayur & Buah',
    weightKg: 48.5,
    zoneAddress: 'Jl. Boulevard TamanKuliner Islamicity Blok A',
    scheduledSlot: 'Pagi 07:00 - 10:00',
    status: 'Kurir Menuju Lokasi',
    pointsEarned: 728,
    lat: -6.2312,
    lng: 106.6285,
    createdAtLabel: 'Hari ini · 08:15',
  },
  {
    id: 'rep_rt_02',
    ownerId: 'hub_system',
    reporterName: 'Klaster Melati — Blok C4',
    sourceType: 'rumah_tangga',
    category: 'Sisa Masakan',
    weightKg: 6.4,
    zoneAddress: 'Perumahan Islamicity Klaster Melati C4/12',
    scheduledSlot: 'Siang 13:00 - 16:00',
    status: 'Menunggu Kurir',
    pointsEarned: 96,
    lat: -6.2441,
    lng: 106.6392,
    createdAtLabel: 'Hari ini · 09:05',
  },
  {
    id: 'rep_tk_03',
    ownerId: 'hub_system',
    reporterName: 'Kopi Senja & Tenant Minuman',
    sourceType: 'tamankuliner',
    category: 'Ampas Kopi & Teh',
    weightKg: 22.0,
    zoneAddress: 'Paviliun Kuliner Barat, Gerai 08',
    scheduledSlot: 'Sore 17:00 - 20:00',
    status: 'Sedang Ditimbang',
    pointsEarned: 330,
    lat: -6.2348,
    lng: 106.6218,
    createdAtLabel: 'Hari ini · 07:40',
  },
];

export const INITIAL_FLEET: FleetUnit[] = [
  {
    id: 'fleet_ev_01',
    name: 'Armada EV-01',
    driverName: 'Rizky Pratama',
    vehicleType: 'Motor Listrik Cargo',
    lat: -6.2351,
    lng: 106.6301,
    loadKg: 74,
    capacityKg: 180,
    etaMinutes: 7,
    delayMinutes: 0,
    statusLabel: 'Menuju TamanKuliner Blok A',
    activeRouteStop: 'TamanKuliner Islamicity — Blok A',
  },
  {
    id: 'fleet_tr_02',
    name: 'Armada Organik-02',
    driverName: 'Hendra Wijaya',
    vehicleType: 'Truk Organik Mini',
    lat: -6.2412,
    lng: 106.6365,
    loadKg: 310,
    capacityKg: 800,
    etaMinutes: 32,
    delayMinutes: 25,
    delayReason: 'Antrean bongkar muat & kepadatan Jl. Raya Serpong',
    statusLabel: 'Terlambat +25 mnt · Rute Klaster Melati',
    activeRouteStop: 'Klaster Melati — Blok C4',
  },
];

export const INITIAL_LEADERBOARD: LeaderboardEntry[] = [
  {
    uid: 'lb_01',
    displayName: 'TamanKuliner Islamicity',
    segment: 'tamankuliner',
    points: 18420,
    streakDays: 42,
    totalWasteKg: 1228,
    badges: ['Pahlawan TamanKuliner', 'Pemilah Konsisten', 'Penjaga Zero Waste'],
    isPublic: true,
  },
  {
    uid: 'lb_02',
    displayName: 'Dapur Nusantara Gerai 04',
    segment: 'tamankuliner',
    points: 14190,
    streakDays: 31,
    totalWasteKg: 946,
    badges: ['Pahlawan TamanKuliner', 'Mitra Bank Sampah'],
    isPublic: true,
  },
  {
    uid: 'lb_03',
    displayName: 'Keluarga Ahmad Fauzi',
    segment: 'rumah_tangga',
    points: 4860,
    streakDays: 28,
    totalWasteKg: 324,
    badges: ['Pemilah Konsisten', 'Mitra Bank Sampah'],
    isPublic: true,
  },
  {
    uid: 'lb_04',
    displayName: 'Ibu Sari Wulandari',
    segment: 'rumah_tangga',
    points: 3920,
    streakDays: 21,
    totalWasteKg: 261,
    badges: ['Pemilah Konsisten'],
    isPublic: true,
  },
];

export const BANK_SAMPAH_PARTNERS = [
  {
    id: 'bs_islamicity',
    name: 'Bank Sampah Islamicity Mandiri',
    area: 'Kawasan Islamicity Utama',
    rewards: [
      { id: 'rw_kasgot_5kg', title: 'Pupuk Organik Kasgot BSF 5 kg', points: 450, stock: 'Tersedia' },
      { id: 'rw_sembako_1', title: 'Paket Minyak & Beras Organik 2 kg', points: 1200, stock: 'Tersedia' },
    ],
  },
  {
    id: 'bs_hijau',
    name: 'Bank Sampah Hijau Lestari',
    area: 'Sektor Barat & TamanKuliner',
    rewards: [
      { id: 'rw_pakan_bsf', title: 'Pelet Pakan Maggot Kering 3 kg', points: 650, stock: 'Tersedia' },
      { id: 'rw_ewallet_25k', title: 'Saldo Dompet Digital Rp25.000', points: 1500, stock: 'Tersedia' },
    ],
  },
  {
    id: 'bs_mekar',
    name: 'Bank Sampah Mekar Jaya',
    area: 'Klaster Melati & Anggrek',
    rewards: [
      { id: 'rw_bibit', title: 'Bibit Sayur Hidroponik + Kompos', points: 350, stock: 'Tersedia' },
      { id: 'rw_ewallet_50k', title: 'Saldo Dompet Digital Rp50.000', points: 2900, stock: 'Tersedia' },
    ],
  },
];

export const MONTHLY_ENVIRONMENTAL_SERIES = [
  { month: 'Jul', householdKg: 420, culinaryKg: 1180, co2Kg: 3040 },
  { month: 'Agu', householdKg: 510, culinaryKg: 1340, co2Kg: 3515 },
  { month: 'Sep', householdKg: 605, culinaryKg: 1520, co2Kg: 4037 },
  { month: 'Okt', householdKg: 710, culinaryKg: 1790, co2Kg: 4750 },
  { month: 'Nov', householdKg: 840, culinaryKg: 2040, co2Kg: 5472 },
  { month: 'Des', householdKg: 965, culinaryKg: 2380, co2Kg: 6355 },
];

export const INITIAL_IOT_ISSUES: IotTechnicalIssue[] = [
  {
    id: 'iot_init_01',
    ownerId: 'hub_system',
    batchId: 'batch_bsf_03',
    batchCode: 'BSF-2026-B04',
    hubName: 'Sentra Organik TamanKuliner',
    issueType: 'Sensor Suhu Drift',
    severity: 'Sedang',
    description:
      'Deteksi otomatis: Suhu chamber mencapai 31.2°C (di atas batas optimal 31°C). Kipas ventilasi & pengecekan termokopel dijadwalkan.',
    tempC: 31.2,
    humidityPct: 66,
    outOfRangeTriggered: true,
    notifiedTeam: 'Tim Maintenance Hub',
    status: 'Ditangani Teknisi',
    isSharedHubIssue: true,
    createdAtLabel: 'Hari ini · 08:40',
  },
  {
    id: 'iot_init_02',
    ownerId: 'hub_system',
    batchId: 'batch_bsf_06',
    batchCode: 'BSF-2026-E01',
    hubName: 'Kandang Kawin & Oviposisi',
    issueType: 'Aktuator Misting Macet',
    severity: 'Kritis',
    description:
      'Deteksi otomatis: Kelembaban chamber naik ke 78% (optimal 65–75%). Nozzle misting perlu dibersihkan oleh Tim Maintenance Hub.',
    tempC: 29.8,
    humidityPct: 78,
    outOfRangeTriggered: true,
    notifiedTeam: 'Tim Maintenance Hub',
    status: 'Dilaporkan',
    isSharedHubIssue: true,
    createdAtLabel: 'Hari ini · 09:10',
  },
];

export const INITIAL_FEED_LOGS: FeedLog[] = [
  {
    id: 'feed_init_01',
    ownerId: 'hub_system',
    batchId: 'batch_bsf_01',
    batchCode: 'BSF-2026-A01',
    hubName: 'Hub Biokonversi Islamicity',
    feedType: 'Dedak & Fermentasi Organik',
    quantityKg: 25,
    biomassGainKg: 4.2,
    conversionEfficiencyPct: 16.8,
    notes: 'Substrat halus penetasan awal fase telur – baby maggot.',
    isSharedHubFeed: true,
    createdAtLabel: '6 hari lalu',
  },
  {
    id: 'feed_init_02',
    ownerId: 'hub_system',
    batchId: 'batch_bsf_02',
    batchCode: 'BSF-2026-A02',
    hubName: 'Hub Biokonversi Islamicity',
    feedType: 'Sayur & Buah',
    quantityKg: 140,
    biomassGainKg: 28.0,
    conversionEfficiencyPct: 20.0,
    notes: 'Pakan cacah 5-DOL dari sisa dapur Klaster Melati.',
    isSharedHubFeed: true,
    createdAtLabel: '4 hari lalu',
  },
  {
    id: 'feed_init_03',
    ownerId: 'hub_system',
    batchId: 'batch_bsf_02',
    batchCode: 'BSF-2026-A02',
    hubName: 'Hub Biokonversi Islamicity',
    feedType: 'Sisa Masakan',
    quantityKg: 170,
    biomassGainKg: 37.4,
    conversionEfficiencyPct: 22.0,
    notes: 'Peningkatan rasio konversi fase baby maggot usia 7 hari.',
    isSharedHubFeed: true,
    createdAtLabel: '2 hari lalu',
  },
  {
    id: 'feed_init_04',
    ownerId: 'hub_system',
    batchId: 'batch_bsf_03',
    batchCode: 'BSF-2026-B04',
    hubName: 'Sentra Organik TamanKuliner',
    feedType: 'Limbah Pasar Organik',
    quantityKg: 620,
    biomassGainKg: 142.6,
    conversionEfficiencyPct: 23.0,
    notes: 'Pemberian pakan intensif larva dewasa di biopond utama.',
    isSharedHubFeed: true,
    createdAtLabel: 'Kemarin · 14:20',
  },
  {
    id: 'feed_init_05',
    ownerId: 'hub_system',
    batchId: 'batch_bsf_03',
    batchCode: 'BSF-2026-B04',
    hubName: 'Sentra Organik TamanKuliner',
    feedType: 'Ampas Kopi & Teh',
    quantityKg: 420,
    biomassGainKg: 105.0,
    conversionEfficiencyPct: 25.0,
    notes: 'Campuran ampas gerai TamanKuliner menurunkan bau amonia.',
    isSharedHubFeed: true,
    createdAtLabel: 'Hari ini · 08:15',
  },
  {
    id: 'feed_init_06',
    ownerId: 'hub_system',
    batchId: 'batch_bsf_04',
    batchCode: 'BSF-2026-C07',
    hubName: 'Hub Biokonversi Islamicity',
    feedType: 'Sayur & Buah',
    quantityKg: 260,
    biomassGainKg: 59.8,
    conversionEfficiencyPct: 23.0,
    notes: 'Pakan penutup menjelang migrasi prepupa.',
    isSharedHubFeed: true,
    createdAtLabel: 'Hari ini · 09:30',
  },
];

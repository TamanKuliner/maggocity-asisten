/**
 * MaggoCity Firestore Security Rules Adversarial Verification Suite ("Dirty Dozen")
 * Maps each of the 12 security invariants from security_spec.md to rule assertions.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'list';
  payload: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on UserProfile',
    collection: 'users',
    operation: 'create',
    payload: {
      uid: 'user_a',
      displayName: 'Warga A',
      segment: 'rumah_tangga',
      points: 0,
      streakDays: 0,
      totalWasteKg: 0,
      isAdmin: true,
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Spoofed Owner on WasteReport',
    collection: 'wasteReports',
    operation: 'create',
    payload: {
      ownerId: 'user_victim',
      reporterName: 'Spoofer',
      sourceType: 'rumah_tangga',
      category: 'Sayur & Buah',
      weightKg: 5,
      zoneAddress: 'Jl. Islamicity No. 1',
      scheduledSlot: 'Pagi 08:00-10:00',
      status: 'Menunggu Kurir',
      pointsEarned: 75,
      lat: -6.2,
      lng: 106.8,
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Email Admin Spoof',
    collection: 'admins',
    operation: 'list',
    payload: { email: 'tamankuliner.islamicity@gmail.com', email_verified: false },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Oversized ID Poisoning',
    collection: 'maggotBatches',
    operation: 'create',
    payload: { docIdLength: 1500 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Oversized String DoW on zoneAddress',
    collection: 'wasteReports',
    operation: 'create',
    payload: { zoneAddress: 'X'.repeat(20000) },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Negative Weight Manipulation',
    collection: 'wasteReports',
    operation: 'create',
    payload: { weightKg: -50 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Mutating Terminal DigitalTransaction',
    collection: 'transactions',
    operation: 'update',
    payload: { existingStatus: 'Lunas', newStatus: 'Menunggu' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Mutating Immutable createdAt on MaggotBatch',
    collection: 'maggotBatches',
    operation: 'update',
    payload: { createdAt: 'TAMPERED_TIMESTAMP' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Client Timestamp Forgery on Notification',
    collection: 'notifications',
    operation: 'create',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'PII Scraping List on Users',
    collection: 'users',
    operation: 'list',
    payload: { callerRole: 'warga' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Array Type Poisoning on Leaderboard Badges',
    collection: 'leaderboard',
    operation: 'create',
    payload: { badges: [12345] },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Ghost Status Enum on WasteReport',
    collection: 'wasteReports',
    operation: 'update',
    payload: { status: 'HackedStatus' },
    expectedResult: 'PERMISSION_DENIED',
  },
];

import { useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Accessibility,
  BarChart3,
  Bell,
  Bot,
  Bug,
  CloudUpload,
  Gift,
  LayoutDashboard,
  LogOut,
  MapPin,
  Moon,
  Sun,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  AppNotification,
  DigitalTransaction,
  evaluateBatchEnvironment,
  FeedLog,
  FeedType,
  FleetUnit,
  FontScaleOption,
  INITIAL_BATCHES,
  INITIAL_FEED_LOGS,
  INITIAL_FLEET,
  INITIAL_IOT_ISSUES,
  INITIAL_LEADERBOARD,
  INITIAL_REPORTS,
  IotIssueSeverity,
  IotIssueType,
  IotTechnicalIssue,
  LeaderboardEntry,
  MAGGOT_STAGES,
  MaggotBatch,
  MaggotStage,
  PaymentMethod,
  RewardRedemption,
  SiklusKitaLog,
  WasteCategory,
  WasteReport,
  WasteSourceType,
} from './types/maggocity';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OverviewHub } from './components/OverviewHub';
import { MaggotLifecyclePanel } from './components/MaggotLifecyclePanel';
import { WasteReportDispatch } from './components/WasteReportDispatch';
import { RewardsBankSampah } from './components/RewardsBankSampah';
import { ImpactMonthlyReport } from './components/ImpactMonthlyReport';
import {
  AccessibilityModal,
  NotificationsDrawer,
} from './components/SupportAndA11y';
import { SmartVirtualAssistant } from './components/SmartVirtualAssistant';

type TabKey = 'overview' | 'lifecycle' | 'dispatch' | 'rewards' | 'reports';

const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif_init_1',
    ownerId: 'preview',
    title: 'Jadwal Jemput Pagi TamanKuliner',
    body: 'Armada EV-01 dijadwalkan menjemput sisa sayur & buah pukul 08:30 WIB.',
    category: 'jadwal',
    isRead: false,
    createdAtLabel: '08:00 WIB',
  },
  {
    id: 'notif_init_2',
    ownerId: 'preview',
    title: 'Sinkronisasi SiklusKita Aktif',
    body: 'Data biomassa Hub Islamicity dan 3 antrean jemput terhubung otomatis.',
    category: 'sikluskita',
    isRead: false,
    createdAtLabel: '07:45 WIB',
  },
  {
    id: 'notif_init_maint_1',
    ownerId: 'preview',
    title: 'Alert Maintenance Hub · BSF-2026-E01',
    body: 'Kelembaban chamber 78% melebihi rentang optimal (65–75%) di Kandang Kawin & Oviposisi. Tim Maintenance Hub dinotifikasi otomatis.',
    category: 'maintenance',
    isRead: false,
    createdAtLabel: '09:10 WIB',
  },
];

function createDocId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function MainApp() {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Theme & Accessibility states
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('maggocity_dark') === 'true';
    } catch {
      return false;
    }
  });
  const [fontScale, setFontScale] = useState<FontScaleOption>('normal');
  const [highContrast, setHighContrast] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  // Drawers & Banners
  const [supportOpen, setSupportOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [a11yOpen, setA11yOpen] = useState(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Operational data states
  const [batches, setBatches] = useState<MaggotBatch[]>(INITIAL_BATCHES);
  const [iotIssues, setIotIssues] = useState<IotTechnicalIssue[]>(INITIAL_IOT_ISSUES);
  const [feedLogs, setFeedLogs] = useState<FeedLog[]>(INITIAL_FEED_LOGS);
  const [reports, setReports] = useState<WasteReport[]>(INITIAL_REPORTS);
  const [fleet, setFleet] = useState<FleetUnit[]>(INITIAL_FLEET);
  const [liveTracking, setLiveTracking] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(INITIAL_LEADERBOARD);
  const [redemptions, setRedemptions] = useState<RewardRedemption[]>([]);
  const [transactions, setTransactions] = useState<DigitalTransaction[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [siklusLogs, setSiklusLogs] = useState<SiklusKitaLog[]>([
    {
      id: 'sync_init_1',
      ownerId: 'preview',
      hubCode: 'HUB-ISLAMICITY-01',
      syncedWasteKg: 76.9,
      syncedBatchesCount: 6,
      syncStatus: 'Tersinkron',
      isSharedSync: true,
      createdAtLabel: '08:10 WIB',
    },
  ]);

  const [userPoints, setUserPoints] = useState(2450);
  const [streakDays, setStreakDays] = useState(14);
  const [totalWasteManagedKg, setTotalWasteManagedKg] = useState(163.4);
  const [isSyncingSiklus, setIsSyncingSiklus] = useState(false);
  const [pushPermission, setPushPermission] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  // Listen to Google Maps quota events
  useEffect(() => {
    const handler = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Apply dark mode & accessibility classes on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', darkMode);
    root.classList.toggle('high-contrast', highContrast);
    root.classList.toggle('reduce-motion', reduceMotion);
    root.classList.remove('font-scale-large', 'font-scale-xlarge');
    if (fontScale === 'large') root.classList.add('font-scale-large');
    if (fontScale === 'xlarge') root.classList.add('font-scale-xlarge');
    try {
      localStorage.setItem('maggocity_dark', String(darkMode));
    } catch {
      // Ignore storage error
    }
  }, [darkMode, highContrast, reduceMotion, fontScale]);

  // Live Fleet GPS Simulation (client-side only, no Firestore writes in interval)
  useEffect(() => {
    if (!liveTracking) return;
    const timer = setInterval(() => {
      setFleet((prev) =>
        prev.map((unit, idx) => {
          const stepLat = idx === 0 ? -0.0003 : 0.00025;
          const stepLng = idx === 0 ? -0.00025 : -0.0003;
          const nextLat =
            Math.abs(unit.lat - -6.2383) > 0.012 ? -6.2351 : unit.lat + stepLat;
          const nextLng =
            Math.abs(unit.lng - 106.6324) > 0.012 ? 106.6301 : unit.lng + stepLng;
          return {
            ...unit,
            lat: Number(nextLat.toFixed(5)),
            lng: Number(nextLng.toFixed(5)),
            etaMinutes: unit.etaMinutes <= 2 ? 12 : unit.etaMinutes - 1,
          };
        })
      );
    }, 2500);
    return () => clearInterval(timer);
  }, [liveTracking]);

  // Firebase Auth Listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Ensure user profile & leaderboard entry exist upon sign-in
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;
    const userEmail = user.email ?? '';
    const displayName = (user.displayName || userEmail.split('@')[0] || 'Pengguna MaggoCity').slice(
      0,
      80
    );

    async function ensureProfile() {
      const userRef = doc(db, 'users', uid);
      try {
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, {
            uid,
            displayName,
            email: userEmail,
            segment: 'tamankuliner',
            points: 2450,
            streakDays: 14,
            totalWasteKg: 163.4,
            highContrast: false,
            fontScale: 'normal',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(db, 'leaderboard', uid), {
            uid,
            displayName,
            segment: 'tamankuliner',
            points: 2450,
            streakDays: 14,
            totalWasteKg: 163.4,
            badges: ['Pemilah Konsisten', 'Pahlawan TamanKuliner'],
            isPublic: true,
            updatedAt: serverTimestamp(),
          });
        } else {
          const data = snap.data();
          if (typeof data.points === 'number') setUserPoints(data.points);
          if (typeof data.streakDays === 'number') setStreakDays(data.streakDays);
          if (typeof data.totalWasteKg === 'number') setTotalWasteManagedKg(data.totalWasteKg);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
      }
    }

    void ensureProfile();
  }, [authReady, user]);

  // Subscribe to Firestore collections when authenticated
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;

    const unsubs: Array<() => void> = [];

    // 1. Shared Maggot Batches
    const qBatches = query(
      collection(db, 'maggotBatches'),
      where('isSharedHub', '==', true),
      limit(50)
    );
    unsubs.push(
      onSnapshot(
        qBatches,
        (snap) => {
          if (!snap.empty) {
            setBatches(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<MaggotBatch, 'id'>),
              }))
            );
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'maggotBatches')
      )
    );

    // 2. User Waste Reports
    const qReports = query(
      collection(db, 'wasteReports'),
      where('ownerId', '==', uid),
      limit(50)
    );
    unsubs.push(
      onSnapshot(
        qReports,
        (snap) => {
          if (!snap.empty) {
            setReports(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<WasteReport, 'id'>),
              }))
            );
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'wasteReports')
      )
    );

    // 3. Public Leaderboard
    const qLeaderboard = query(
      collection(db, 'leaderboard'),
      where('isPublic', '==', true),
      limit(20)
    );
    unsubs.push(
      onSnapshot(
        qLeaderboard,
        (snap) => {
          if (!snap.empty) {
            const list = snap.docs
              .map((d) => d.data() as LeaderboardEntry)
              .sort((a, b) => b.points - a.points);
            setLeaderboard(list);
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'leaderboard')
      )
    );

    // 4. Redemptions
    const qRedemptions = query(
      collection(db, 'redemptions'),
      where('ownerId', '==', uid),
      limit(25)
    );
    unsubs.push(
      onSnapshot(
        qRedemptions,
        (snap) => {
          setRedemptions(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<RewardRedemption, 'id'>),
              createdAtLabel: 'Tersimpan',
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'redemptions')
      )
    );

    // 5. Digital Transactions
    const qTx = query(
      collection(db, 'transactions'),
      where('ownerId', '==', uid),
      limit(25)
    );
    unsubs.push(
      onSnapshot(
        qTx,
        (snap) => {
          setTransactions(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<DigitalTransaction, 'id'>),
              createdAtLabel: 'Tersimpan',
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'transactions')
      )
    );

    // 6. Notifications
    const qNotifs = query(
      collection(db, 'notifications'),
      where('ownerId', '==', uid),
      limit(30)
    );
    unsubs.push(
      onSnapshot(
        qNotifs,
        (snap) => {
          if (!snap.empty) {
            setNotifications(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<AppNotification, 'id'>),
                createdAtLabel: 'Real-time',
              }))
            );
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
      )
    );

    // 7. SiklusKita Logs
    const qSync = query(
      collection(db, 'siklusKitaLogs'),
      where('isSharedSync', '==', true),
      limit(20)
    );
    unsubs.push(
      onSnapshot(
        qSync,
        (snap) => {
          if (!snap.empty) {
            setSiklusLogs(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<SiklusKitaLog, 'id'>),
                createdAtLabel: 'Tersinkron',
              }))
            );
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'siklusKitaLogs')
      )
    );

    // 8. IoT Technical Issues per Batch
    const qIotIssues = query(
      collection(db, 'iotIssues'),
      where('isSharedHubIssue', '==', true),
      limit(50)
    );
    unsubs.push(
      onSnapshot(
        qIotIssues,
        (snap) => {
          if (!snap.empty) {
            setIotIssues(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<IotTechnicalIssue, 'id'>),
                createdAtLabel: 'Real-time',
              }))
            );
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'iotIssues')
      )
    );

    // 9. Organic Feed Logs
    const qFeedLogs = query(
      collection(db, 'feedLogs'),
      where('isSharedHubFeed', '==', true),
      limit(50)
    );
    unsubs.push(
      onSnapshot(
        qFeedLogs,
        (snap) => {
          if (!snap.empty) {
            setFeedLogs(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<FeedLog, 'id'>),
                createdAtLabel: 'Real-time',
              }))
            );
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'feedLogs')
      )
    );

    return () => unsubs.forEach((fn) => fn());
  }, [authReady, user]);

  function triggerPushToast(title: string, body: string, category: AppNotification['category']) {
    const newNotif: AppNotification = {
      id: createDocId('notif'),
      ownerId: user?.uid ?? 'preview',
      title: title.slice(0, 100),
      body: body.slice(0, 240),
      category,
      isRead: false,
      createdAtLabel: 'Baru saja',
    };
    setNotifications((prev) => [newNotif, ...prev]);

    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification(title, { body });
    }

    if (user) {
      const notifRef = doc(db, 'notifications', newNotif.id);
      void setDoc(notifRef, {
        ownerId: user.uid,
        title: newNotif.title,
        body: newNotif.body,
        category: newNotif.category,
        isRead: false,
        createdAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `notifications/${newNotif.id}`));
    }
  }

  async function handleSignIn() {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    }
  }

  async function handleSeedCloudData() {
    if (!user) return;
    const uid = user.uid;
    try {
      for (const b of INITIAL_BATCHES.slice(0, 4)) {
        const batchId = `${b.id}_${uid.slice(0, 6)}`;
        await setDoc(doc(db, 'maggotBatches', batchId), {
          ownerId: uid,
          batchCode: b.batchCode,
          stage: b.stage,
          hubName: b.hubName,
          trayCount: b.trayCount,
          eggGrams: b.eggGrams,
          biomassKg: b.biomassKg,
          feedInputKg: b.feedInputKg,
          tempC: b.tempC,
          humidityPct: b.humidityPct,
          moisturePct: b.moisturePct,
          ammoniaPpm: b.ammoniaPpm,
          autoWorkflow: b.autoWorkflow,
          isSharedHub: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      triggerPushToast(
        'Data Hub Tersimpan ke Cloud',
        '4 batch awal Maggot BSF berhasil disinkronkan ke Firestore.',
        'sikluskita'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'maggotBatches');
    }
  }

  async function handleCreateBatch(input: {
    batchCode: string;
    stage: MaggotStage;
    hubName: string;
    trayCount: number;
    eggGrams: number;
    biomassKg: number;
    feedInputKg: number;
  }) {
    const id = createDocId('batch');
    const newBatch: MaggotBatch = {
      id,
      ownerId: user?.uid ?? 'preview',
      batchCode: input.batchCode,
      stage: input.stage,
      hubName: input.hubName,
      trayCount: input.trayCount,
      eggGrams: input.eggGrams,
      biomassKg: input.biomassKg,
      feedInputKg: input.feedInputKg,
      tempC: 29.5,
      humidityPct: 70,
      moisturePct: 66,
      ammoniaPpm: 9,
      autoWorkflow: true,
      isSharedHub: true,
      createdAtLabel: 'Baru saja',
    };

    if (user) {
      try {
        await setDoc(doc(db, 'maggotBatches', id), {
          ownerId: user.uid,
          batchCode: newBatch.batchCode,
          stage: newBatch.stage,
          hubName: newBatch.hubName,
          trayCount: newBatch.trayCount,
          eggGrams: newBatch.eggGrams,
          biomassKg: newBatch.biomassKg,
          feedInputKg: newBatch.feedInputKg,
          tempC: newBatch.tempC,
          humidityPct: newBatch.humidityPct,
          moisturePct: newBatch.moisturePct,
          ammoniaPpm: newBatch.ammoniaPpm,
          autoWorkflow: true,
          isSharedHub: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `maggotBatches/${id}`);
      }
    } else {
      setBatches((prev) => [newBatch, ...prev]);
    }
  }

  async function handleAdvanceStage(batch: MaggotBatch) {
    const nextIdx = (MAGGOT_STAGES.indexOf(batch.stage) + 1) % MAGGOT_STAGES.length;
    const nextStage = MAGGOT_STAGES[nextIdx];
    const nextBiomass =
      nextStage === 'Telur' ? 3.5 : Number((batch.biomassKg * 1.18).toFixed(1));

    if (user && batch.ownerId === user.uid) {
      try {
        await updateDoc(doc(db, 'maggotBatches', batch.id), {
          stage: nextStage,
          biomassKg: nextBiomass,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `maggotBatches/${batch.id}`);
      }
    } else {
      setBatches((prev) =>
        prev.map((b) =>
          b.id === batch.id ? { ...b, stage: nextStage, biomassKg: nextBiomass } : b
        )
      );
    }
  }

  async function handleToggleWorkflow(batch: MaggotBatch) {
    const nextAuto = !batch.autoWorkflow;
    if (user && batch.ownerId === user.uid) {
      try {
        await updateDoc(doc(db, 'maggotBatches', batch.id), {
          autoWorkflow: nextAuto,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `maggotBatches/${batch.id}`);
      }
    } else {
      setBatches((prev) =>
        prev.map((b) => (b.id === batch.id ? { ...b, autoWorkflow: nextAuto } : b))
      );
    }
  }

  async function handleCreateIotIssue(input: {
    batch: MaggotBatch;
    issueType: IotIssueType;
    severity: IotIssueSeverity;
    description: string;
  }) {
    const id = createDocId('iot');
    const env = evaluateBatchEnvironment(input.batch.tempC, input.batch.humidityPct);
    const outOfRangeTriggered = !env.isOptimal;
    const notifiedTeam = 'Tim Maintenance Hub';
    const cleanDescription = input.description.trim().slice(0, 240);

    const newIssue: IotTechnicalIssue = {
      id,
      ownerId: user?.uid ?? 'preview',
      batchId: input.batch.id,
      batchCode: input.batch.batchCode,
      hubName: input.batch.hubName,
      issueType: input.issueType,
      severity: outOfRangeTriggered ? 'Kritis' : input.severity,
      description: cleanDescription,
      tempC: input.batch.tempC,
      humidityPct: input.batch.humidityPct,
      outOfRangeTriggered,
      notifiedTeam,
      status: 'Dilaporkan',
      isSharedHubIssue: true,
      createdAtLabel: 'Baru saja',
    };

    if (user) {
      try {
        await setDoc(doc(db, 'iotIssues', id), {
          ownerId: user.uid,
          batchId: newIssue.batchId,
          batchCode: newIssue.batchCode,
          hubName: newIssue.hubName,
          issueType: newIssue.issueType,
          severity: newIssue.severity,
          description: newIssue.description,
          tempC: newIssue.tempC,
          humidityPct: newIssue.humidityPct,
          outOfRangeTriggered: newIssue.outOfRangeTriggered,
          notifiedTeam,
          status: 'Dilaporkan',
          isSharedHubIssue: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `iotIssues/${id}`);
      }
    } else {
      setIotIssues((prev) => [newIssue, ...prev]);
    }

    triggerPushToast(
      `Kendala IoT ${newIssue.batchCode} → ${notifiedTeam}`,
      `${newIssue.issueType} (${newIssue.severity}): ${newIssue.description}`,
      'maintenance'
    );
  }

  async function handleUpdateBatchTelemetry(
    batch: MaggotBatch,
    telemetry: { tempC: number; humidityPct: number; ammoniaPpm: number }
  ) {
    const prevEnv = evaluateBatchEnvironment(batch.tempC, batch.humidityPct);
    const nextEnv = evaluateBatchEnvironment(telemetry.tempC, telemetry.humidityPct);

    if (user && batch.ownerId === user.uid) {
      try {
        await updateDoc(doc(db, 'maggotBatches', batch.id), {
          tempC: telemetry.tempC,
          humidityPct: telemetry.humidityPct,
          ammoniaPpm: telemetry.ammoniaPpm,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `maggotBatches/${batch.id}`);
      }
    } else {
      setBatches((prev) =>
        prev.map((b) =>
          b.id === batch.id
            ? {
                ...b,
                tempC: telemetry.tempC,
                humidityPct: telemetry.humidityPct,
                ammoniaPpm: telemetry.ammoniaPpm,
              }
            : b
        )
      );
    }

    if (!nextEnv.isOptimal) {
      const autoIssueType: IotIssueType = nextEnv.tempOutOfRange
        ? 'Sensor Suhu Drift'
        : 'Sensor Kelembaban Error';
      const autoDescription = `Deteksi otomatis IoT: ${nextEnv.summary} di ${batch.hubName}. Tim Maintenance Hub segera menindaklanjuti.`;
      const autoId = createDocId('iot');
      const autoIssue: IotTechnicalIssue = {
        id: autoId,
        ownerId: user?.uid ?? 'preview',
        batchId: batch.id,
        batchCode: batch.batchCode,
        hubName: batch.hubName,
        issueType: autoIssueType,
        severity: 'Kritis',
        description: autoDescription.slice(0, 240),
        tempC: telemetry.tempC,
        humidityPct: telemetry.humidityPct,
        outOfRangeTriggered: true,
        notifiedTeam: 'Tim Maintenance Hub',
        status: 'Dilaporkan',
        isSharedHubIssue: true,
        createdAtLabel: 'Baru saja',
      };

      if (user) {
        try {
          await setDoc(doc(db, 'iotIssues', autoId), {
            ownerId: user.uid,
            batchId: autoIssue.batchId,
            batchCode: autoIssue.batchCode,
            hubName: autoIssue.hubName,
            issueType: autoIssue.issueType,
            severity: 'Kritis',
            description: autoIssue.description,
            tempC: autoIssue.tempC,
            humidityPct: autoIssue.humidityPct,
            outOfRangeTriggered: true,
            notifiedTeam: 'Tim Maintenance Hub',
            status: 'Dilaporkan',
            isSharedHubIssue: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `iotIssues/${autoId}`);
        }
      } else {
        setIotIssues((prev) => [autoIssue, ...prev]);
      }

      triggerPushToast(
        `Alert Otomatis Tim Maintenance Hub · ${batch.batchCode}`,
        `${nextEnv.summary}. Tiket kendala teknis IoT dibuat otomatis untuk Tim Maintenance Hub.`,
        'maintenance'
      );
    } else if (!prevEnv.isOptimal && nextEnv.isOptimal) {
      triggerPushToast(
        `Parameter Optimal Pulih · ${batch.batchCode}`,
        `Suhu ${telemetry.tempC}°C & kelembaban ${telemetry.humidityPct}% kembali dalam rentang optimal (28–31°C · 65–75%).`,
        'maintenance'
      );
    }
  }

  async function handleAdvanceIotIssueStatus(issue: IotTechnicalIssue) {
    const nextStatus =
      issue.status === 'Dilaporkan'
        ? 'Ditangani Teknisi'
        : issue.status === 'Ditangani Teknisi'
          ? 'Selesai'
          : 'Selesai';
    if (nextStatus === issue.status) return;

    if (user && issue.ownerId === user.uid) {
      try {
        await updateDoc(doc(db, 'iotIssues', issue.id), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `iotIssues/${issue.id}`);
      }
    } else {
      setIotIssues((prev) =>
        prev.map((item) => (item.id === issue.id ? { ...item, status: nextStatus } : item))
      );
    }

    triggerPushToast(
      `Status Maintenance IoT ${issue.batchCode}: ${nextStatus}`,
      `${issue.issueType} di ${issue.hubName} diperbarui oleh Tim Maintenance Hub.`,
      'maintenance'
    );
  }

  async function handleAddFeedLog(input: {
    batch: MaggotBatch;
    feedType: FeedType;
    quantityKg: number;
    biomassGainKg: number;
    notes: string;
  }) {
    const id = createDocId('feed');
    const efficiencyPct =
      input.quantityKg > 0
        ? Number(((input.biomassGainKg / input.quantityKg) * 100).toFixed(1))
        : 0;
    const cleanNotes = input.notes.trim().slice(0, 160);

    const newLog: FeedLog = {
      id,
      ownerId: user?.uid ?? 'preview',
      batchId: input.batch.id,
      batchCode: input.batch.batchCode,
      hubName: input.batch.hubName,
      feedType: input.feedType,
      quantityKg: input.quantityKg,
      biomassGainKg: input.biomassGainKg,
      conversionEfficiencyPct: Math.min(100, Math.max(0, efficiencyPct)),
      notes: cleanNotes,
      isSharedHubFeed: true,
      createdAtLabel: 'Baru saja',
    };

    const nextFeedInputKg = Number((input.batch.feedInputKg + input.quantityKg).toFixed(1));
    const nextBiomassKg = Number((input.batch.biomassKg + input.biomassGainKg).toFixed(1));

    if (user) {
      try {
        await setDoc(doc(db, 'feedLogs', id), {
          ownerId: user.uid,
          batchId: newLog.batchId,
          batchCode: newLog.batchCode,
          hubName: newLog.hubName,
          feedType: newLog.feedType,
          quantityKg: newLog.quantityKg,
          biomassGainKg: newLog.biomassGainKg,
          conversionEfficiencyPct: newLog.conversionEfficiencyPct,
          notes: newLog.notes,
          isSharedHubFeed: true,
          createdAt: serverTimestamp(),
        });
        if (input.batch.ownerId === user.uid) {
          await updateDoc(doc(db, 'maggotBatches', input.batch.id), {
            feedInputKg: nextFeedInputKg,
            biomassKg: nextBiomassKg,
            updatedAt: serverTimestamp(),
          });
        } else {
          setBatches((prev) =>
            prev.map((b) =>
              b.id === input.batch.id
                ? { ...b, feedInputKg: nextFeedInputKg, biomassKg: nextBiomassKg }
                : b
            )
          );
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `feedLogs/${id}`);
      }
    } else {
      setFeedLogs((prev) => [newLog, ...prev]);
      setBatches((prev) =>
        prev.map((b) =>
          b.id === input.batch.id
            ? { ...b, feedInputKg: nextFeedInputKg, biomassKg: nextBiomassKg }
            : b
        )
      );
    }

    triggerPushToast(
      `Pakan Tercatat · ${input.batch.batchCode}`,
      `${input.quantityKg} kg ${input.feedType} menghasilkan +${input.biomassGainKg} kg biomassa (${newLog.conversionEfficiencyPct}% efisiensi).`,
      'sikluskita'
    );
  }

  async function handleCreateWasteReport(input: {
    reporterName: string;
    sourceType: WasteSourceType;
    category: WasteCategory;
    weightKg: number;
    zoneAddress: string;
    scheduledSlot: string;
  }) {
    const id = createDocId('rep');
    const pointsEarned = Math.round(input.weightKg * 15);
    const latOffset = (Math.random() - 0.5) * 0.012;
    const lngOffset = (Math.random() - 0.5) * 0.012;

    const newReport: WasteReport = {
      id,
      ownerId: user?.uid ?? 'preview',
      reporterName: input.reporterName,
      sourceType: input.sourceType,
      category: input.category,
      weightKg: input.weightKg,
      zoneAddress: input.zoneAddress,
      scheduledSlot: input.scheduledSlot,
      status: 'Menunggu Kurir',
      pointsEarned,
      lat: Number((-6.2383 + latOffset).toFixed(5)),
      lng: Number((106.6324 + lngOffset).toFixed(5)),
      createdAtLabel: 'Baru saja',
    };

    const nextPoints = userPoints + pointsEarned;
    const nextTotalWaste = Number((totalWasteManagedKg + input.weightKg).toFixed(1));
    const nextStreak = streakDays + 1;

    setUserPoints(nextPoints);
    setTotalWasteManagedKg(nextTotalWaste);
    setStreakDays(nextStreak);

    if (user) {
      try {
        await setDoc(doc(db, 'wasteReports', id), {
          ownerId: user.uid,
          reporterName: newReport.reporterName,
          sourceType: newReport.sourceType,
          category: newReport.category,
          weightKg: newReport.weightKg,
          zoneAddress: newReport.zoneAddress,
          scheduledSlot: newReport.scheduledSlot,
          status: 'Menunggu Kurir',
          pointsEarned,
          lat: newReport.lat,
          lng: newReport.lng,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'users', user.uid), {
          points: nextPoints,
          streakDays: nextStreak,
          totalWasteKg: nextTotalWaste,
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'leaderboard', user.uid), {
          points: nextPoints,
          streakDays: nextStreak,
          totalWasteKg: nextTotalWaste,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `wasteReports/${id}`);
      }
    } else {
      setReports((prev) => [newReport, ...prev]);
    }

    triggerPushToast(
      `Jadwal Jemput Terkonfirmasi (${input.scheduledSlot})`,
      `Kurir GPS menerima order ${input.weightKg} kg ${input.category} dari ${input.reporterName}. +${pointsEarned} MaggoPoints!`,
      'jadwal'
    );
  }

  async function handleAdvancePickupStatus(report: WasteReport) {
    const seq: WasteReport['status'][] = [
      'Menunggu Kurir',
      'Kurir Menuju Lokasi',
      'Sedang Ditimbang',
      'Diproses di Hub BSF',
    ];
    const idx = seq.indexOf(report.status);
    if (idx < 0 || idx >= seq.length - 1) return;
    const nextStatus = seq[idx + 1];

    if (user && report.ownerId === user.uid) {
      try {
        await updateDoc(doc(db, 'wasteReports', report.id), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `wasteReports/${report.id}`);
      }
    } else {
      setReports((prev) =>
        prev.map((r) => (r.id === report.id ? { ...r, status: nextStatus } : r))
      );
    }

    triggerPushToast(
      `Pembaruan Pengiriman: ${nextStatus}`,
      `${report.reporterName} (${report.weightKg} kg) kini berstatus ${nextStatus}.`,
      'kurir'
    );
  }

  function handleDispatchCourierAlert(fleetUnit: FleetUnit) {
    setLiveTracking(true);
    triggerPushToast(
      `Notifikasi Kurir GPS: ${fleetUnit.name}`,
      `${fleetUnit.driverName} (${fleetUnit.vehicleType}) menuju ${fleetUnit.activeRouteStop}, ETA ${fleetUnit.etaMinutes} menit.`,
      'kurir'
    );
  }

  async function handleRescheduleReport(report: WasteReport, nextSlot: string) {
    const cleanSlot = nextSlot.slice(0, 60);
    if (user && report.ownerId === user.uid) {
      try {
        await updateDoc(doc(db, 'wasteReports', report.id), {
          scheduledSlot: cleanSlot,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `wasteReports/${report.id}`);
      }
    } else {
      setReports((prev) =>
        prev.map((r) => (r.id === report.id ? { ...r, scheduledSlot: cleanSlot } : r))
      );
    }

    triggerPushToast(
      `Smart Reschedule: ${cleanSlot}`,
      `Jadwal jemput ${report.reporterName} (${report.weightKg} kg) dipindahkan dari ${report.scheduledSlot} ke ${cleanSlot} karena keterlambatan rute.`,
      'jadwal'
    );
  }

  async function handleRescheduleAllDelayed(
    items: Array<{ report: WasteReport; nextSlot: string }>
  ) {
    for (const item of items) {
      const cleanSlot = item.nextSlot.slice(0, 60);
      if (user && item.report.ownerId === user.uid) {
        try {
          await updateDoc(doc(db, 'wasteReports', item.report.id), {
            scheduledSlot: cleanSlot,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `wasteReports/${item.report.id}`);
        }
      } else {
        setReports((prev) =>
          prev.map((r) =>
            r.id === item.report.id ? { ...r, scheduledSlot: cleanSlot } : r
          )
        );
      }
    }

    triggerPushToast(
      `Smart Reschedule Massal (${items.length} Jadwal)`,
      `${items.length} jadwal penjemputan terdampak keterlambatan rute berhasil dipindahkan otomatis ke slot berikutnya.`,
      'jadwal'
    );
  }

  function handleToggleFleetDelay(fleetId: string) {
    const target = fleet.find((u) => u.id === fleetId);
    if (!target) return;
    const currentlyDelayed = (target.delayMinutes ?? 0) >= 15 || target.etaMinutes >= 25;

    setFleet((prev) =>
      prev.map((unit) => {
        if (unit.id !== fleetId) return unit;
        if (currentlyDelayed) {
          return {
            ...unit,
            delayMinutes: 0,
            delayReason: undefined,
            etaMinutes: unit.id === 'fleet_ev_01' ? 7 : 14,
            statusLabel: `Menuju ${unit.activeRouteStop}`,
          };
        }
        return {
          ...unit,
          delayMinutes: 25,
          delayReason:
            unit.id === 'fleet_ev_01'
              ? 'Hambatan rute gerai TamanKuliner Blok A'
              : 'Antrean bongkar muat & kepadatan Jl. Raya Serpong',
          etaMinutes: 32,
          statusLabel: `Terlambat +25 mnt · ${unit.activeRouteStop}`,
        };
      })
    );

    if (currentlyDelayed) {
      triggerPushToast(
        `Rute ${target.name} Kembali Normal`,
        `${target.driverName} melanjutkan rute menuju ${target.activeRouteStop} tanpa hambatan.`,
        'kurir'
      );
    } else {
      triggerPushToast(
        `Keterlambatan Rute ${target.name} (+25 mnt)`,
        `Smart Reschedule aktif menyarankan slot penjemputan berikutnya untuk titik jemput terdampak.`,
        'kurir'
      );
    }
  }

  async function handleRedeemReward(partnerName: string, rewardItem: string, pointsCost: number) {
    if (userPoints < pointsCost) return;
    const id = createDocId('rdm');
    const voucherCode = `BS-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const nextPoints = userPoints - pointsCost;
    setUserPoints(nextPoints);

    const record: RewardRedemption = {
      id,
      ownerId: user?.uid ?? 'preview',
      partnerName,
      rewardItem,
      pointsSpent: pointsCost,
      voucherCode,
      status: 'Aktif',
      createdAtLabel: 'Baru saja',
    };

    if (user) {
      try {
        await setDoc(doc(db, 'redemptions', id), {
          ownerId: user.uid,
          partnerName,
          rewardItem,
          pointsSpent: pointsCost,
          voucherCode,
          status: 'Aktif',
          createdAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'users', user.uid), {
          points: nextPoints,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `redemptions/${id}`);
      }
    } else {
      setRedemptions((prev) => [record, ...prev]);
    }

    triggerPushToast(
      'Voucher Bank Sampah Terbit',
      `Tukar ${pointsCost} pts untuk ${rewardItem} (${voucherCode}) di ${partnerName}.`,
      'poin'
    );
  }

  async function handlePayDigital(itemLabel: string, method: PaymentMethod, amountIdr: number) {
    const id = createDocId('tx');
    const referenceCode = `PAY-${Date.now().toString(36).toUpperCase()}`;
    const tx: DigitalTransaction = {
      id,
      ownerId: user?.uid ?? 'preview',
      itemLabel,
      paymentMethod: method,
      amountIdr,
      status: 'Lunas',
      referenceCode,
      createdAtLabel: 'Baru saja',
    };

    if (user) {
      try {
        await setDoc(doc(db, 'transactions', id), {
          ownerId: user.uid,
          itemLabel,
          paymentMethod: method,
          amountIdr,
          status: 'Lunas',
          referenceCode,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `transactions/${id}`);
      }
    } else {
      setTransactions((prev) => [tx, ...prev]);
    }

    triggerPushToast(
      `Pembayaran ${method} Lunas`,
      `${itemLabel} senilai Rp${amountIdr.toLocaleString('id-ID')} terverifikasi (${referenceCode}).`,
      'poin'
    );
  }

  async function handleSyncSiklusKita() {
    setIsSyncingSiklus(true);
    try {
      const response = await fetch('/api/sikluskita/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hubCode: 'HUB-ISLAMICITY-01',
          totalWasteKg: totalWasteManagedKg,
          activeBatchesCount: batches.length,
          pendingPickupsCount: reports.filter((r) => r.status !== 'Diproses di Hub BSF').length,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gagal menyinkronkan SiklusKita.');

      const logId = createDocId('sk');
      const newLog: SiklusKitaLog = {
        id: logId,
        ownerId: user?.uid ?? 'preview',
        hubCode: data.hubCode,
        syncedWasteKg: data.syncedWasteKg,
        syncedBatchesCount: data.syncedBatchesCount,
        syncStatus: 'Tersinkron',
        isSharedSync: true,
        createdAtLabel: 'Baru saja',
      };

      if (user) {
        try {
          await setDoc(doc(db, 'siklusKitaLogs', logId), {
            ownerId: user.uid,
            hubCode: newLog.hubCode,
            syncedWasteKg: newLog.syncedWasteKg,
            syncedBatchesCount: newLog.syncedBatchesCount,
            syncStatus: 'Tersinkron',
            isSharedSync: true,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `siklusKitaLogs/${logId}`);
        }
      } else {
        setSiklusLogs((prev) => [newLog, ...prev]);
      }

      triggerPushToast(
        'Sinkronisasi SiklusKita Selesai',
        `Manifest ${data.manifestChecksum} (${data.syncedWasteKg} kg · ${data.syncedBatchesCount} batch) terpadu.`,
        'sikluskita'
      );
    } finally {
      setIsSyncingSiklus(false);
    }
  }

  function handleEnablePush() {
    if (typeof Notification === 'undefined') return;
    void Notification.requestPermission().then((perm) => {
      setPushPermission(perm);
      if (perm === 'granted') {
        new Notification('MaggoCity Push Aktif', {
          body: 'Anda akan menerima pengingat jadwal penjemputan dan pembaruan armada kurir.',
        });
      }
    });
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const userDisplayName =
    user?.displayName || user?.email?.split('@')[0] || 'TamanKuliner Islamicity';

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Google Maps Platform Demo Key Quota Banner */}
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Top Bar Contract: 3 Zones (Wordmark — 5 Nav Links — 1 Primary Action) */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 no-print">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('overview');
            }}
            className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 font-display"
          >
            MaggoCity
          </a>

          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'overview'
                  ? 'border-emerald-700 text-slate-900 dark:text-slate-100 font-semibold'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Ringkasan
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('lifecycle')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'lifecycle'
                  ? 'border-emerald-700 text-slate-900 dark:text-slate-100 font-semibold'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Siklus BSF
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('dispatch')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'dispatch'
                  ? 'border-emerald-700 text-slate-900 dark:text-slate-100 font-semibold'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Lapor &amp; Rute
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('rewards')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'rewards'
                  ? 'border-emerald-700 text-slate-900 dark:text-slate-100 font-semibold'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Pasar &amp; Reward
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('reports')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'reports'
                  ? 'border-emerald-700 text-slate-900 dark:text-slate-100 font-semibold'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Laporan
            </button>
          </nav>

          <div className="shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => setActiveTab('dispatch')}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
              >
                Lapor Sisa
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 min-h-[40px]"
              >
                Masuk Google
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Workspace Utility Toolbar (below top bar) */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <span>{user ? `Akun Aktif: ${userDisplayName}` : 'Mode Pratinjau Operasional'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
              {userPoints.toLocaleString('id-ID')} pts
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {user && (
              <button
                type="button"
                onClick={() => void handleSeedCloudData()}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 min-h-[36px]"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                Simpan Data Hub
              </button>
            )}

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 min-h-[36px]"
            >
              <Bell className="w-3.5 h-3.5" />
              Notifikasi ({unreadCount})
            </button>

            <button
              type="button"
              onClick={() => setSupportOpen(true)}
              className="px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 min-h-[36px] font-medium"
            >
              <Bot className="w-3.5 h-3.5" />
              MaggoAI Asisten
            </button>

            <button
              type="button"
              onClick={() => setA11yOpen(true)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 min-h-[36px]"
            >
              <Accessibility className="w-3.5 h-3.5" />
              Aksesibilitas
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 min-h-[36px]"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {darkMode ? 'Terang' : 'Gelap'}
            </button>

            {user && (
              <button
                type="button"
                onClick={() => void signOut(auth)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 min-h-[36px]"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar
              </button>
            )}
          </div>
        </div>
      </div>

      {authError && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4">
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {authError}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main id="top" className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-12">
        {activeTab === 'overview' && (
          <OverviewHub
            batches={batches}
            reports={reports}
            feedLogs={feedLogs}
            siklusLogs={siklusLogs}
            totalWasteManagedKg={totalWasteManagedKg}
            userPoints={userPoints}
            streakDays={streakDays}
            userDisplayName={userDisplayName}
            onNavigateTab={(tab) => setActiveTab(tab)}
            onSyncSiklusKita={handleSyncSiklusKita}
            isSyncingSiklus={isSyncingSiklus}
          />
        )}

        {activeTab === 'lifecycle' && (
          <MaggotLifecyclePanel
            batches={batches}
            iotIssues={iotIssues}
            feedLogs={feedLogs}
            onCreateBatch={handleCreateBatch}
            onAdvanceStage={handleAdvanceStage}
            onToggleWorkflow={handleToggleWorkflow}
            onUpdateBatchTelemetry={handleUpdateBatchTelemetry}
            onCreateIotIssue={handleCreateIotIssue}
            onAdvanceIotIssueStatus={handleAdvanceIotIssueStatus}
            onAddFeedLog={handleAddFeedLog}
          />
        )}

        {activeTab === 'dispatch' && (
          <WasteReportDispatch
            reports={reports}
            fleet={fleet}
            liveTracking={liveTracking}
            onToggleLiveTracking={() => setLiveTracking((v) => !v)}
            onCreateReport={handleCreateWasteReport}
            onAdvancePickupStatus={handleAdvancePickupStatus}
            onDispatchCourierAlert={handleDispatchCourierAlert}
            onRescheduleReport={handleRescheduleReport}
            onRescheduleAllDelayed={handleRescheduleAllDelayed}
            onToggleFleetDelay={handleToggleFleetDelay}
          />
        )}

        {activeTab === 'rewards' && (
          <RewardsBankSampah
            batches={batches}
            userPoints={userPoints}
            streakDays={streakDays}
            leaderboard={leaderboard}
            redemptions={redemptions}
            transactions={transactions}
            onRedeemReward={handleRedeemReward}
            onPayDigital={handlePayDigital}
          />
        )}

        {activeTab === 'reports' && (
          <ImpactMonthlyReport
            reports={reports}
            batches={batches}
            feedLogs={feedLogs}
            totalWasteManagedKg={totalWasteManagedKg}
            userDisplayName={userDisplayName}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="hidden md:block border-t border-slate-200 dark:border-slate-800 py-6 text-xs text-slate-500 dark:text-slate-400 no-print">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
          <p>MaggoCity · Infrastruktur Ekonomi Sirkular Berbasis SDGs &amp; SiklusKita</p>
          <p>Hub Biokonversi Islamicity · Layanan Rumah Tangga &amp; TamanKuliner</p>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar (56px height -> combined <=15% viewport height) */}
      <nav
        aria-label="Navigasi seluler"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center no-print"
      >
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`flex flex-col items-center justify-center h-full text-[10px] font-medium ${
            activeTab === 'overview'
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <LayoutDashboard className="w-4 h-4 mb-0.5" />
          Ringkasan
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('lifecycle')}
          className={`flex flex-col items-center justify-center h-full text-[10px] font-medium ${
            activeTab === 'lifecycle'
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Bug className="w-4 h-4 mb-0.5" />
          Siklus
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('dispatch')}
          className={`flex flex-col items-center justify-center h-full text-[10px] font-medium ${
            activeTab === 'dispatch'
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <MapPin className="w-4 h-4 mb-0.5" />
          Rute
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('rewards')}
          className={`flex flex-col items-center justify-center h-full text-[10px] font-medium ${
            activeTab === 'rewards'
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Gift className="w-4 h-4 mb-0.5" />
          Pasar
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('reports')}
          className={`flex flex-col items-center justify-center h-full text-[10px] font-medium ${
            activeTab === 'reports'
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <BarChart3 className="w-4 h-4 mb-0.5" />
          Laporan
        </button>
      </nav>

      {/* Floating MaggoAI Virtual Assistant Trigger */}
      <button
        type="button"
        onClick={() => setSupportOpen(true)}
        aria-label="Buka MaggoAI Virtual Assistant"
        className="fixed bottom-16 md:bottom-6 right-4 sm:right-6 z-40 px-4 py-2.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white shadow-lg flex items-center gap-2 text-xs font-semibold transition-transform hover:scale-[1.02] no-print min-h-[44px]"
      >
        <Bot className="w-4 h-4" />
        <span>Tanya MaggoAI</span>
      </button>

      {/* Modals & Drawers */}
      <SmartVirtualAssistant
        open={supportOpen}
        onClose={() => setSupportOpen(false)}
        activeTab={activeTab}
        userName={userDisplayName}
        userPoints={userPoints}
        streakDays={streakDays}
        totalWasteManagedKg={totalWasteManagedKg}
        batches={batches}
        iotIssues={iotIssues}
        feedLogs={feedLogs}
        reports={reports}
        fleet={fleet}
        onNavigateTab={(tab) => setActiveTab(tab)}
      />

      <NotificationsDrawer
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={notifications}
        onMarkRead={(id) => {
          setNotifications((prev) =>
            prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
          );
          if (user) {
            void updateDoc(doc(db, 'notifications', id), { isRead: true }).catch(() => {
              // Local fallback notification
            });
          }
        }}
        onEnablePush={handleEnablePush}
        pushSupported={typeof Notification !== 'undefined'}
        pushPermission={pushPermission}
      />

      <AccessibilityModal
        open={a11yOpen}
        onClose={() => setA11yOpen(false)}
        fontScale={fontScale}
        onChangeFontScale={setFontScale}
        highContrast={highContrast}
        onToggleHighContrast={() => setHighContrast((v) => !v)}
        reduceMotion={reduceMotion}
        onToggleReduceMotion={() => setReduceMotion((v) => !v)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}

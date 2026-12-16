import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bot,
  ImagePlus,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import {
  evaluateBatchEnvironment,
  FeedLog,
  FleetUnit,
  IotTechnicalIssue,
  MaggotBatch,
  WasteReport,
} from '../types/maggocity';

type TargetTab = 'overview' | 'lifecycle' | 'dispatch' | 'rewards' | 'reports';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  hasImage?: boolean;
}

function renderFormattedText(text: string) {
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={lineIdx} className={lineIdx > 0 ? 'mt-1.5' : ''}>
        {parts.map((part, pIdx) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return (
              <strong key={pIdx} className="font-semibold">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <React.Fragment key={pIdx}>{part}</React.Fragment>;
        })}
      </p>
    );
  });
}

function detectSuggestedAction(
  text: string
): { tab: TargetTab; label: string } | null {
  const lower = text.toLowerCase();
  if (
    lower.includes('iot') ||
    lower.includes('suhu') ||
    lower.includes('kelembaban') ||
    lower.includes('batch') ||
    lower.includes('pakan') ||
    lower.includes('siklus')
  ) {
    return { tab: 'lifecycle', label: 'Buka Siklus BSF & IoT' };
  }
  if (
    lower.includes('rute') ||
    lower.includes('kurir') ||
    lower.includes('terlambat') ||
    lower.includes('reschedule') ||
    lower.includes('jemput')
  ) {
    return { tab: 'dispatch', label: 'Buka Lapor & Rute' };
  }
  if (
    lower.includes('pasar') ||
    lower.includes('kasgot') ||
    lower.includes('poin') ||
    lower.includes('maggopoints') ||
    lower.includes('qris')
  ) {
    return { tab: 'rewards', label: 'Buka Pasar & Reward' };
  }
  if (lower.includes('laporan') || lower.includes('pdf') || lower.includes('sdg')) {
    return { tab: 'reports', label: 'Buka Laporan Bulanan' };
  }
  return null;
}

export function SmartVirtualAssistant({
  open,
  onClose,
  activeTab,
  userName,
  userPoints,
  streakDays,
  totalWasteManagedKg,
  batches,
  iotIssues,
  feedLogs,
  reports,
  fleet,
  onNavigateTab,
}: {
  open: boolean;
  onClose: () => void;
  activeTab: TargetTab;
  userName: string;
  userPoints: number;
  streakDays: number;
  totalWasteManagedKg: number;
  batches: MaggotBatch[];
  iotIssues: IotTechnicalIssue[];
  feedLogs: FeedLog[];
  reports: WasteReport[];
  fleet: FleetUnit[];
  onNavigateTab: (tab: TargetTab) => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text: 'Halo! Saya **MaggoAI**, Virtual Assistant cerdas MaggoCity. Saya terhubung langsung dengan telemetri IoT batch BSF, rute armada EV, log pakan, Pasar Terpadu, serta target SDGs Anda. Ada yang ingin dianalisis atau dioptimalkan hari ini?',
    },
  ]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [attachedImage, setAttachedImage] = useState<{
    base64: string;
    mimeType: string;
    name: string;
  } | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const hubSummary = useMemo(() => {
    const outOfRangeBatches = batches.filter(
      (b) => !evaluateBatchEnvironment(b.tempC, b.humidityPct).isOptimal
    );
    const openIssues = iotIssues.filter((i) => i.status !== 'Selesai');
    const delayedFleet = fleet.filter((f) => (f.delayMinutes ?? 0) > 0);
    const pendingPickups = reports.filter((r) => r.status !== 'Diproses di Hub BSF');
    const totalFeed = feedLogs.reduce((s, l) => s + l.quantityKg, 0);
    const totalBiomass = feedLogs.reduce((s, l) => s + l.biomassGainKg, 0);
    const avgEfficiency =
      totalFeed > 0 ? Number(((totalBiomass / totalFeed) * 100).toFixed(1)) : 22.0;

    return {
      outOfRangeBatches,
      openIssues,
      delayedFleet,
      pendingPickups,
      avgEfficiency,
    };
  }, [batches, iotIssues, fleet, reports, feedLogs]);

  const quickPrompts = useMemo(() => {
    const prompts: string[] = [];
    if (hubSummary.outOfRangeBatches.length > 0) {
      prompts.push(
        `Audit kondisi IoT batch ${hubSummary.outOfRangeBatches[0].batchCode} dan saran kalibrasi`
      );
    } else {
      prompts.push('Audit kesehatan suhu & kelembaban seluruh batch BSF saat ini');
    }

    if (hubSummary.delayedFleet.length > 0) {
      prompts.push(
        `Strategi reschedule untuk armada ${hubSummary.delayedFleet[0].name} yang terlambat`
      );
    } else {
      prompts.push('Optimalkan rute penjemputan kurir EV hari ini');
    }

    prompts.push('Analisis efisiensi konversi pakan & rekomendasi stok Pasar Terpadu');
    prompts.push('Ringkas progres kontribusi SDGs 12.3 & rencana kapasitas minggu depan');
    return prompts;
  }, [hubSummary]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx > -1) {
        setAttachedImage({
          base64: result.slice(commaIdx + 1),
          mimeType: file.type,
          name: file.name,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function sendPrompt(promptText: string) {
    const trimmed = promptText.trim();
    if ((!trimmed && !attachedImage) || streaming) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed || 'Tolong analisis foto ini.',
      hasImage: Boolean(attachedImage),
    };
    const modelMsgId = `m_${Date.now() + 1}`;
    const historyPayload = messages.map((m) => ({ role: m.role, text: m.text }));
    const imageToSend = attachedImage;

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: modelMsgId, role: 'model', text: '' },
    ]);
    setInput('');
    setAttachedImage(null);
    setStreaming(true);

    try {
      const response = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: historyPayload,
          imageBase64: imageToSend?.base64,
          imageMimeType: imageToSend?.mimeType,
          operationalContext: {
            activeTab,
            userName,
            points: userPoints,
            streakDays,
            totalWasteKg: totalWasteManagedKg,
            avgFeedEfficiencyPct: hubSummary.avgEfficiency,
            pendingPickupsCount: hubSummary.pendingPickups.length,
            batches: batches.slice(0, 8).map((b) => ({
              batchCode: b.batchCode,
              stage: b.stage,
              hubName: b.hubName,
              biomassKg: b.biomassKg,
              feedInputKg: b.feedInputKg,
              tempC: b.tempC,
              humidityPct: b.humidityPct,
              ammoniaPpm: b.ammoniaPpm,
            })),
            iotIssuesOpen: hubSummary.openIssues.slice(0, 6).map((i) => ({
              batchCode: i.batchCode,
              issueType: i.issueType,
              severity: i.severity,
              status: i.status,
            })),
            fleetDelays: hubSummary.delayedFleet.map((f) => ({
              name: f.name,
              delayMinutes: f.delayMinutes ?? 0,
              delayReason: f.delayReason,
              activeRouteStop: f.activeRouteStop,
            })),
          },
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(
          typeof errData.error === 'string'
            ? errData.error
            : 'Gagal terhubung ke MaggoAI Assistant.'
        );
      }

      if (!response.body) {
        throw new Error('Stream respons tidak tersedia.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmedLine = line.trim();
          if (!trimmedLine.startsWith('data:')) continue;
          const payloadStr = trimmedLine.slice(5).trim();
          if (payloadStr === '[DONE]') continue;

          try {
            const parsed = JSON.parse(payloadStr) as { delta?: string; error?: string };
            if (parsed.error) {
              throw new Error(parsed.error);
            }
            if (parsed.delta) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === modelMsgId ? { ...m, text: m.text + parsed.delta } : m
                )
              );
            }
          } catch (parseErr) {
            if (parseErr instanceof Error && parseErr.message !== 'Unexpected end of JSON input') {
              throw parseErr;
            }
          }
        }
      }
    } catch (err) {
      const errMsg =
        err instanceof Error
          ? err.message
          : 'Terjadi kendala saat memproses permintaan Anda.';
      setMessages((prev) =>
        prev.map((m) =>
          m.id === modelMsgId
            ? { ...m, text: m.text ? `${m.text}\n\n(${errMsg})` : errMsg }
            : m
        )
      );
    } finally {
      setStreaming(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="MaggoAI Virtual Assistant"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full flex flex-col shadow-2xl"
      >
        {/* Header */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                MaggoAI Virtual Assistant
                <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Asisten Cerdas Sirkular · Terhubung IoT, Rute &amp; SDGs
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                setMessages([
                  {
                    id: 'welcome_reset',
                    role: 'model',
                    text: 'Percakapan direset. Silakan tanyakan analisis batch IoT, rute jemput, pakan maggot, atau strategi SDGs.',
                  },
                ])
              }
              aria-label="Reset percakapan"
              title="Reset percakapan"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup MaggoAI Assistant"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Live Telemetry Context Strip */}
        <div className="px-4 py-2 bg-stone-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
          <span>{batches.length} Batch</span>
          <span>·</span>
          <span
            className={
              hubSummary.outOfRangeBatches.length > 0
                ? 'text-amber-700 dark:text-amber-400 font-semibold'
                : 'text-emerald-700 dark:text-emerald-400'
            }
          >
            {hubSummary.outOfRangeBatches.length} Alert IoT
          </span>
          <span>·</span>
          <span
            className={
              hubSummary.delayedFleet.length > 0
                ? 'text-amber-700 dark:text-amber-400 font-semibold'
                : ''
            }
          >
            {hubSummary.delayedFleet.length} Armada Terlambat
          </span>
          <span>·</span>
          <span>Efisiensi Pakan {hubSummary.avgEfficiency}%</span>
        </div>

        {/* Messages Area */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((m, idx) => {
            const actionSuggestion =
              m.role === 'model' && idx > 0 && m.text.length > 20 && !streaming
                ? detectSuggestedAction(m.text)
                : null;
            return (
              <div key={m.id} className="space-y-1.5">
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'ml-auto bg-emerald-700 text-white'
                      : 'mr-auto bg-stone-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {m.hasImage && (
                    <p className="text-[10px] uppercase tracking-wide opacity-80 mb-1">
                      [Lampiran Gambar Analisis]
                    </p>
                  )}
                  {m.text ? (
                    renderFormattedText(m.text)
                  ) : (
                    <span className="text-slate-500 dark:text-slate-400">
                      Menganalisis data hub...
                    </span>
                  )}
                </div>

                {actionSuggestion && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateTab(actionSuggestion.tab);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 transition-colors"
                  >
                    {actionSuggestion.label}
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Context-Aware Quick Prompts */}
        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-stone-50/60 dark:bg-slate-950/40 space-y-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Rekomendasi Pertanyaan Cerdas
          </p>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {quickPrompts.map((qp) => (
              <button
                key={qp}
                type="button"
                disabled={streaming}
                onClick={() => void sendPrompt(qp)}
                className="px-2.5 py-1.5 text-[11px] font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-400 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
              >
                {qp}
              </button>
            ))}
          </div>
        </div>

        {/* Input Form with Optional Multimodal Image Upload */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendPrompt(input);
          }}
          className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2"
        >
          {attachedImage && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs">
              <span className="truncate text-emerald-800 dark:text-emerald-300">
                Gambar siap dianalisis: {attachedImage.name}
              </span>
              <button
                type="button"
                onClick={() => setAttachedImage(null)}
                className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={streaming}
              aria-label="Lampirkan foto sampah atau media maggot"
              title="Lampirkan foto untuk analisis AI"
              className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              <ImagePlus className="w-4 h-4" />
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tanya MaggoAI tentang IoT, rute, pakan, atau SDGs..."
              aria-label="Pertanyaan untuk MaggoAI Virtual Assistant"
              className="flex-1 px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 min-h-[42px]"
            />

            <button
              type="submit"
              disabled={streaming || (!input.trim() && !attachedImage)}
              aria-label="Kirim pesan ke MaggoAI"
              className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-50 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

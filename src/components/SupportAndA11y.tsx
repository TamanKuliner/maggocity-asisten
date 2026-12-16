import React, { useState } from 'react';
import { X, Send, Bell, Accessibility, MessageSquare } from 'lucide-react';
import { AppNotification, FontScaleOption } from '../types/maggocity';

export function SupportDrawer({
  open,
  onClose,
  userContext,
}: {
  open: boolean;
  onClose: () => void;
  userContext: {
    segment: string;
    points: number;
    streakDays: number;
    totalWasteKg: number;
  };
}) {
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'model'; text: string }>>([
    {
      role: 'model',
      text: 'Halo! Saya Asisten Layanan Pelanggan MaggoCity. Tanyakan jadwal penjemputan, cara memilah sisa dapur, penukaran poin Bank Sampah, atau siklus maggot BSF.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    const nextMessages = [...messages, { role: 'user' as const, text: trimmed }];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch('/api/ai/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: messages,
          userContext,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Gagal mendapatkan respons.');
      }
      setMessages([...nextMessages, { role: 'model', text: data.reply }]);
    } catch (err) {
      setMessages([
        ...nextMessages,
        {
          role: 'model',
          text: err instanceof Error ? err.message : 'Layanan bantuan sedang sibuk, silakan coba lagi.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full flex flex-col">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Bantuan Pelanggan AI MaggoCity
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Bantuan Pelanggan"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'ml-auto bg-emerald-700 text-white'
                  : 'mr-auto bg-stone-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
              }`}
            >
              {m.text}
            </div>
          ))}
          {loading && (
            <div className="mr-auto bg-stone-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-2xl px-3.5 py-2.5 text-xs">
              Mengetik jawaban...
            </div>
          )}
        </div>

        <form
          onSubmit={handleSend}
          className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Tulis pertanyaan Anda..."
            aria-label="Pertanyaan layanan pelanggan"
            className="flex-1 px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 min-h-[44px]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Kirim pesan"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

export function NotificationsDrawer({
  open,
  onClose,
  notifications,
  onMarkRead,
  onEnablePush,
  pushSupported,
  pushPermission,
}: {
  open: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  onMarkRead: (id: string) => void;
  onEnablePush: () => void;
  pushSupported: boolean;
  pushPermission: string;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full flex flex-col">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Notifikasi Jadwal &amp; Pengiriman Real-Time
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Notifikasi"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {pushSupported && pushPermission !== 'granted' && (
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-stone-50 dark:bg-slate-950/60 flex items-center justify-between gap-3">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Aktifkan notifikasi push browser untuk pengingat jadwal jemput otomatis.
            </p>
            <button
              type="button"
              onClick={onEnablePush}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-700 text-white whitespace-nowrap shrink-0"
            >
              Aktifkan Push
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
          {notifications.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 dark:text-slate-400">
              Belum ada notifikasi baru.
            </p>
          ) : (
            notifications.map((n) => {
              const isMaintenance = n.category === 'maintenance';
              const categoryLabel =
                n.category === 'maintenance'
                  ? 'Tim Maintenance Hub'
                  : n.category === 'jadwal'
                    ? 'Jadwal Jemput'
                    : n.category === 'kurir'
                      ? 'Kurir GPS'
                      : n.category === 'sikluskita'
                        ? 'SiklusKita'
                        : 'MaggoPoints';
              return (
                <div
                  key={n.id}
                  className={`p-4 space-y-1 ${
                    n.isRead
                      ? 'opacity-75'
                      : isMaintenance
                        ? 'bg-amber-50/70 dark:bg-amber-950/25'
                        : 'bg-emerald-50/40 dark:bg-emerald-950/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p
                      className={`text-xs font-semibold ${
                        isMaintenance
                          ? 'text-amber-800 dark:text-amber-300'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {n.title}
                    </p>
                    <span className="text-[11px] text-slate-400 shrink-0">{n.createdAtLabel}</span>
                  </div>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {categoryLabel}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{n.body}</p>
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => onMarkRead(n.id)}
                      className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline pt-1"
                    >
                      Tandai sudah dibaca
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export function AccessibilityModal({
  open,
  onClose,
  fontScale,
  onChangeFontScale,
  highContrast,
  onToggleHighContrast,
  reduceMotion,
  onToggleReduceMotion,
}: {
  open: boolean;
  onClose: () => void;
  fontScale: FontScaleOption;
  onChangeFontScale: (scale: FontScaleOption) => void;
  highContrast: boolean;
  onToggleHighContrast: () => void;
  reduceMotion: boolean;
  onToggleReduceMotion: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pengaturan Aksesibilitas"
        className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Accessibility className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            Opsi Aksesibilitas Layanan
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Pengaturan Aksesibilitas"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Ukuran Teks Antarmuka
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(['normal', 'large', 'xlarge'] as FontScaleOption[]).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onChangeFontScale(opt)}
                  className={`py-2 text-xs font-semibold rounded-xl border min-h-[44px] ${
                    fontScale === opt
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {opt === 'normal' ? 'Normal' : opt === 'large' ? 'Besar' : 'Ekstra Besar'}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 py-2 border-t border-slate-200 dark:border-slate-800 cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Mode Kontras Tinggi
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Meningkatkan keterbacaan teks dan garis batas
              </p>
            </div>
            <input
              type="checkbox"
              checked={highContrast}
              onChange={onToggleHighContrast}
              className="w-5 h-5 accent-emerald-700"
            />
          </label>

          <label className="flex items-center justify-between gap-3 py-2 border-t border-slate-200 dark:border-slate-800 cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Kurangi Animasi Gerakan
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Menonaktifkan transisi cepat untuk kenyamanan visual
              </p>
            </div>
            <input
              type="checkbox"
              checked={reduceMotion}
              onChange={onToggleReduceMotion}
              className="w-5 h-5 accent-emerald-700"
            />
          </label>
        </div>
      </div>
    </div>
  );
}

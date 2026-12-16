import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi pada Secrets panel.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'maggocity-platform' });
  });

  // Predictive Analytics endpoint for BSF Feed Production & Logistics
  app.post('/api/ai/predict', async (req, res) => {
    try {
      const { batches, pendingWasteKg, activeFleetCount } = req.body as {
        batches?: Array<{
          batchCode: string;
          stage: string;
          biomassKg: number;
          feedInputKg: number;
          tempC: number;
          humidityPct: number;
          moisturePct: number;
          ammoniaPpm: number;
        }>;
        pendingWasteKg?: number;
        activeFleetCount?: number;
      };

      if (!Array.isArray(batches) || batches.length === 0) {
        res.status(400).json({ error: 'Data batch maggot diperlukan untuk analisis prediktif.' });
        return;
      }

      const ai = getGeminiClient();
      const prompt = `Analisis data operasional MaggoCity berikut dan buat prediksi produksi pakan & logistik sirkular berbasis SDGs:
- Jumlah batch aktif: ${batches.length}
- Ringkasan batch & IoT: ${JSON.stringify(batches.slice(0, 10))}
- Antrean limbah organik siap jemput (Rumah Tangga + TamanKuliner): ${Number(pendingWasteKg ?? 0)} kg
- Armada kurir aktif: ${Number(activeFleetCount ?? 3)} unit

Berikan estimasi terukur dan rekomendasi operasional ringkas dalam Bahasa Indonesia.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'Anda adalah analis biokonversi Black Soldier Fly (BSF) dan logistik sirkular untuk platform MaggoCity. Berikan angka realistis berdasarkan rasio biokonversi BSF (sekitar 15-22% biomassa dari pakan organik dan 25-35% residu kasgot, serta ~1.9 kg CO2e dicegah per kg limbah organik terkelola).',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              projectedFeedYieldKg: {
                type: Type.NUMBER,
                description: 'Proyeksi hasil panen pakan maggot (kg) dalam 7 hari ke depan.',
              },
              projectedKasgotKg: {
                type: Type.NUMBER,
                description: 'Proyeksi hasil pupuk organik kasgot (kg).',
              },
              optimalHarvestHours: {
                type: Type.INTEGER,
                description: 'Estimasi jam optimal menuju panen batch terdepan.',
              },
              feedConversionEfficiency: {
                type: Type.NUMBER,
                description: 'Efisiensi konversi pakan dalam persen (0-100).',
              },
              co2PreventedKg: {
                type: Type.NUMBER,
                description: 'Estimasi emisi CO2e yang dicegah (kg).',
              },
              logisticsRecommendation: {
                type: Type.STRING,
                description: 'Rekomendasi penjadwalan rute dan alokasi armada kurir (maksimal 2 kalimat).',
              },
              climateActionAlert: {
                type: Type.STRING,
                description: 'Catatan kontrol suhu, kelembaban, atau amonia ruang IoT (maksimal 2 kalimat).',
              },
              sdgImpactSummary: {
                type: Type.STRING,
                description: 'Ringkasan kontribusi terhadap SDG 2, SDG 11, SDG 12, dan SDG 13 (maksimal 2 kalimat).',
              },
            },
            required: [
              'projectedFeedYieldKg',
              'projectedKasgotKg',
              'optimalHarvestHours',
              'feedConversionEfficiency',
              'co2PreventedKg',
              'logisticsRecommendation',
              'climateActionAlert',
              'sdgImpactSummary',
            ],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (error) {
      console.error('Predictive analytics error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Gagal menjalankan analitik prediktif.',
      });
    }
  });

  // AI Customer Support Assistant endpoint
  app.post('/api/ai/support', async (req, res) => {
    try {
      const { message, history, userContext } = req.body as {
        message?: string;
        history?: Array<{ role: 'user' | 'model'; text: string }>;
        userContext?: {
          segment?: string;
          points?: number;
          streakDays?: number;
          totalWasteKg?: number;
        };
      };

      if (!message || typeof message !== 'string' || message.trim().length === 0) {
        res.status(400).json({ error: 'Pesan pertanyaan tidak boleh kosong.' });
        return;
      }

      const ai = getGeminiClient();
      const safeHistory = Array.isArray(history)
        ? history.slice(-8).map((item) => ({
            role: item.role,
            parts: [{ text: item.text }],
          }))
        : [];

      const systemInstruction = `Anda adalah Asisten Pelanggan Resmi MaggoCity yang ramah, cepat, dan solutif.
Konteks Layanan MaggoCity:
- Pengelolaan siklus maggot BSF real-time: Telur -> Baby Maggot (5-DOL) -> Larva Dewasa -> Prepupa -> Pupa -> Lalat BSF (menetaskan telur kembali).
- Pelaporan sisa dapur Rumah Tangga & TamanKuliner: Sayur & Buah, Sisa Masakan, Ampas Kopi & Teh, Limbah Pasar Organik (jangan campur plastik, kaca, atau B3).
- Penjemputan kurir GPS terjadwal (Pagi 07:00-10:00, Siang 13:00-16:00, Sore 17:00-20:00) dengan pelacakan armada langsung.
- Poin Reward & Gamifikasi: +15 MaggoPoints per kg limbah terpilah + bonus streak konsistensi, bisa ditukar di Bank Sampah lokal (Bank Sampah Islamicity, Bank Sampah Hijau Lestari, Bank Sampah Mekar Jaya) menjadi Kasgot, sembako, atau saldo e-wallet.
- Integrasi SiklusKita: sinkronisasi data operasional limbah dan hub pengolahan secara real-time.
- Pembayaran Digital: QRIS, GoPay, OVO, Dana, dan Virtual Account untuk paket berlangganan TamanKuliner atau pembelian pakan/pupuk.
Profil pengguna saat ini: ${JSON.stringify(userContext ?? {})}.
Jawab singkat, jelas, terstruktur, dan langsung membantu dalam Bahasa Indonesia (kecuali pengguna bertanya dalam Bahasa Inggris).`;

      const chat = ai.chats.create({
        model: 'gemini-4-hydrogen',
        history: safeHistory,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const response = await chat.sendMessage({ message: message.trim() });
      res.json({ reply: response.text ?? 'Maaf, saya belum dapat memproses pertanyaan tersebut.' });
    } catch (error) {
      console.error('AI support error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Gagal menghubungi layanan bantuan AI.',
      });
    }
  });

  // MaggoCity Smart Virtual Assistant (Interactions API + SSE Streaming + Operational Context)
  app.post('/api/ai/assistant', async (req, res) => {
    try {
      const {
        message,
        history,
        imageBase64,
        imageMimeType,
        operationalContext,
      } = req.body as {
        message?: string;
        history?: Array<{ role: 'user' | 'model'; text: string }>;
        imageBase64?: string;
        imageMimeType?: string;
        operationalContext?: {
          activeTab?: string;
          userName?: string;
          points?: number;
          streakDays?: number;
          totalWasteKg?: number;
          batches?: Array<{
            batchCode: string;
            stage: string;
            hubName: string;
            biomassKg: number;
            feedInputKg: number;
            tempC: number;
            humidityPct: number;
            ammoniaPpm: number;
          }>;
          iotIssuesOpen?: Array<{
            batchCode: string;
            issueType: string;
            severity: string;
            status: string;
          }>;
          fleetDelays?: Array<{
            name: string;
            delayMinutes: number;
            delayReason?: string;
            activeRouteStop: string;
          }>;
          pendingPickupsCount?: number;
          avgFeedEfficiencyPct?: number;
        };
      };

      const trimmedMessage = typeof message === 'string' ? message.trim() : '';
      if (!trimmedMessage && !imageBase64) {
        res.status(400).json({ error: 'Pertanyaan atau gambar tidak boleh kosong.' });
        return;
      }

      const ai = getGeminiClient();

      const systemInstruction = `Anda adalah MaggoAI, Virtual Assistant cerdas berdaya terbaik untuk platform MaggoCity (Kota Cerdas Berdaya Tanpa Sampah berbasis Ekonomi Sirkular & SDGs).
Anda memiliki akses konteks operasional real-time berikut:
${JSON.stringify(operationalContext ?? {}, null, 2)}

Kemampuan utama Anda:
1. Siklus BSF & IoT Biokonversi: Analisis kondisi chamber (suhu optimal 28–31°C, kelembaban optimal 65–75%), deteksi anomali sensor, dan rekomendasi penyesuaian fase Telur -> Baby Maggot (5-DOL) -> Larva Dewasa -> Prepupa -> Pupa -> Lalat BSF.
2. Efisiensi Pakan & Logistik: Evaluasi FCR / konversi pakan organik vs limbah pasar (~18–25% konversi ke biomassa), penjadwalan rute kurir EV, dan mitigasi keterlambatan armada (Smart Reschedule).
3. Pasar Terpadu & Bank Sampah: Rekomendasi komoditas (Fresh Maggot, Maggot Kering, Bibit Telur, Tepung Protein, Pupuk Kasgot), penukaran MaggoPoints (+15 pts/kg), dan strategi kontribusi SDGs 2, 8, 11, 12, 13, 15.
4. Analisis Foto (jika pengguna melampirkan gambar): Nilai kelayakan pemilahan sampah organik atau kondisi media budidaya maggot secara praktis.

Gaya jawaban:
- Gunakan Bahasa Indonesia yang ringkas, cerdas, terstruktur dengan poin penting, dan langsung menyebut kode batch/armada/angka spesifik dari konteks jika relevan.
- Akhiri dengan 1 langkah aksi konkret yang bisa langsung diambil pengguna di aplikasi.`;

      const priorSteps = Array.isArray(history)
        ? history
            .slice(-10)
            .filter((item) => item && typeof item.text === 'string' && item.text.trim().length > 0)
            .map((item) =>
              item.role === 'user'
                ? {
                    type: 'user_input' as const,
                    content: [{ type: 'text' as const, text: item.text }],
                  }
                : {
                    type: 'model_output' as const,
                    content: [{ type: 'text' as const, text: item.text }],
                  }
            )
        : [];

      const currentContent: Array<
        | { type: 'text'; text: string }
        | { type: 'image'; mime_type: string; data: string }
      > = [];

      if (imageBase64 && imageMimeType) {
        currentContent.push({
          type: 'image',
          mime_type: imageMimeType,
          data: imageBase64,
        });
      }

      currentContent.push({
        type: 'text',
        text: trimmedMessage || 'Tolong analisis gambar ini dalam konteks pengelolaan MaggoCity.',
      });

      const interactionInput = [
        ...priorSteps,
        {
          type: 'user_input' as const,
          content: currentContent,
        },
      ];

      const stream = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: interactionInput,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
        stream: true,
        store: false,
      });

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');

      for await (const event of stream) {
        if (
          event.event_type === 'step.delta' &&
          event.delta.type === 'text' &&
          event.delta.text
        ) {
          res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
        }
      }

      res.write('data: [DONE]\n\n');
      res.end();
    } catch (error) {
      console.error('MaggoAI Assistant error:', error);
      const message =
        error instanceof Error ? error.message : 'Gagal menghubungi MaggoAI Assistant.';
      if (!res.headersSent) {
        res.status(500).json({ error: message });
      } else {
        res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
        res.end();
      }
    }
  });

  // SiklusKita Operational Sync Endpoint
  app.post('/api/sikluskita/sync', (req, res) => {
    const { hubCode, totalWasteKg, activeBatchesCount, pendingPickupsCount } = req.body as {
      hubCode?: string;
      totalWasteKg?: number;
      activeBatchesCount?: number;
      pendingPickupsCount?: number;
    };

    const sanitizedHub = typeof hubCode === 'string' && hubCode.trim() ? hubCode.trim().slice(0, 40) : 'HUB-ISLAMICITY-01';
    const wasteKg = Math.max(0, Number(totalWasteKg) || 0);
    const batchesCount = Math.max(0, Number(activeBatchesCount) || 0);
    const pickupsCount = Math.max(0, Number(pendingPickupsCount) || 0);

    const manifestChecksum = `SK-${Date.now().toString(36).toUpperCase()}-${Math.round(wasteKg * 10)}`;
    res.json({
      protocol: 'SiklusKita-Sync-v2',
      hubCode: sanitizedHub,
      syncedWasteKg: Number(wasteKg.toFixed(2)),
      syncedBatchesCount: batchesCount,
      pendingPickupsSynced: pickupsCount,
      manifestChecksum,
      syncStatus: 'Tersinkron',
      syncedAt: new Date().toISOString(),
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MaggoCity server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MaggoCity server:', err);
  process.exit(1);
});

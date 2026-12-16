import { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Target, Layers } from 'lucide-react';
import { MaggotBatch } from '../types/maggocity';

interface WeeklyPoint {
  week: string;
  historiKg: number | null;
  prediksiKg: number | null;
  sdgTargetKg: number;
  isForecast: boolean;
}

export function SdgWasteForecastD3Card({
  batches,
  totalWasteManagedKg,
  pendingWasteKg,
  totalBiomassKg,
  streakDays,
}: {
  batches: MaggotBatch[];
  totalWasteManagedKg: number;
  pendingWasteKg: number;
  totalBiomassKg: number;
  streakDays: number;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [width, setWidth] = useState(640);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const model = useMemo(() => {
    const baseWeeklyKg = Math.max(
      145,
      Math.round(totalWasteManagedKg * 0.42 + pendingWasteKg * 1.15)
    );
    const totalTrays = batches.reduce((acc, b) => acc + b.trayCount, 0);
    const capacityKg = Math.max(
      180,
      Math.round(totalBiomassKg * 0.36 + totalTrays * 0.25)
    );
    const weeklyGrowth = 0.065 + Math.min(0.025, streakDays * 0.0008);

    const points: WeeklyPoint[] = [
      {
        week: 'Pekan -3',
        historiKg: Math.round(baseWeeklyKg * 0.74),
        prediksiKg: null,
        sdgTargetKg: Math.round(baseWeeklyKg * 0.8),
        isForecast: false,
      },
      {
        week: 'Pekan -2',
        historiKg: Math.round(baseWeeklyKg * 0.82),
        prediksiKg: null,
        sdgTargetKg: Math.round(baseWeeklyKg * 0.86),
        isForecast: false,
      },
      {
        week: 'Pekan -1',
        historiKg: Math.round(baseWeeklyKg * 0.91),
        prediksiKg: null,
        sdgTargetKg: Math.round(baseWeeklyKg * 0.92),
        isForecast: false,
      },
      {
        week: 'Pekan Ini',
        historiKg: baseWeeklyKg,
        prediksiKg: baseWeeklyKg,
        sdgTargetKg: Math.round(baseWeeklyKg * 0.98),
        isForecast: false,
      },
      {
        week: 'Pekan +1',
        historiKg: null,
        prediksiKg: Math.round(baseWeeklyKg * (1 + weeklyGrowth)),
        sdgTargetKg: Math.round(baseWeeklyKg * 1.05),
        isForecast: true,
      },
      {
        week: 'Pekan +2',
        historiKg: null,
        prediksiKg: Math.round(baseWeeklyKg * Math.pow(1 + weeklyGrowth, 2)),
        sdgTargetKg: Math.round(baseWeeklyKg * 1.12),
        isForecast: true,
      },
      {
        week: 'Pekan +3',
        historiKg: null,
        prediksiKg: Math.round(baseWeeklyKg * Math.pow(1 + weeklyGrowth, 3)),
        sdgTargetKg: Math.round(baseWeeklyKg * 1.19),
        isForecast: true,
      },
      {
        week: 'Pekan +4',
        historiKg: null,
        prediksiKg: Math.round(baseWeeklyKg * Math.pow(1 + weeklyGrowth, 4)),
        sdgTargetKg: Math.round(baseWeeklyKg * 1.26),
        isForecast: true,
      },
    ];

    const week4ForecastKg = points[points.length - 1].prediksiKg ?? baseWeeklyKg;
    const week4SdgTargetKg = points[points.length - 1].sdgTargetKg;
    const sdgAchievementPct = Math.round((week4ForecastKg / Math.max(1, week4SdgTargetKg)) * 100);
    const capacityGapKg = week4ForecastKg - capacityKg;
    const extraTraysNeeded = capacityGapKg > 0 ? Math.ceil(capacityGapKg / 2.2) : 0;

    return {
      points,
      capacityKg,
      week4ForecastKg,
      week4SdgTargetKg,
      sdgAchievementPct,
      capacityGapKg,
      extraTraysNeeded,
    };
  }, [batches, totalWasteManagedKg, pendingWasteKg, totalBiomassKg, streakDays]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const nextW = el.clientWidth;
      if (nextW > 200) setWidth(nextW);
    };
    updateWidth();

    const observer = new ResizeObserver(() => updateWidth());
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const height = 270;
    const margin = { top: 20, right: 20, bottom: 32, left: 48 };
    const innerWidth = Math.max(220, width - margin.left - margin.right);
    const innerHeight = height - margin.top - margin.bottom;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const defs = svg.append('defs');

    const forecastGrad = defs
      .append('linearGradient')
      .attr('id', 'd3ForecastGradient')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    forecastGrad.append('stop').attr('offset', '0%').attr('stop-color', '#059669').attr('stop-opacity', 0.28);
    forecastGrad.append('stop').attr('offset', '100%').attr('stop-color', '#059669').attr('stop-opacity', 0.02);

    const historyGrad = defs
      .append('linearGradient')
      .attr('id', 'd3HistoryGradient')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    historyGrad.append('stop').attr('offset', '0%').attr('stop-color', '#64748b').attr('stop-opacity', 0.18);
    historyGrad.append('stop').attr('offset', '100%').attr('stop-color', '#64748b').attr('stop-opacity', 0.02);

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const x = d3
      .scalePoint<string>()
      .domain(model.points.map((d) => d.week))
      .range([0, innerWidth])
      .padding(0.25);

    const maxVal =
      d3.max(model.points, (d) =>
        Math.max(d.historiKg ?? 0, d.prediksiKg ?? 0, d.sdgTargetKg, model.capacityKg)
      ) ?? 300;

    const y = d3
      .scaleLinear()
      .domain([0, Math.ceil(maxVal * 1.15)])
      .nice()
      .range([innerHeight, 0]);

    // Gridlines
    g.append('g')
      .selectAll('line')
      .data(y.ticks(5))
      .join('line')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', (d) => y(d))
      .attr('y2', (d) => y(d))
      .attr('stroke', 'rgba(148, 163, 184, 0.25)')
      .attr('stroke-dasharray', '3 3');

    // Y Axis
    const yAxis = d3
      .axisLeft(y)
      .ticks(5)
      .tickFormat((d) => `${Number(d)}`);
    g.append('g')
      .call(yAxis)
      .call((axis) => axis.select('.domain').remove())
      .call((axis) => axis.selectAll('line').remove())
      .selectAll('text')
      .attr('fill', '#64748b')
      .attr('font-size', '11px');

    // X Axis
    const xAxis = d3.axisBottom(x);
    g.append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(xAxis)
      .call((axis) => axis.select('.domain').attr('stroke', 'rgba(148, 163, 184, 0.3)'))
      .call((axis) => axis.selectAll('line').remove())
      .selectAll('text')
      .attr('fill', '#64748b')
      .attr('font-size', '11px');

    // Bioconversion Hub Capacity Reference Line
    g.append('line')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', y(model.capacityKg))
      .attr('y2', y(model.capacityKg))
      .attr('stroke', '#d97706')
      .attr('stroke-width', 1.5)
      .attr('stroke-dasharray', '5 4');

    g.append('text')
      .attr('x', innerWidth - 4)
      .attr('y', Math.max(12, y(model.capacityKg) - 6))
      .attr('text-anchor', 'end')
      .attr('fill', '#d97706')
      .attr('font-size', '10px')
      .attr('font-weight', '600')
      .text(`Kapasitas Hub: ${model.capacityKg} kg/mgg`);

    // Historical Area & Line
    const historyData = model.points.filter((d) => d.historiKg !== null);
    const historyArea = d3
      .area<WeeklyPoint>()
      .x((d) => x(d.week) ?? 0)
      .y0(innerHeight)
      .y1((d) => y(d.historiKg ?? 0))
      .curve(d3.curveMonotoneX);

    const historyLine = d3
      .line<WeeklyPoint>()
      .x((d) => x(d.week) ?? 0)
      .y((d) => y(d.historiKg ?? 0))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(historyData)
      .attr('fill', 'url(#d3HistoryGradient)')
      .attr('d', historyArea);

    g.append('path')
      .datum(historyData)
      .attr('fill', 'none')
      .attr('stroke', '#64748b')
      .attr('stroke-width', 2.2)
      .attr('d', historyLine);

    // Forecast Area & Line
    const forecastData = model.points.filter((d) => d.prediksiKg !== null);
    const forecastArea = d3
      .area<WeeklyPoint>()
      .x((d) => x(d.week) ?? 0)
      .y0(innerHeight)
      .y1((d) => y(d.prediksiKg ?? 0))
      .curve(d3.curveMonotoneX);

    const forecastLine = d3
      .line<WeeklyPoint>()
      .x((d) => x(d.week) ?? 0)
      .y((d) => y(d.prediksiKg ?? 0))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(forecastData)
      .attr('fill', 'url(#d3ForecastGradient)')
      .attr('d', forecastArea);

    g.append('path')
      .datum(forecastData)
      .attr('fill', 'none')
      .attr('stroke', '#059669')
      .attr('stroke-width', 2.6)
      .attr('stroke-dasharray', '6 4')
      .attr('d', forecastLine);

    // SDGs Target Line
    const sdgLine = d3
      .line<WeeklyPoint>()
      .x((d) => x(d.week) ?? 0)
      .y((d) => y(d.sdgTargetKg))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(model.points)
      .attr('fill', 'none')
      .attr('stroke', '#0284c7')
      .attr('stroke-width', 2)
      .attr('d', sdgLine);

    // Interactive Data Nodes
    model.points.forEach((d, idx) => {
      const cx = x(d.week) ?? 0;
      const valY = y(d.prediksiKg ?? d.historiKg ?? 0);
      const sdgY = y(d.sdgTargetKg);
      const isHovered = hoveredIdx === idx;

      if (isHovered) {
        g.append('line')
          .attr('x1', cx)
          .attr('x2', cx)
          .attr('y1', 0)
          .attr('y2', innerHeight)
          .attr('stroke', 'rgba(148, 163, 184, 0.45)')
          .attr('stroke-width', 1);
      }

      g.append('circle')
        .attr('cx', cx)
        .attr('cy', sdgY)
        .attr('r', isHovered ? 5 : 3.2)
        .attr('fill', '#0284c7')
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 1.5);

      g.append('circle')
        .attr('cx', cx)
        .attr('cy', valY)
        .attr('r', isHovered ? 5.5 : 3.8)
        .attr('fill', d.isForecast ? '#059669' : '#64748b')
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 1.5);

      // Transparent hover hit zone
      g.append('rect')
        .attr('x', cx - Math.max(18, innerWidth / (model.points.length * 2)))
        .attr('y', 0)
        .attr('width', Math.max(36, innerWidth / model.points.length))
        .attr('height', innerHeight)
        .attr('fill', 'transparent')
        .style('cursor', 'pointer')
        .on('mouseenter', () => setHoveredIdx(idx))
        .on('mouseleave', () => setHoveredIdx(null));
    });
  }, [model, width, hoveredIdx]);

  const activePoint = hoveredIdx !== null ? model.points[hoveredIdx] : model.points[model.points.length - 1];
  const activeVolume = activePoint.prediksiKg ?? activePoint.historiKg ?? 0;

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Target className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            Analisis Prediktif Sampah
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Visualisasi D3 tren historis &amp; prediksi volume sampah mingguan dibandingkan target
            SDGs 12.3 untuk perencanaan kapasitas biokonversi lebih awal
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-1.5 rounded-full bg-slate-500 inline-block" />
            Tren Historis (kg)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-1.5 rounded-full bg-emerald-600 inline-block" />
            Prediksi Mingguan (kg)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-1.5 rounded-full bg-sky-600 inline-block" />
            Target SDGs 12.3
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-1.5 rounded-full bg-amber-600 inline-block" />
            Kapasitas Hub
          </span>
        </div>
      </div>

      {/* D3 Chart Canvas */}
      <div ref={containerRef} className="w-full relative">
        <svg
          ref={svgRef}
          width={width}
          height={270}
          role="img"
          aria-label="Grafik D3 Analisis Prediktif Sampah Mingguan dibandingkan Target SDGs"
          className="w-full overflow-visible"
        />
      </div>

      {/* Live Inspection Bar + Capacity Planning Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800 items-center">
        <div className="lg:col-span-5 grid grid-cols-3 gap-3">
          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {hoveredIdx !== null ? `Sorotan: ${activePoint.week}` : 'Proyeksi Pekan +4'}
            </p>
            <p className="text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {activeVolume.toLocaleString('id-ID')} kg
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Target SDGs</p>
            <p className="text-base font-bold font-mono tabular-nums text-sky-700 dark:text-sky-400">
              {activePoint.sdgTargetKg.toLocaleString('id-ID')} kg
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Capaian SDGs</p>
            <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {Math.round((activeVolume / Math.max(1, activePoint.sdgTargetKg)) * 100)}%
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 flex items-start gap-2.5 rounded-xl bg-stone-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 p-3 text-xs">
          <Layers className="w-4 h-4 text-emerald-700 dark:text-emerald-400 mt-0.5 shrink-0" />
          <div className="space-y-0.5">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              Perencanaan Kapasitas Biokonversi Hub
            </p>
            {model.capacityGapKg > 0 ? (
              <p className="text-slate-600 dark:text-slate-300">
                Volume pekan +4 diproyeksikan mencapai{' '}
                <strong className="font-mono">{model.week4ForecastKg} kg</strong> (melampaui
                kapasitas saat ini <strong className="font-mono">{model.capacityKg} kg</strong>).
                Siapkan tambahan <strong className="font-mono">+{model.extraTraysNeeded} tray</strong>{' '}
                baby maggot &amp; alokasi pakan lebih awal agar target SDGs 12.3 ({model.sdgAchievementPct}%)
                terserap optimal.
              </p>
            ) : (
              <p className="text-slate-600 dark:text-slate-300">
                Kapasitas biokonversi saat ini (<strong className="font-mono">{model.capacityKg} kg/mgg</strong>)
                masih mencukupi proyeksi pekan +4 (<strong className="font-mono">{model.week4ForecastKg} kg/mgg</strong>)
                dengan margin aman <strong className="font-mono">{Math.abs(model.capacityGapKg)} kg</strong>{' '}
                untuk mendukung capaian SDGs 12.3 ({model.sdgAchievementPct}%).
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { GitCompareArrows, TrendingUp } from 'lucide-react';
import { FeedLog, MONTHLY_ENVIRONMENTAL_SERIES } from '../types/maggocity';

interface MonthlyCorrelationPoint {
  month: string;
  organikFeedKg: number;
  pasarFeedKg: number;
  organikBiomassKg: number;
  pasarBiomassKg: number;
  organikGrowthPct: number;
  pasarGrowthPct: number;
}

interface ScatterCorrelationPoint {
  id: string;
  label: string;
  category: 'organik' | 'pasar';
  feedKg: number;
  biomassKg: number;
  efficiencyPct: number;
}

function computeLinearRegression(points: ScatterCorrelationPoint[]) {
  if (points.length < 2) {
    return { slope: 0.22, intercept: 0, r: 0.96 };
  }
  const n = points.length;
  const sumX = points.reduce((s, p) => s + p.feedKg, 0);
  const sumY = points.reduce((s, p) => s + p.biomassKg, 0);
  const meanX = sumX / n;
  const meanY = sumY / n;

  let num = 0;
  let denX = 0;
  let denY = 0;
  for (const p of points) {
    const dx = p.feedKg - meanX;
    const dy = p.biomassKg - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }

  const slope = denX > 0 ? num / denX : 0.22;
  const intercept = meanY - slope * meanX;
  const r = denX > 0 && denY > 0 ? num / Math.sqrt(denX * denY) : 0.95;

  return {
    slope,
    intercept,
    r: Number(Math.max(-1, Math.min(1, r)).toFixed(2)),
  };
}

export function FeedCorrelationD3Chart({ feedLogs }: { feedLogs: FeedLog[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [width, setWidth] = useState(680);
  const [viewMode, setViewMode] = useState<'monthly' | 'scatter'>('monthly');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hoveredScatterId, setHoveredScatterId] = useState<string | null>(null);

  const model = useMemo(() => {
    const organikLogs = feedLogs.filter((l) => l.feedType !== 'Limbah Pasar Organik');
    const pasarLogs = feedLogs.filter((l) => l.feedType === 'Limbah Pasar Organik');

    const liveOrganikFeed = organikLogs.reduce((s, l) => s + l.quantityKg, 0);
    const liveOrganikBiomass = organikLogs.reduce((s, l) => s + l.biomassGainKg, 0);
    const liveOrganikGrowthPct =
      liveOrganikFeed > 0
        ? Number(((liveOrganikBiomass / liveOrganikFeed) * 100).toFixed(1))
        : 22.4;

    const livePasarFeed = pasarLogs.reduce((s, l) => s + l.quantityKg, 0);
    const livePasarBiomass = pasarLogs.reduce((s, l) => s + l.biomassGainKg, 0);
    const livePasarGrowthPct =
      livePasarFeed > 0
        ? Number(((livePasarBiomass / livePasarFeed) * 100).toFixed(1))
        : 23.0;

    // 6-month correlation dataset anchored on MONTHLY_ENVIRONMENTAL_SERIES + live feedLogs
    const organikBaseSeries = [18.4, 19.6, 20.8, 21.5, 22.3];
    const pasarBaseSeries = [17.9, 19.1, 20.2, 21.8, 22.6];

    const monthlySeries: MonthlyCorrelationPoint[] = MONTHLY_ENVIRONMENTAL_SERIES.map(
      (item, idx) => {
        const isLatest = idx === MONTHLY_ENVIRONMENTAL_SERIES.length - 1;
        const baseOrganikKg = Math.round(item.householdKg + item.culinaryKg * 0.44);
        const basePasarKg = Math.round(item.culinaryKg * 0.56);

        const organikFeedKg = isLatest
          ? Math.max(baseOrganikKg, Math.round(liveOrganikFeed))
          : baseOrganikKg;
        const pasarFeedKg = isLatest
          ? Math.max(basePasarKg, Math.round(livePasarFeed))
          : basePasarKg;

        const organikGrowthPct = isLatest
          ? liveOrganikGrowthPct
          : (organikBaseSeries[idx] ?? 21.0);
        const pasarGrowthPct = isLatest
          ? livePasarGrowthPct
          : (pasarBaseSeries[idx] ?? 20.5);

        return {
          month: item.month,
          organikFeedKg,
          pasarFeedKg,
          organikBiomassKg: Number(((organikFeedKg * organikGrowthPct) / 100).toFixed(1)),
          pasarBiomassKg: Number(((pasarFeedKg * pasarGrowthPct) / 100).toFixed(1)),
          organikGrowthPct,
          pasarGrowthPct,
        };
      }
    );

    const scatterPoints: ScatterCorrelationPoint[] = [
      ...monthlySeries.map((m) => ({
        id: `m-org-${m.month}`,
        label: `${m.month} · Organik Terpilah`,
        category: 'organik' as const,
        feedKg: m.organikFeedKg,
        biomassKg: m.organikBiomassKg,
        efficiencyPct: m.organikGrowthPct,
      })),
      ...monthlySeries.map((m) => ({
        id: `m-psr-${m.month}`,
        label: `${m.month} · Limbah Pasar`,
        category: 'pasar' as const,
        feedKg: m.pasarFeedKg,
        biomassKg: m.pasarBiomassKg,
        efficiencyPct: m.pasarGrowthPct,
      })),
      ...feedLogs.slice(0, 12).map((log, i) => ({
        id: `log-${log.id}-${i}`,
        label: `${log.batchCode} (${log.feedType})`,
        category: (log.feedType === 'Limbah Pasar Organik' ? 'pasar' : 'organik') as
          | 'organik'
          | 'pasar',
        feedKg: log.quantityKg,
        biomassKg: log.biomassGainKg,
        efficiencyPct: log.conversionEfficiencyPct,
      })),
    ];

    const organikScatter = scatterPoints.filter((p) => p.category === 'organik');
    const pasarScatter = scatterPoints.filter((p) => p.category === 'pasar');
    const organikReg = computeLinearRegression(organikScatter);
    const pasarReg = computeLinearRegression(pasarScatter);

    const avgOrganikGrowthPct = Number(
      (
        monthlySeries.reduce((s, d) => s + d.organikGrowthPct, 0) / monthlySeries.length
      ).toFixed(1)
    );
    const avgPasarGrowthPct = Number(
      (monthlySeries.reduce((s, d) => s + d.pasarGrowthPct, 0) / monthlySeries.length).toFixed(1)
    );
    const totalOrganikBiomassKg = Number(
      monthlySeries.reduce((s, d) => s + d.organikBiomassKg, 0).toFixed(1)
    );
    const totalPasarBiomassKg = Number(
      monthlySeries.reduce((s, d) => s + d.pasarBiomassKg, 0).toFixed(1)
    );

    return {
      monthlySeries,
      scatterPoints,
      organikReg,
      pasarReg,
      avgOrganikGrowthPct,
      avgPasarGrowthPct,
      totalOrganikBiomassKg,
      totalPasarBiomassKg,
      liveOrganikGrowthPct,
      livePasarGrowthPct,
    };
  }, [feedLogs]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const nextW = el.clientWidth;
      if (nextW > 220) setWidth(nextW);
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
    const margin = { top: 20, right: 54, bottom: 32, left: 48 };
    const innerWidth = Math.max(220, width - margin.left - margin.right);
    const innerHeight = height - margin.top - margin.bottom;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    if (viewMode === 'monthly') {
      const xBand = d3
        .scaleBand<string>()
        .domain(model.monthlySeries.map((d) => d.month))
        .range([0, innerWidth])
        .padding(0.28);

      const xSub = d3
        .scaleBand<string>()
        .domain(['organik', 'pasar'])
        .range([0, xBand.bandwidth()])
        .padding(0.14);

      const maxFeedKg =
        d3.max(model.monthlySeries, (d) => Math.max(d.organikFeedKg, d.pasarFeedKg)) ?? 2000;

      const yFeed = d3
        .scaleLinear()
        .domain([0, Math.ceil(maxFeedKg * 1.18)])
        .nice()
        .range([innerHeight, 0]);

      const minGrowth =
        d3.min(model.monthlySeries, (d) => Math.min(d.organikGrowthPct, d.pasarGrowthPct)) ?? 15;
      const maxGrowth =
        d3.max(model.monthlySeries, (d) => Math.max(d.organikGrowthPct, d.pasarGrowthPct)) ?? 28;

      const yGrowth = d3
        .scaleLinear()
        .domain([Math.max(0, Math.floor(minGrowth - 3)), Math.ceil(maxGrowth + 3)])
        .nice()
        .range([innerHeight, 0]);

      // Horizontal Gridlines aligned to growth axis
      g.append('g')
        .selectAll('line')
        .data(yGrowth.ticks(5))
        .join('line')
        .attr('x1', 0)
        .attr('x2', innerWidth)
        .attr('y1', (d) => yGrowth(d))
        .attr('y2', (d) => yGrowth(d))
        .attr('stroke', 'rgba(148, 163, 184, 0.22)')
        .attr('stroke-dasharray', '3 3');

      // Left Axis: Biomass Growth Rate (%)
      g.append('g')
        .call(
          d3
            .axisLeft(yGrowth)
            .ticks(5)
            .tickFormat((d) => `${Number(d)}%`)
        )
        .call((axis) => axis.select('.domain').remove())
        .call((axis) => axis.selectAll('line').remove())
        .selectAll('text')
        .attr('fill', '#64748b')
        .attr('font-size', '11px');

      // Right Axis: Feed Input Volume (kg)
      g.append('g')
        .attr('transform', `translate(${innerWidth},0)`)
        .call(
          d3
            .axisRight(yFeed)
            .ticks(5)
            .tickFormat((d) => `${Number(d)} kg`)
        )
        .call((axis) => axis.select('.domain').remove())
        .call((axis) => axis.selectAll('line').remove())
        .selectAll('text')
        .attr('fill', '#94a3b8')
        .attr('font-size', '10px');

      // Bottom Axis: Months
      g.append('g')
        .attr('transform', `translate(0,${innerHeight})`)
        .call(d3.axisBottom(xBand))
        .call((axis) => axis.select('.domain').attr('stroke', 'rgba(148, 163, 184, 0.3)'))
        .call((axis) => axis.selectAll('line').remove())
        .selectAll('text')
        .attr('fill', '#64748b')
        .attr('font-size', '11px');

      // Translucent Grouped Feed Volume Bars
      model.monthlySeries.forEach((d, idx) => {
        const groupX = xBand(d.month) ?? 0;
        const isHovered = hoveredIdx === idx;

        g.append('rect')
          .attr('x', groupX + (xSub('organik') ?? 0))
          .attr('y', yFeed(d.organikFeedKg))
          .attr('width', xSub.bandwidth())
          .attr('height', Math.max(2, innerHeight - yFeed(d.organikFeedKg)))
          .attr('rx', 4)
          .attr('fill', '#059669')
          .attr('opacity', isHovered ? 0.34 : 0.2);

        g.append('rect')
          .attr('x', groupX + (xSub('pasar') ?? 0))
          .attr('y', yFeed(d.pasarFeedKg))
          .attr('width', xSub.bandwidth())
          .attr('height', Math.max(2, innerHeight - yFeed(d.pasarFeedKg)))
          .attr('rx', 4)
          .attr('fill', '#d97706')
          .attr('opacity', isHovered ? 0.34 : 0.2);
      });

      const xCenter = (m: string) => (xBand(m) ?? 0) + xBand.bandwidth() / 2;

      // Biomass Growth Rate Lines
      const organikLine = d3
        .line<MonthlyCorrelationPoint>()
        .x((d) => xCenter(d.month))
        .y((d) => yGrowth(d.organikGrowthPct))
        .curve(d3.curveMonotoneX);

      const pasarLine = d3
        .line<MonthlyCorrelationPoint>()
        .x((d) => xCenter(d.month))
        .y((d) => yGrowth(d.pasarGrowthPct))
        .curve(d3.curveMonotoneX);

      g.append('path')
        .datum(model.monthlySeries)
        .attr('fill', 'none')
        .attr('stroke', '#059669')
        .attr('stroke-width', 2.6)
        .attr('d', organikLine);

      g.append('path')
        .datum(model.monthlySeries)
        .attr('fill', 'none')
        .attr('stroke', '#d97706')
        .attr('stroke-width', 2.6)
        .attr('stroke-dasharray', '5 3')
        .attr('d', pasarLine);

      // Nodes + Hit Targets
      model.monthlySeries.forEach((d, idx) => {
        const cx = xCenter(d.month);
        const orgY = yGrowth(d.organikGrowthPct);
        const psrY = yGrowth(d.pasarGrowthPct);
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
          .attr('cy', orgY)
          .attr('r', isHovered ? 5.5 : 4)
          .attr('fill', '#059669')
          .attr('stroke', '#ffffff')
          .attr('stroke-width', 1.5);

        g.append('circle')
          .attr('cx', cx)
          .attr('cy', psrY)
          .attr('r', isHovered ? 5.5 : 4)
          .attr('fill', '#d97706')
          .attr('stroke', '#ffffff')
          .attr('stroke-width', 1.5);

        g.append('rect')
          .attr('x', xBand(d.month) ?? 0)
          .attr('y', 0)
          .attr('width', xBand.bandwidth())
          .attr('height', innerHeight)
          .attr('fill', 'transparent')
          .style('cursor', 'pointer')
          .on('mouseenter', () => setHoveredIdx(idx))
          .on('mouseleave', () => setHoveredIdx(null));
      });
    } else {
      // Scatter Plot + D3 Linear Regression Correlation Lines
      const maxX = d3.max(model.scatterPoints, (d) => d.feedKg) ?? 2000;
      const maxY = d3.max(model.scatterPoints, (d) => d.biomassKg) ?? 450;

      const x = d3
        .scaleLinear()
        .domain([0, Math.ceil(maxX * 1.1)])
        .nice()
        .range([0, innerWidth]);

      const y = d3
        .scaleLinear()
        .domain([0, Math.ceil(maxY * 1.12)])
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
        .attr('stroke', 'rgba(148, 163, 184, 0.22)')
        .attr('stroke-dasharray', '3 3');

      g.append('g')
        .call(
          d3
            .axisLeft(y)
            .ticks(5)
            .tickFormat((d) => `${Number(d)} kg`)
        )
        .call((axis) => axis.select('.domain').remove())
        .call((axis) => axis.selectAll('line').remove())
        .selectAll('text')
        .attr('fill', '#64748b')
        .attr('font-size', '11px');

      g.append('g')
        .attr('transform', `translate(0,${innerHeight})`)
        .call(
          d3
            .axisBottom(x)
            .ticks(6)
            .tickFormat((d) => `${Number(d)} kg`)
        )
        .call((axis) => axis.select('.domain').attr('stroke', 'rgba(148, 163, 184, 0.3)'))
        .call((axis) => axis.selectAll('line').remove())
        .selectAll('text')
        .attr('fill', '#64748b')
        .attr('font-size', '11px');

      // Regression lines
      const drawRegLine = (
        reg: { slope: number; intercept: number },
        color: string,
        dashed: boolean
      ) => {
        const x1Val = 0;
        const x2Val = maxX * 1.02;
        const y1Val = Math.max(0, reg.slope * x1Val + reg.intercept);
        const y2Val = Math.max(0, Math.min(maxY * 1.1, reg.slope * x2Val + reg.intercept));
        const lineSel = g
          .append('line')
          .attr('x1', x(x1Val))
          .attr('y1', y(y1Val))
          .attr('x2', x(x2Val))
          .attr('y2', y(y2Val))
          .attr('stroke', color)
          .attr('stroke-width', 2)
          .attr('opacity', 0.85);
        if (dashed) {
          lineSel.attr('stroke-dasharray', '5 4');
        }
      };

      drawRegLine(model.organikReg, '#059669', false);
      drawRegLine(model.pasarReg, '#d97706', true);

      // Scatter points
      model.scatterPoints.forEach((pt) => {
        const isHovered = hoveredScatterId === pt.id;
        const baseRadius = Math.max(4.5, Math.min(8.5, pt.efficiencyPct * 0.28));

        g.append('circle')
          .attr('cx', x(pt.feedKg))
          .attr('cy', y(pt.biomassKg))
          .attr('r', isHovered ? baseRadius + 2.5 : baseRadius)
          .attr('fill', pt.category === 'organik' ? '#059669' : '#d97706')
          .attr('fill-opacity', isHovered ? 0.95 : 0.78)
          .attr('stroke', '#ffffff')
          .attr('stroke-width', 1.5)
          .style('cursor', 'pointer')
          .on('mouseenter', () => setHoveredScatterId(pt.id))
          .on('mouseleave', () => setHoveredScatterId(null));
      });
    }
  }, [model, width, viewMode, hoveredIdx, hoveredScatterId]);

  const activeMonth =
    hoveredIdx !== null
      ? model.monthlySeries[hoveredIdx]
      : model.monthlySeries[model.monthlySeries.length - 1];

  const activeScatter =
    hoveredScatterId !== null
      ? model.scatterPoints.find((p) => p.id === hoveredScatterId) ?? null
      : null;

  const growthDelta = Number(
    (activeMonth.organikGrowthPct - activeMonth.pasarGrowthPct).toFixed(1)
  );

  return (
    <div className="border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h4 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <GitCompareArrows className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            Perbandingan Visual Korelasi Pakan (D3): Organik Terpilah vs Limbah Pasar
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Analisis korelasi jenis pakan terhadap laju pertumbuhan biomassa maggot dalam rentang 6
            bulan terakhir (Jul–Des)
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => setViewMode('monthly')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'monthly'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Korelasi Bulanan (Jul–Des)
          </button>
          <button
            type="button"
            onClick={() => setViewMode('scatter')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'scatter'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Plot Regresi Korelasi
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-1.5 rounded-full bg-emerald-600 inline-block" />
          Pakan Organik Terpilah (Sayur, Sisa Masakan, Kopi &amp; Dedak)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-1.5 rounded-full bg-amber-600 inline-block" />
          Limbah Pasar Organik
        </span>
        <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-auto font-mono">
          {viewMode === 'monthly'
            ? 'Garis: Laju Pertumbuhan Biomassa (%) · Batang: Volume Pakan (kg)'
            : `Korelasi Pearson: Organik r=${model.organikReg.r} · Limbah Pasar r=${model.pasarReg.r}`}
        </span>
      </div>

      {/* D3 Canvas */}
      <div ref={containerRef} className="w-full relative">
        <svg
          ref={svgRef}
          width={width}
          height={270}
          role="img"
          aria-label="Grafik D3 korelasi jenis pakan organik versus limbah pasar terhadap pertumbuhan biomassa maggot bulanan"
          className="w-full overflow-visible"
        />
      </div>

      {/* Inspection & Insight Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800 items-center">
        {viewMode === 'monthly' ? (
          <div className="lg:col-span-6 grid grid-cols-3 gap-3">
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {hoveredIdx !== null ? `Bulan ${activeMonth.month}` : 'Bulan Terkini (Des)'} · Organik
              </p>
              <p className="text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {activeMonth.organikGrowthPct}%
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {activeMonth.organikBiomassKg} kg / {activeMonth.organikFeedKg} kg
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Limbah Pasar Organik
              </p>
              <p className="text-base font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                {activeMonth.pasarGrowthPct}%
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {activeMonth.pasarBiomassKg} kg / {activeMonth.pasarFeedKg} kg
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Selisih Efisiensi</p>
              <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {growthDelta >= 0 ? `+${growthDelta}%` : `${growthDelta}%`}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {growthDelta >= 0 ? 'Unggul Organik' : 'Unggul Limbah Pasar'}
              </p>
            </div>
          </div>
        ) : (
          <div className="lg:col-span-6 grid grid-cols-3 gap-3">
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {activeScatter ? activeScatter.label : 'Korelasi Organik (r)'}
              </p>
              <p className="text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {activeScatter ? `${activeScatter.efficiencyPct}%` : `r = ${model.organikReg.r}`}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {activeScatter
                  ? `${activeScatter.biomassKg} kg / ${activeScatter.feedKg} kg`
                  : `Rata-rata ${model.avgOrganikGrowthPct}%`}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Korelasi Limbah Pasar (r)
              </p>
              <p className="text-base font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
                r = {model.pasarReg.r}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Rata-rata {model.avgPasarGrowthPct}%
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Total Biomassa 6 Bln</p>
              <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {(model.totalOrganikBiomassKg + model.totalPasarBiomassKg).toLocaleString('id-ID')} kg
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Gabungan kedua pakan</p>
            </div>
          </div>
        )}

        <div className="lg:col-span-6 flex items-start gap-2.5 rounded-xl bg-stone-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 p-3 text-xs">
          <TrendingUp className="w-4 h-4 text-emerald-700 dark:text-emerald-400 mt-0.5 shrink-0" />
          <p className="text-slate-600 dark:text-slate-300">
            Selama 6 bulan,{' '}
            <strong className="text-slate-900 dark:text-slate-100">Pakan Organik Terpilah</strong>{' '}
            mencatat rata-rata laju pertumbuhan{' '}
            <strong className="font-mono text-emerald-700 dark:text-emerald-400">
              {model.avgOrganikGrowthPct}%
            </strong>{' '}
            ({model.totalOrganikBiomassKg.toLocaleString('id-ID')} kg biomassa), sedangkan{' '}
            <strong className="text-slate-900 dark:text-slate-100">Limbah Pasar Organik</strong>{' '}
            mencapai{' '}
            <strong className="font-mono text-amber-700 dark:text-amber-400">
              {model.avgPasarGrowthPct}%
            </strong>{' '}
            ({model.totalPasarBiomassKg.toLocaleString('id-ID')} kg biomassa). Kombinasi pakan
            terpilah &amp; ampas kopi membantu menstabilkan laju konversi pada fase larva dewasa.
          </p>
        </div>
      </div>
    </div>
  );
}

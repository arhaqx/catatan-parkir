import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { ChartArea, ChartColumn } from 'lucide-react';
import { money, reportDate, schedule, STANDARD_CAPACITY } from '../../utils/parking';

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const r = payload[0].payload;
  const extra = r.total_motorcycles - STANDARD_CAPACITY;
  return (
    <div className="chart-tooltip">
      <strong>{reportDate(r.date)}</strong>
      <span>{schedule(r.date)}</span>
      <span>
        {r.total_motorcycles} motor{extra > 0 ? ' · ' + extra + ' di atas standar' : ''}
      </span>
      <b>{money(r.total_revenue)}</b>
    </div>
  );
}

export default function ReportChart({ reports, mode, setMode }) {
  const data = useMemo(() => [...reports].reverse(), [reports]);
  const Chart = mode === 'bar' ? BarChart : AreaChart;
  return (
    <div>
      <div className="section-header">
        <p>Garis putus-putus menandai standar {STANDARD_CAPACITY} motor.</p>
        <div className="segmented" aria-label="Jenis grafik" role="group">
          <button type="button" aria-pressed={mode === 'bar'} onClick={() => setMode('bar')}>
            <ChartColumn />
            Batang
          </button>
          <button type="button" aria-pressed={mode === 'area'} onClick={() => setMode('area')}>
            <ChartArea />
            Area
          </button>
        </div>
      </div>
      <div className="report-chart">
        <ResponsiveContainer width="100%" height="100%" debounce={40}>
          <Chart
            data={data}
            margin={{ top: 10, right: 10, left: -12, bottom: 0 }}
            accessibilityLayer
          >
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis
              dataKey="date"
              tickFormatter={(d) => reportDate(d, 'chart')}
              minTickGap={32}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--muted)', fontSize: 13 }}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              tick={{ fill: 'var(--muted)', fontSize: 13 }}
            />
            <Tooltip
              content={<ChartTooltip />}
              cursor={mode === 'bar' ? { fill: 'var(--soft)' } : { stroke: 'var(--muted)' }}
            />
            <ReferenceLine
              y={STANDARD_CAPACITY}
              ifOverflow="extendDomain"
              strokeDasharray="4 4"
              stroke="var(--muted)"
            />
            {mode === 'bar' ? (
              <Bar
                dataKey="total_motorcycles"
                name="Motor"
                fill="var(--accent)"
                maxBarSize={38}
                radius={[3, 3, 0, 0]}
                isAnimationActive={false}
              />
            ) : (
              <Area
                type="linear"
                dataKey="total_motorcycles"
                name="Motor"
                stroke="var(--accent)"
                strokeWidth={2.5}
                fill="var(--accent)"
                fillOpacity={0.12}
                dot={{ r: 3, fill: 'var(--accent)' }}
                isAnimationActive={false}
              />
            )}
          </Chart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

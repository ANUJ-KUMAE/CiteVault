import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, LineChart as LineIcon, PieChart as PieIcon } from 'lucide-react';
import { ChartSpec } from '../types';

const CHART_COLORS = [
  '#818cf8',
  '#34d399',
  '#fbbf24',
  '#38bdf8',
  '#f472b6',
  '#a78bfa',
  '#fb7185',
  '#2dd4bf',
];

interface ChartCardProps {
  chart: ChartSpec;
}

export const ChartCard: React.FC<ChartCardProps> = ({ chart }) => {
  const [chartType, setChartType] = useState<'bar' | 'line' | 'pie'>(
    chart.type,
  );

  const formatValue = (val: number | string) => {
    const num = Number(val);
    const formatted = Number.isFinite(num) ? num.toLocaleString() : String(val);
    return chart.unit ? `${formatted} ${chart.unit}` : formatted;
  };

  const truncateLabel = (label: string) =>
    label.length > 14 ? `${label.slice(0, 12)}…` : label;

  return (
    <div className="rounded-xl border border-slate-700/80 bg-slate-950/80 p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-xs sm:text-sm font-semibold text-slate-100">
            {chart.title}
          </h4>
          {(chart.xLabel || chart.yLabel || chart.unit) && (
            <p className="text-[11px] text-slate-400">
              {[chart.yLabel, chart.xLabel && `by ${chart.xLabel}`, chart.unit && `(${chart.unit})`]
                .filter(Boolean)
                .join(' • ')}
            </p>
          )}
        </div>

        <div className="inline-flex rounded-lg bg-slate-900 border border-slate-800 p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setChartType('bar')}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md transition ${
              chartType === 'bar'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BarChart3 className="w-3 h-3" />
            Bar
          </button>
          <button
            type="button"
            onClick={() => setChartType('line')}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md transition ${
              chartType === 'line'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <LineIcon className="w-3 h-3" />
            Line
          </button>
          <button
            type="button"
            onClick={() => setChartType('pie')}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md transition ${
              chartType === 'pie'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <PieIcon className="w-3 h-3" />
            Pie
          </button>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <div
          className="h-64"
          style={{
            minWidth:
              chartType !== 'pie' && chart.data.length > 5
                ? `${chart.data.length * 64}px`
                : '100%',
          }}
        >
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'bar' ? (
              <BarChart
                data={chart.data}
                margin={{ top: 8, right: 12, left: 4, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  tickFormatter={truncateLabel}
                  interval={0}
                  angle={chart.data.length > 4 ? -20 : 0}
                  textAnchor={chart.data.length > 4 ? 'end' : 'middle'}
                />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} width={52} />
                <Tooltip
                  formatter={(value) => [
                    formatValue(value as number | string),
                    chart.yLabel || 'Value',
                  ]}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '0.5rem',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                  {chart.data.map((_, idx) => (
                    <Cell
                      key={`bar-${idx}`}
                      fill={CHART_COLORS[idx % CHART_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            ) : chartType === 'line' ? (
              <LineChart
                data={chart.data}
                margin={{ top: 8, right: 12, left: 4, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  tickFormatter={truncateLabel}
                  interval={0}
                  angle={chart.data.length > 4 ? -20 : 0}
                  textAnchor={chart.data.length > 4 ? 'end' : 'middle'}
                />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} width={52} />
                <Tooltip
                  formatter={(value) => [
                    formatValue(value as number | string),
                    chart.yLabel || 'Value',
                  ]}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '0.5rem',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="#818cf8"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#34d399' }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            ) : (
              <PieChart>
                <Tooltip
                  formatter={(value) => [
                    formatValue(value as number | string),
                    chart.yLabel || 'Value',
                  ]}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '0.5rem',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: '11px', color: '#cbd5e1' }}
                />
                <Pie
                  data={chart.data}
                  dataKey="value"
                  nameKey="label"
                  cx="50%"
                  cy="45%"
                  outerRadius={78}
                  label={({ name }) => truncateLabel(String(name ?? ''))}
                >
                  {chart.data.map((_, idx) => (
                    <Cell
                      key={`pie-${idx}`}
                      fill={CHART_COLORS[idx % CHART_COLORS.length]}
                    />
                  ))}
                </Pie>
              </PieChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};


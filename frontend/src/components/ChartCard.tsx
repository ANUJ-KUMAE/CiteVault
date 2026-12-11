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
import { useAppSelector } from '../store/store';
import { ChartSpec } from '../types';

const CHART_COLORS = [
  '#4f46e5',
  '#059669',
  '#d97706',
  '#0284c7',
  '#db2777',
  '#7c3aed',
  '#e11d48',
  '#0d9488',
];

const CHART_COLORS_DARK = [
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
  const themeMode = useAppSelector((s) => s.theme.mode);
  const isDark = themeMode === 'dark';

  const palette = isDark ? CHART_COLORS_DARK : CHART_COLORS;
  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const tickColor = isDark ? '#94a3b8' : '#475569';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    borderColor: isDark ? '#334155' : '#cbd5e1',
    borderRadius: '0.5rem',
    fontSize: '12px',
    color: isDark ? '#f8fafc' : '#0f172a',
  };
  const tooltipItemStyle = {
    color: isDark ? '#f8fafc' : '#0f172a',
  };
  const tooltipLabelStyle = {
    color: isDark ? '#cbd5e1' : '#334155',
    fontWeight: 600,
    marginBottom: '2px',
  };

  const formatValue = (val: number | string) => {
    const num = Number(val);
    const formatted = Number.isFinite(num) ? num.toLocaleString() : String(val);
    return chart.unit ? `${formatted} ${chart.unit}` : formatted;
  };

  const truncateLabel = (label: string) =>
    label.length > 14 ? `${label.slice(0, 12)}…` : label;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 dark:border-slate-700/80 dark:bg-slate-950/80 p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
            {chart.title}
          </h4>
          {(chart.xLabel || chart.yLabel || chart.unit) && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {[
                chart.yLabel,
                chart.xLabel && `by ${chart.xLabel}`,
                chart.unit && `(${chart.unit})`,
              ]
                .filter(Boolean)
                .join(' • ')}
            </p>
          )}
        </div>

        <div className="inline-flex rounded-lg bg-white border border-slate-200 dark:bg-slate-900 dark:border-slate-800 p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setChartType('bar')}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md transition ${
              chartType === 'bar'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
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
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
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
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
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
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: tickColor, fontSize: 11 }}
                  tickFormatter={truncateLabel}
                  interval={0}
                  angle={chart.data.length > 4 ? -20 : 0}
                  textAnchor={chart.data.length > 4 ? 'end' : 'middle'}
                />
                <YAxis tick={{ fill: tickColor, fontSize: 11 }} width={52} />
                <Tooltip
                  formatter={(value) => [
                    formatValue(value as number | string),
                    chart.yLabel || 'Value',
                  ]}
                  contentStyle={tooltipStyle}
                  itemStyle={tooltipItemStyle}
                  labelStyle={tooltipLabelStyle}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                  {chart.data.map((_, idx) => (
                    <Cell
                      key={`bar-${idx}`}
                      fill={palette[idx % palette.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            ) : chartType === 'line' ? (
              <LineChart
                data={chart.data}
                margin={{ top: 8, right: 12, left: 4, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: tickColor, fontSize: 11 }}
                  tickFormatter={truncateLabel}
                  interval={0}
                  angle={chart.data.length > 4 ? -20 : 0}
                  textAnchor={chart.data.length > 4 ? 'end' : 'middle'}
                />
                <YAxis tick={{ fill: tickColor, fontSize: 11 }} width={52} />
                <Tooltip
                  formatter={(value) => [
                    formatValue(value as number | string),
                    chart.yLabel || 'Value',
                  ]}
                  contentStyle={tooltipStyle}
                  itemStyle={tooltipItemStyle}
                  labelStyle={tooltipLabelStyle}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke={palette[0]}
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: palette[1] }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            ) : (
              <PieChart>
                <Tooltip
                  formatter={(value, name) => [
                    formatValue(value as number | string),
                    String(name || chart.yLabel || 'Value'),
                  ]}
                  contentStyle={tooltipStyle}
                  itemStyle={tooltipItemStyle}
                  labelStyle={tooltipLabelStyle}
                />
                <Legend wrapperStyle={{ fontSize: '11px', color: tickColor }} />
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
                      fill={palette[idx % palette.length]}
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

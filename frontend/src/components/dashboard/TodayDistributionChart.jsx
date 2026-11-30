import React from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

const ChartTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div className="rounded-xl border border-slate-100 bg-white/95 px-3 py-2 text-xs font-semibold text-slate-800 shadow-xl backdrop-blur-sm">
      <span className="inline-block h-2 w-2 rounded-full mr-1.5" style={{ background: item.payload?.color }} />
      <span>{item.name}: </span>
      <span className="text-violet-600">{item.value?.toLocaleString()}</span>
    </div>
  );
};

export const TodayDistributionChart = ({ data, dateLabel }) => {
  const total = data.reduce((sum, item) => sum + item.value, 0);

  return (
    <section className="flex h-full flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] lg:p-6">
      <div className="mb-2">
        <h3 className="text-base font-bold text-slate-800">Today&apos;s Distribution</h3>
        <p className="mt-0.5 text-xs text-slate-400">{dateLabel}</p>
      </div>

      <div className="my-auto flex flex-col items-center gap-5 sm:flex-row lg:gap-6">
        <div className="relative h-[200px] w-full max-w-[210px] shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius={58}
                outerRadius={84}
                paddingAngle={4}
                stroke="none"
                cornerRadius={4}
              >
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<ChartTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Total</span>
            <span className="text-xl font-black text-slate-800">{total.toLocaleString()}</span>
          </div>
        </div>

        <div className="w-full space-y-2.5">
          {data.map((item) => {
            const pct = total ? ((item.value / total) * 100).toFixed(1) : '0.0';
            return (
              <div
                key={item.name}
                className="flex items-center justify-between rounded-xl bg-slate-50/60 px-3 py-2 text-xs transition hover:bg-slate-50"
              >
                <div className="flex items-center gap-2 font-medium text-slate-700">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: item.color }} />
                  <span>{item.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">{item.value.toLocaleString()}</span>
                  <span className="w-11 text-right text-[11px] font-semibold text-slate-400">{pct}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

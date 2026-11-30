import React from 'react';
import { INSTITUTION_STATS } from './landingData';

export const StatsBar = () => (
  <section className="max-w-4xl mx-auto px-5 sm:px-8 py-14 sm:py-16">
    <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
      {INSTITUTION_STATS.map((stat) => (
        <div key={stat.label}>
          <div className="text-3xl sm:text-[2.15rem] font-extrabold text-blue-600 tracking-tight">
            {stat.value}
          </div>
          <div className="text-xs sm:text-sm font-medium text-slate-400 mt-1.5">
            {stat.label}
          </div>
        </div>
      ))}
    </div>
  </section>
);

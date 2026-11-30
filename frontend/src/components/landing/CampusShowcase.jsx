import React from 'react';
import { CAMPUS_STATS } from './landingData';

export const CampusShowcase = () => (
  <div className="max-w-5xl mx-auto px-5 sm:px-8">
    <div className="relative rounded-2xl overflow-hidden shadow-[0_24px_60px_-20px_rgba(15,23,42,0.35)]">
      <img
        src="/campus.jpg"
        alt="University campus building"
        className="w-full h-[240px] sm:h-[320px] md:h-[380px] object-cover object-[center_40%]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none" />

      <div className="absolute bottom-4 left-4 sm:bottom-6 sm:left-6 flex items-end gap-2 sm:gap-3">
        {CAMPUS_STATS.map((stat) => (
          <div
            key={stat.label}
            className="bg-white/95 backdrop-blur-sm rounded-xl px-3 py-2.5 sm:px-4 sm:py-3 shadow-lg min-w-[4.5rem] sm:min-w-[6.5rem]"
          >
            <div className="text-sm sm:text-base font-bold text-slate-900 leading-none">
              {stat.value}
            </div>
            <div className="text-[9px] sm:text-[11px] text-slate-500 font-medium mt-1 whitespace-nowrap">
              {stat.label}
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

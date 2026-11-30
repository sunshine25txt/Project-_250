import React from 'react';
import { Award, BookOpen, CalendarCheck } from 'lucide-react';
import { ACCENT_STYLES, FEATURES } from './landingData';

const ICONS = { BookOpen, CalendarCheck, Award };

export const FeaturesSection = () => (
  <section id="features" className="scroll-mt-24 py-20 bg-slate-50/80 border-t border-slate-100">
    <div className="max-w-6xl mx-auto px-5 sm:px-8">
      <div className="text-center max-w-2xl mx-auto mb-14">
        <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-600 text-[11px] font-semibold uppercase tracking-wider">
          Core Capabilities
        </span>
        <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mt-4">
          Engineered for seamless campus operations
        </h2>
        <p className="text-slate-500 text-sm sm:text-base mt-3">
          Everything educators, administrators, and students need in a unified platform.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {FEATURES.map((feature) => {
          const Icon = ICONS[feature.icon];
          const accent = ACCENT_STYLES[feature.accent];
          return (
            <article
              key={feature.title}
              className="bg-white rounded-3xl p-8 border border-slate-100 shadow-sm hover:shadow-md transition-shadow"
            >
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-5 ${accent.icon}`}
              >
                <Icon className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">{feature.title}</h3>
              <p className="text-slate-500 text-sm leading-relaxed">{feature.description}</p>
            </article>
          );
        })}
      </div>
    </div>
  </section>
);

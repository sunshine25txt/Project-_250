import React from 'react';
import { GraduationCap, ShieldCheck, Users } from 'lucide-react';
import { ACCENT_STYLES, ROLES } from './landingData';

const ICONS = { ShieldCheck, GraduationCap, Users };

export const RolesSection = ({ onDemoLogin, onRegisterRole }) => (
  <section id="roles" className="scroll-mt-24 py-20 bg-white">
    <div className="max-w-6xl mx-auto px-5 sm:px-8">
      <div className="text-center max-w-2xl mx-auto mb-14">
        <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-600 text-[11px] font-semibold uppercase tracking-wider">
          Role-Tailored Experiences
        </span>
        <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mt-4">
          One platform, customized for every role
        </h2>
        <p className="text-slate-500 text-sm sm:text-base mt-3">
          Create and store your real account directly in the database, tailored for students and instructors.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {ROLES.map((role) => {
          const Icon = ICONS[role.icon];
          const accent = ACCENT_STYLES[role.accent];
          return (
            <article
              key={role.title}
              className="p-8 rounded-3xl bg-slate-50 border border-slate-100 flex flex-col justify-between"
            >
              <div>
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${accent.chip}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-2">{role.title}</h3>
                <p className="text-slate-500 text-sm leading-relaxed mb-6">
                  {role.description}
                </p>
              </div>

              <div className="space-y-2 mt-4 pt-4 border-t border-slate-200/60">
                <button
                  type="button"
                  onClick={() => onRegisterRole ? onRegisterRole(role.roleKey) : onDemoLogin(role.demoEmail, role.demoPassword)}
                  className={`w-full py-2.5 rounded-xl bg-white text-xs font-bold border transition-colors shadow-sm ${accent.button}`}
                >
                  {role.cta} →
                </button>
                <button
                  type="button"
                  onClick={() => onDemoLogin(role.demoEmail, role.demoPassword)}
                  className="w-full py-1 text-[11px] font-medium text-slate-400 hover:text-slate-600 transition-colors text-center"
                >
                  Or test with sample data
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  </section>
);

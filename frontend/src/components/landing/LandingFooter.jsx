import React from 'react';
import { BrandLogo } from './BrandLogo';
import { NAV_LINKS } from './landingData';

export const LandingFooter = ({ onScrollTo }) => (
  <footer id="about" className="scroll-mt-24 bg-slate-900 text-white pt-16 pb-10">
    <div className="max-w-6xl mx-auto px-5 sm:px-8">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-12 border-b border-slate-800">
        <div className="md:col-span-2">
          <BrandLogo inverted onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
          <p className="text-slate-400 text-sm max-w-sm leading-relaxed mt-4">
            A modern school management portal for student records, attendance, grades, and
            campus communications — built for higher education.
          </p>
        </div>
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">
            Navigation
          </h4>
          <ul className="space-y-2 text-sm text-slate-400">
            {NAV_LINKS.map((link) => (
              <li key={link.id}>
                <button
                  type="button"
                  onClick={() => onScrollTo(link.id)}
                  className="hover:text-white transition-colors"
                >
                  {link.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">
            Platform
          </h4>
          <ul className="space-y-2 text-sm text-slate-400">
            <li>Role-based dashboards</li>
            <li>Secure authentication</li>
            <li>Attendance & gradebook</li>
            <li>Designed for universities</li>
          </ul>
        </div>
      </div>

      <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
        <p>© {new Date().getFullYear()} Academiq Management System. All rights reserved.</p>
        <p>Designed for higher education excellence.</p>
      </div>
    </div>
  </footer>
);

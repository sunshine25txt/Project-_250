import React from 'react';
import { GraduationCap, ChevronRight } from 'lucide-react';

export const HeroSection = ({ onAccessDashboard, onCreateAccount }) => (
  <section className="pt-16 sm:pt-20 pb-10 px-5 text-center">
    <div className="max-w-3xl mx-auto">
      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-blue-100 bg-white text-blue-600 text-[11px] font-semibold tracking-wide mb-7 shadow-sm">
        <GraduationCap className="w-3.5 h-3.5" />
        <span>University Management Platform</span>
      </div>

      <h1 className="text-[2.35rem] sm:text-5xl md:text-[3.4rem] font-bold tracking-tight text-slate-900 leading-[1.15] mb-5">
        The modern platform
        <br />
        for{' '}
        <span className="font-serif italic font-medium text-blue-600">
          academic excellence
        </span>
      </h1>

      <p className="text-slate-500 text-sm sm:text-[15px] max-w-xl mx-auto leading-relaxed mb-8">
        Streamline student records, attendance, assignments, and communications — unified in
        one system designed for higher education.
      </p>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onAccessDashboard}
          className="px-5 py-2.5 rounded-full text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-600/25 inline-flex items-center gap-1.5 transition-colors"
        >
          Access Dashboard
          <ChevronRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onCreateAccount}
          className="px-5 py-2.5 rounded-full text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 shadow-sm transition-colors"
        >
          Create Account
        </button>
      </div>
    </div>
  </section>
);

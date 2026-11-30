import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { NAV_LINKS } from './landingData';

export const LandingNavbar = ({
  onSignIn,
  onGetStarted,
  onScrollTo,
  onHome,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (id) => {
    setMobileOpen(false);
    onScrollTo(id);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-[4.5rem] flex items-center justify-between">
        <BrandLogo
          onClick={() => {
            setMobileOpen(false);
            onHome();
          }}
        />

        <nav className="hidden md:flex items-center gap-9 text-[13px] font-medium text-slate-500">
          {NAV_LINKS.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => onScrollTo(link.id)}
              className="hover:text-slate-900 transition-colors"
            >
              {link.label}
            </button>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-5">
          <button
            type="button"
            onClick={onSignIn}
            className="text-[13px] font-medium text-slate-600 hover:text-slate-900 transition-colors"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={onGetStarted}
            className="px-4 py-2 rounded-full text-[13px] font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-sm shadow-blue-600/25 transition-colors"
          >
            Get Started
          </button>
        </div>

        <button
          type="button"
          className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-50"
          onClick={() => setMobileOpen((open) => !open)}
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-100 bg-white px-5 py-4 space-y-3">
          {NAV_LINKS.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => handleNav(link.id)}
              className="block w-full text-left text-sm font-medium text-slate-600 py-2"
            >
              {link.label}
            </button>
          ))}
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onSignIn();
              }}
              className="flex-1 py-2.5 rounded-full text-sm font-semibold text-slate-700 border border-slate-200"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onGetStarted();
              }}
              className="flex-1 py-2.5 rounded-full text-sm font-semibold text-white bg-blue-600"
            >
              Get Started
            </button>
          </div>
        </div>
      )}
    </header>
  );
};

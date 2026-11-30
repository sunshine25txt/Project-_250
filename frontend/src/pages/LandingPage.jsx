import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { LandingNavbar } from '../components/landing/LandingNavbar';
import { HeroSection } from '../components/landing/HeroSection';
import { CampusShowcase } from '../components/landing/CampusShowcase';
import { StatsBar } from '../components/landing/StatsBar';
import { FeaturesSection } from '../components/landing/FeaturesSection';
import { RolesSection } from '../components/landing/RolesSection';
import { LandingFooter } from '../components/landing/LandingFooter';
import { AuthModal, Field } from '../components/landing/AuthModal';

export const LandingPage = () => {
  const { login, register } = useAuth();

  const [loginOpen, setLoginOpen] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRole, setRegRole] = useState('student');
  const [regPhone, setRegPhone] = useState('');
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState('');
  const [regSuccess, setRegSuccess] = useState('');

  const scrollToSection = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');
    if (!loginEmail.trim() || !loginPassword) {
      setLoginError('Please enter both email and password');
      return;
    }
    setLoginLoading(true);
    try {
      await login(loginEmail.trim().toLowerCase(), loginPassword);
    } catch (err) {
      setLoginError(err.response?.data?.error || 'Invalid email or password. Please verify your credentials.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleDemoLogin = async (email, password) => {
    setLoginEmail(email);
    setLoginPassword(password);
    setLoginOpen(true);
    setLoginError('');
    setLoginLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      setLoginError(err.response?.data?.error || 'Failed to login with demo account');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setRegError('');
    setRegSuccess('');

    if (!regName.trim() || !regEmail.trim() || !regPassword) {
      setRegError('Please provide your name, email, and password');
      return;
    }
    if (regPassword.length < 4) {
      setRegError('Password must be at least 4 characters');
      return;
    }

    setRegLoading(true);
    try {
      await register({
        name: regName.trim(),
        email: regEmail.trim().toLowerCase(),
        password: regPassword,
        role: regRole,
        phone: regPhone.trim(),
      });
      setRegSuccess('Account created and saved to database! Logging you in...');
    } catch (err) {
      setRegError(err.response?.data?.error || 'Failed to create account. Please check your details.');
    } finally {
      setRegLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <LandingNavbar
        onSignIn={() => setLoginOpen(true)}
        onGetStarted={() => setRegisterOpen(true)}
        onScrollTo={scrollToSection}
        onHome={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      />

      <main>
        <HeroSection
          onAccessDashboard={() => setLoginOpen(true)}
          onCreateAccount={() => setRegisterOpen(true)}
        />
        <CampusShowcase />
        <StatsBar />
        <FeaturesSection />
        <RolesSection
          onDemoLogin={handleDemoLogin}
          onRegisterRole={(roleKey) => {
            setRegRole(roleKey || 'student');
            setRegisterOpen(true);
          }}
        />
      </main>

      <LandingFooter onScrollTo={scrollToSection} />

      {loginOpen && (
        <AuthModal
          title="Sign in to Academiq"
          subtitle="Access your academic records and dashboard"
          error={loginError}
          onClose={() => setLoginOpen(false)}
          onSubmit={handleLoginSubmit}
          loading={loginLoading}
          submitLabel="Sign In"
          footer={
            <div className="mt-5 space-y-4">
              <div className="text-center">
                <p className="text-xs text-slate-600">
                  Don't have an account yet?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setLoginOpen(false);
                      setRegisterOpen(true);
                      setLoginError('');
                    }}
                    className="font-bold text-blue-600 hover:text-blue-700 underline underline-offset-2"
                  >
                    Create a new account
                  </button>
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <p className="text-center text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Or test using pre-configured demo account
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleDemoLogin('admin@school.com', 'admin123')}
                    className="py-1.5 px-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold border border-slate-200 transition-colors"
                  >
                    Demo Admin
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDemoLogin('sarah.smith@school.com', 'teacher123')}
                    className="py-1.5 px-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold border border-slate-200 transition-colors"
                  >
                    Demo Teacher
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDemoLogin('alex.morgan@school.com', 'student123')}
                    className="py-1.5 px-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold border border-slate-200 transition-colors"
                  >
                    Demo Student
                  </button>
                </div>
              </div>
            </div>
          }
        >
          <Field
            label="Email Address"
            type="email"
            required
            value={loginEmail}
            onChange={(e) => setLoginEmail(e.target.value)}
            placeholder="your-email@school.com"
          />
          <Field
            label="Password"
            type="password"
            required
            value={loginPassword}
            onChange={(e) => setLoginPassword(e.target.value)}
            placeholder="••••••••"
          />
        </AuthModal>
      )}

      {registerOpen && (
        <AuthModal
          title="Create Academiq Account"
          subtitle="New accounts are saved directly into the PostgreSQL database"
          error={regError}
          success={regSuccess}
          onClose={() => setRegisterOpen(false)}
          onSubmit={handleRegisterSubmit}
          loading={regLoading}
          submitLabel="Create Account & Sign In"
          footer={
            <div className="mt-4 text-center">
              <p className="text-xs text-slate-600">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setRegisterOpen(false);
                    setLoginOpen(true);
                    setRegError('');
                  }}
                  className="font-bold text-blue-600 hover:text-blue-700 underline underline-offset-2"
                >
                  Sign in here
                </button>
              </p>
            </div>
          }
        >
          <Field
            label="Full Name *"
            type="text"
            required
            value={regName}
            onChange={(e) => setRegName(e.target.value)}
            placeholder="e.g. Eleanor Vance"
          />
          <Field
            label="Email Address *"
            type="email"
            required
            value={regEmail}
            onChange={(e) => setRegEmail(e.target.value)}
            placeholder="name@school.com"
          />
          <Field
            label="Password * (min 4 characters)"
            type="password"
            required
            value={regPassword}
            onChange={(e) => setRegPassword(e.target.value)}
            placeholder="••••••••"
          />
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              Account Role *
            </label>
            <select
              value={regRole}
              onChange={(e) => setRegRole(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-blue-600 focus:outline-none"
            >
              <option value="student">Student</option>
              <option value="teacher">Faculty / Teacher</option>
              <option value="admin">Administrator</option>
            </select>
          </div>
          <Field
            label="Phone Number (Optional)"
            type="text"
            value={regPhone}
            onChange={(e) => setRegPhone(e.target.value)}
            placeholder="+1 (555) 000-0000"
          />
        </AuthModal>
      )}
    </div>
  );
};

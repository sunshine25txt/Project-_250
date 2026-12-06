import React, { useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  GraduationCap,
  Loader2,
  Menu,
  School,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';
import { useAuth } from '../context/AuthContext';
import { forgotPasswordApi, resetPasswordApi } from '../api';

const NAV_LINKS = [
  { id: 'features', label: 'Features' },
  { id: 'roles', label: 'Roles' },
  { id: 'about', label: 'About' },
];

const registrationNotice = (role) => role === 'teacher'
  ? 'Teacher account requested. An administrator must approve it before you can sign in.'
  : 'Student account requested. You can sign in after the school enrolls you in a class and approves your account.';

const FEATURES = [
  {
    title: 'Curriculum & Classes',
    description:
      'Schedule courses, assign classrooms, allocate faculty, and manage enrollments from one place.',
    icon: BookOpen,
    accent: 'blue',
  },
  {
    title: 'Automated Attendance',
    description:
      'Daily roll call with one-click status updates for Present, Late, Absent, and Excused records.',
    icon: CalendarCheck,
    accent: 'emerald',
  },
  {
    title: 'Dynamic Gradebook',
    description:
      'Record assessments, auto-compute averages, and generate clear student report cards.',
    icon: Award,
    accent: 'violet',
  },
];

const ROLES = [
  {
    title: 'Administrators',
    roleKey: 'admin',
    description:
      'Full control over admissions, faculty records, curriculum scheduling, and campus-wide notices.',
    icon: ShieldCheck,
    accent: 'violet',
    cta: 'Administrator sign-in',
  },
  {
    title: 'Faculty & Instructors',
    roleKey: 'teacher',
    description:
      'Take attendance, evaluate assignments, post course notices, and monitor class performance.',
    icon: GraduationCap,
    accent: 'emerald',
    cta: 'Request a teacher account',
  },
  {
    title: 'Students',
    roleKey: 'student',
    description:
      'Check timetables, view grades with letter rankings, and track real-time attendance logs.',
    icon: Users,
    accent: 'blue',
    cta: 'Create a student account',
  },
];

const ACCENT_STYLES = {
  blue: {
    icon: 'bg-blue-50 text-blue-600',
    chip: 'bg-blue-100 text-blue-700',
    button: 'text-black border-slate-300 hover:bg-slate-100',
  },
  emerald: {
    icon: 'bg-emerald-50 text-emerald-600',
    chip: 'bg-emerald-100 text-emerald-700',
    button: 'text-black border-slate-300 hover:bg-slate-100',
  },
  violet: {
    icon: 'bg-violet-50 text-violet-600',
    chip: 'bg-violet-100 text-violet-700',
    button: 'text-black border-slate-300 hover:bg-slate-100',
  },
};

const BrandLogo = ({ onClick, inverted = false }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex items-center gap-2.5 group"
    aria-label="Academiq home"
  >
    <span
      className={`w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-sm ${
        inverted ? 'bg-blue-500' : 'bg-blue-600 shadow-blue-600/20'
      }`}
    >
      <School className="w-5 h-5" />
    </span>
    <span
      className={`text-[1.15rem] font-bold tracking-tight ${
        inverted ? 'text-white' : 'text-slate-900'
      }`}
    >
      Academiq
    </span>
  </button>
);

const LandingNavbar = ({ onSignIn, onGetStarted, onScrollTo, onHome }) => {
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

const HeroSection = ({ onAccessDashboard, onCreateAccount }) => (
  <section className="pt-16 sm:pt-20 pb-10 px-5 text-center">
    <div className="max-w-3xl mx-auto">
      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-blue-100 bg-white text-blue-600 text-[11px] font-semibold tracking-wide mb-7 shadow-sm">
        <GraduationCap className="w-3.5 h-3.5" />
        <span>School management</span>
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
        one system designed for schools.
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

const CampusShowcase = () => (
  <div className="max-w-5xl mx-auto px-5 sm:px-8">
    <div className="relative rounded-2xl overflow-hidden shadow-[0_24px_60px_-20px_rgba(15,23,42,0.35)]">
      <img
        src="/campus.jpg"
        alt="School campus"
        className="w-full h-[240px] sm:h-[320px] md:h-[380px] object-cover object-[center_40%]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none" />


    </div>
  </div>
);

const FeaturesSection = () => (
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
          const Icon = feature.icon;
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

const RolesSection = ({ onSignIn, onRegisterRole }) => (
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
          Teacher registration requires administrator approval.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {ROLES.map((role) => {
          const Icon = role.icon;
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
                  onClick={() => role.roleKey === 'admin' ? onSignIn() : onRegisterRole(role.roleKey)}
                  className={`w-full py-2.5 rounded-xl bg-white text-xs font-bold border transition-colors shadow-sm ${accent.button}`}
                >
                  {role.cta} →
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  </section>
);

const LandingFooter = ({ onScrollTo }) => (
  <footer id="about" className="scroll-mt-24 bg-slate-900 text-white pt-16 pb-10">
    <div className="max-w-6xl mx-auto px-5 sm:px-8">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-12 border-b border-slate-800">
        <div className="md:col-span-2">
          <BrandLogo inverted onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
          <p className="text-slate-400 text-sm max-w-sm leading-relaxed mt-4">
            A modern school management portal for student records, attendance, grades, and
            campus communications — built for schools.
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
            <li>Designed for schools</li>
          </ul>
        </div>
      </div>

      <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
        <p>© {new Date().getFullYear()} Academiq Management System. All rights reserved.</p>
      </div>
    </div>
  </footer>
);

const AuthModal = ({
  title,
  subtitle,
  error,
  success,
  onClose,
  onSubmit,
  loading,
  submitLabel,
  children,
  footer,
}) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
    <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 p-8 z-10">
      <button
        type="button"
        onClick={onClose}
        className="absolute top-5 right-5 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
        aria-label="Close"
      >
        <X className="w-5 h-5" />
      </button>

      <div className="text-center mb-6">
        <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center mx-auto mb-3 shadow-md shadow-blue-500/20">
          <School className="w-6 h-6" />
        </div>
        <h3 className="text-xl font-extrabold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500 mt-1">{subtitle}</p>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2 text-rose-600 text-xs">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-emerald-700 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-4">
        {children}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-md shadow-blue-600/25 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : submitLabel}
        </button>
      </form>

      {footer}
    </div>
  </div>
);

const Field = ({ label, ...props }) => (
  <div>
    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
      {label}
    </label>
    <input
      {...props}
      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-600 focus:outline-none"
    />
  </div>
);

export const LandingPage = () => {
  const { login, loginWithGoogle, register } = useAuth();

  const [loginOpen, setLoginOpen] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [googleProfileOpen, setGoogleProfileOpen] = useState(false);
  const [googleCred, setGoogleCred] = useState('');
  const [resetStep, setResetStep] = useState('forgot');
  const [resetEmail, setResetEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginNotice, setLoginNotice] = useState('');

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRole, setRegRole] = useState('student');
  const [regPhone, setRegPhone] = useState('');
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState('');

  const scrollToSection = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoginNotice('');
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

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setRegError('');

    if (!regName.trim() || !regEmail.trim() || !regPassword) {
      setRegError('Please provide your name, email, and password');
      return;
    }
    if ([...regPassword].length < 12 || new TextEncoder().encode(regPassword).length > 72) {
      setRegError('Use at least 12 characters and at most 72 UTF-8 bytes');
      return;
    }

    setRegLoading(true);
    try {
      const result = await register({
        name: regName.trim(),
        email: regEmail.trim().toLowerCase(),
        password: regPassword,
        role: regRole,
        phone: regPhone.trim(),
      });
      setRegPassword('');
      if (result.pending_approval) {
        setRegisterOpen(false);
        setLoginError('');
        setLoginNotice(registrationNotice(result.pending_role));
        setLoginOpen(true);
      }
    } catch (err) {
      setRegError(err.response?.data?.error || 'Failed to create account. Please check your details.');
    } finally {
      setRegLoading(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setResetError('');
    setResetSuccess('');
    if (!resetEmail.trim()) {
      setResetError('Please enter your email address');
      return;
    }
    setResetLoading(true);
    try {
      const res = await forgotPasswordApi(resetEmail.trim().toLowerCase());
      setResetSuccess(res.message);
      setResetStep('reset');
    } catch (err) {
      setResetError(err.response?.data?.error || 'Failed to send OTP');
    } finally {
      setResetLoading(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setResetError('');
    setResetSuccess('');
    if (!/^\d{6}$/.test(resetOtp.trim())) {
      setResetError('Please enter the 6-digit OTP');
      return;
    }
    if ([...resetNewPassword].length < 12 || new TextEncoder().encode(resetNewPassword).length > 72) {
      setResetError('Use at least 12 characters and at most 72 UTF-8 bytes');
      return;
    }
    setResetLoading(true);
    try {
      const res = await resetPasswordApi(
        resetEmail.trim().toLowerCase(),
        resetOtp.trim(),
        resetNewPassword
      );
      setResetOtp('');
      setResetNewPassword('');
      setForgotOpen(false);
      setLoginEmail(resetEmail.trim().toLowerCase());
      setLoginPassword('');
      setLoginError('');
      setLoginNotice(res.message);
      setLoginOpen(true);
    } catch (err) {
      setResetError(err.response?.data?.error || 'Invalid or expired OTP');
    } finally {
      setResetLoading(false);
    }
  };

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const content = (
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
        <FeaturesSection />
        <RolesSection
          onSignIn={() => setLoginOpen(true)}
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
          success={loginNotice}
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

              {googleClientId && (
                <div className="pt-3 border-t border-slate-100">
                  <p className="text-center text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Or continue with Google
                  </p>
                  <div className="flex justify-center">
                    <GoogleLogin
                      onSuccess={async (cred) => {
                        setLoginError('');
                        try {
                          const res = await loginWithGoogle(cred.credential);
                          if (res?.needs_registration) {
                            setGoogleCred(cred.credential);
                            setRegName(res.google_profile?.name || '');
                            setRegEmail(res.google_profile?.email || '');
                            setRegRole('student');
                            setRegPhone('');
                            setRegError('');
                            setLoginOpen(false);
                            setGoogleProfileOpen(true);
                          }
                        } catch (err) {
                          setLoginError(err.response?.data?.error || 'Google sign-in failed');
                        }
                      }}
                      onError={() => setLoginError('Google sign-in failed')}
                      width="320"
                    />
                  </div>
                </div>
              )}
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
          <div className="flex justify-end -mt-2">
            <button
              type="button"
              onClick={() => {
                setLoginOpen(false);
                setResetEmail(loginEmail);
                setResetStep('forgot');
                setResetError('');
                setResetSuccess('');
                setForgotOpen(true);
              }}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              Forgot password?
            </button>
          </div>
        </AuthModal>
      )}

      {forgotOpen && (
        <AuthModal
          title={resetStep === 'forgot' ? 'Reset password' : 'Enter your reset code'}
          subtitle={
            resetStep === 'forgot'
              ? 'Request a six-digit reset code by email'
              : `Reset codes expire after 10 minutes. Check ${resetEmail}`
          }
          error={resetError}
          success={resetSuccess}
          onClose={() => setForgotOpen(false)}
          onSubmit={resetStep === 'forgot' ? handleForgotSubmit : handleResetSubmit}
          loading={resetLoading}
          submitLabel={resetStep === 'forgot' ? 'Send reset code' : 'Reset Password'}
          footer={
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => {
                  setForgotOpen(false);
                  setLoginOpen(true);
                  setResetError('');
                  setResetSuccess('');
                }}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 underline underline-offset-2"
              >
                Back to Sign In
              </button>
            </div>
          }
        >
          {resetStep === 'forgot' ? (
            <Field
              label="Email Address"
              type="email"
              required
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="your-email@school.com"
            />
          ) : (
            <>

              <Field
                label="Six-digit reset code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={resetOtp}
                onChange={(e) => setResetOtp(e.target.value)}
                placeholder="123456"
              />
              <Field
                label="New password (minimum 12 characters)"
                type="password"
                required
                value={resetNewPassword}
                onChange={(e) => setResetNewPassword(e.target.value)}
                placeholder="••••••••"
              />
            </>
          )}
        </AuthModal>
      )}

      {registerOpen && (
        <AuthModal
          title="Create Academiq Account"
          subtitle="Submit a school account request for administrator approval"
          error={regError}
          onClose={() => setRegisterOpen(false)}
          onSubmit={handleRegisterSubmit}
          loading={regLoading}
          submitLabel="Request account"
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
            autoComplete="name"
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
            label="Password (minimum 12 characters)"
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

      {googleProfileOpen && (
        <AuthModal
          title="Complete Your Profile"
          subtitle="Finish setting up your Google account"
          error={regError}
          onClose={() => {
            setGoogleCred('');
            setGoogleProfileOpen(false);
          }}
          onSubmit={async (e) => {
            e.preventDefault();
            setRegError('');
            setRegLoading(true);
            try {
              const result = await loginWithGoogle(googleCred, {
                name: regName.trim(),
                role: regRole,
                phone: regPhone.trim(),
              });
              setGoogleCred('');
              setGoogleProfileOpen(false);
              if (result.pending_approval) {
                setLoginError('');
                setLoginNotice(registrationNotice(result.pending_role));
                setLoginOpen(true);
              }
            } catch (err) {
              setRegError(err.response?.data?.error || 'Failed to complete registration');
            } finally {
              setRegLoading(false);
            }
          }}
          loading={regLoading}
          submitLabel="Complete Registration"
        >
          <Field
            label="Full Name *"
            type="text"
            required
            value={regName}
            onChange={(e) => setRegName(e.target.value)}
            placeholder="Your full name"
          />
          <Field
            label="Email Address"
            type="email"
            disabled
            value={regEmail}
            onChange={() => {}}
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
  return googleClientId ? <GoogleOAuthProvider clientId={googleClientId}>{content}</GoogleOAuthProvider> : content;
};

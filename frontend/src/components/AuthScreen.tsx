import React, { useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  FileCheck2,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import neonIllustration from '../assets/Neon.png';
import { clearAuthError, login, signup } from '../store/authSlice';
import { useAppDispatch, useAppSelector } from '../store/store';
import { ThemeToggle } from './ThemeToggle';

export const AuthScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const { loading, error } = useAppSelector((s) => s.auth);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'signup') {
      dispatch(signup({ name, email, password }));
    } else {
      dispatch(login({ email, password }));
    }
  };

  const switchMode = (next: 'login' | 'signup') => {
    dispatch(clearAuthError());
    setMode(next);
  };

  return (
    <div className="min-h-[100dvh] bg-slate-50 text-slate-900 dark:bg-[#040717] dark:text-slate-100 flex flex-col relative overflow-hidden transition-colors">
      {/* Ambient neon gradients + sweeping horizon wave */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-36 -left-28 w-[560px] h-[560px] rounded-full bg-indigo-500/15 dark:bg-indigo-600/25 blur-[110px]" />
        <div className="absolute top-1/4 left-1/3 w-[440px] h-[440px] rounded-full bg-violet-500/10 dark:bg-violet-600/20 blur-[110px]" />
        <div className="absolute -bottom-32 -right-20 w-[560px] h-[560px] rounded-full bg-indigo-500/15 dark:bg-indigo-500/25 blur-[110px]" />

        <svg
          className="absolute inset-0 w-full h-full opacity-35 dark:opacity-55"
          viewBox="0 0 1440 900"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="waveGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#6366f1" stopOpacity="0.35" />
              <stop offset="50%" stopColor="#8b5cf6" stopOpacity="0.15" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="waveGrad2" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#4f46e5" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0,740 C240,630 420,840 760,720 C1060,615 1240,700 1440,560 L1440,900 L0,900 Z"
            fill="url(#waveGrad1)"
          />
          <path
            d="M0,180 C260,340 120,620 420,760 C660,870 1080,680 1440,420 L1440,0 L0,0 Z"
            fill="url(#waveGrad2)"
          />
        </svg>
      </div>

      {/* Top Navigation */}
      <header className="relative z-10 w-full max-w-[1380px] mx-auto px-5 sm:px-10 py-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-md shadow-indigo-600/35">
            <ShieldCheck className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white">
            CiteVault
          </span>
        </div>

        <ThemeToggle />
      </header>

      {/* Main Hero + Auth Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-5 sm:px-10 pb-8 pt-2">
        <div className="w-full max-w-[1340px] grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Showcase: Neon Art + Headline + Open Feature Rows */}
          <div className="lg:col-span-7 flex flex-col xl:flex-row items-center gap-6 xl:gap-8 order-2 lg:order-1">
            <div className="relative shrink-0 flex items-center justify-center w-64 sm:w-72 xl:w-[330px]">
              <div
                aria-hidden="true"
                className="absolute inset-6 rounded-full bg-indigo-500/20 dark:bg-indigo-500/35 blur-3xl"
              />
              <img
                src={neonIllustration}
                alt="CiteVault secure PDF, table, and analytics vault"
                className="relative w-full h-auto object-contain drop-shadow-[0_20px_45px_rgba(99,102,241,0.45)] select-none"
              />
            </div>

            <div className="space-y-6 flex-1 max-w-xl text-center xl:text-left">
              <div className="space-y-3.5">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 dark:bg-indigo-500/15 dark:border-indigo-400/35 dark:text-indigo-200 text-xs font-medium shadow-xs">
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300" />
                  Private Document Intelligence
                </div>
                <h1 className="text-3xl sm:text-4xl xl:text-[42px] font-bold tracking-tight text-slate-900 dark:text-white leading-[1.12]">
                  Ask real questions.
                  <br />
                  <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-500 dark:from-indigo-300 dark:via-violet-300 dark:to-indigo-400 bg-clip-text text-transparent">
                    Verify every answer.
                  </span>
                </h1>
                <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  Upload contracts, policies, reports, and table-heavy PDFs. Get plain-language answers backed by exact source citations — never guesses.
                </p>
              </div>

              <div className="space-y-4 text-left pt-1">
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-400/25 flex items-center justify-center shrink-0">
                    <FileCheck2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Cited or Abstained
                    </p>
                    <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Every claim links to its document, active version, and page — or refuses to guess when evidence is missing.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-400/25 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Version-Safe &amp; Table-Aware
                    </p>
                    <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Uploading v2 supersedes v1 automatically, and complex tables stay intact with column headers preserved.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-400/25 flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Private &amp; Hard-Deletable
                    </p>
                    <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Strict per-user isolation. Deleting a document permanently purges files, vectors, and cached snippets.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Glassmorphic Auth Card */}
          <div className="lg:col-span-5 order-1 lg:order-2">
            <div className="w-full max-w-[440px] mx-auto rounded-3xl bg-white/95 dark:bg-gradient-to-b dark:from-[#121738]/85 dark:to-[#0a0d22]/90 backdrop-blur-xl border border-slate-200 dark:border-indigo-400/30 shadow-2xl shadow-slate-200/80 dark:shadow-[0_24px_70px_rgba(79,70,229,0.25)] p-7 sm:p-9">
              <div className="text-center mb-6">
                <div className="inline-flex items-center gap-2 mb-3">
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-sm shadow-indigo-600/30">
                    <ShieldCheck className="w-3.5 h-3.5 text-white" />
                  </div>
                  <span className="font-bold text-sm text-slate-900 dark:text-white">
                    CiteVault
                  </span>
                </div>
                <div key={mode} className="animate-auth-text">
                  <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                    {mode === 'login' ? 'Welcome back' : 'Create your account'}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1.5">
                    {mode === 'login'
                      ? 'Sign in to access your private document vault.'
                      : 'Set up your isolated workspace in seconds.'}
                  </p>
                </div>
              </div>

              {/* Smooth sliding pill tab switcher */}
              <div className="relative grid grid-cols-2 p-1 bg-slate-100 dark:bg-[#070a1d]/90 rounded-full border border-slate-200 dark:border-indigo-500/25 mb-6">
                <div
                  aria-hidden="true"
                  className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-white shadow-xs dark:bg-gradient-to-r dark:from-indigo-500 dark:to-violet-600 dark:shadow-md dark:shadow-indigo-600/30 transition-transform duration-300 ease-out ${
                    mode === 'signup' ? 'translate-x-full' : 'translate-x-0'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`relative z-10 py-2 text-xs sm:text-sm font-semibold rounded-full transition-colors duration-200 ${
                    mode === 'login'
                      ? 'text-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className={`relative z-10 py-2 text-xs sm:text-sm font-semibold rounded-full transition-colors duration-200 ${
                    mode === 'signup'
                      ? 'text-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleSubmit}>
                {/* Smooth height-animated Full Name field */}
                <div
                  aria-hidden={mode !== 'signup'}
                  className={`grid transition-[grid-template-rows,opacity,margin] duration-300 ease-out ${
                    mode === 'signup'
                      ? 'grid-rows-[1fr] opacity-100 mb-4'
                      : 'grid-rows-[0fr] opacity-0 mb-0 pointer-events-none'
                  }`}
                >
                  <div className="overflow-hidden">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                      Full Name
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        required={mode === 'signup'}
                        disabled={mode !== 'signup'}
                        tabIndex={mode === 'signup' ? 0 : -1}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Alex Rivera"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0d122d]/80 border border-slate-300 dark:border-indigo-400/20 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition"
                      />
                    </div>
                  </div>
                </div>

                <div className="mb-4">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0d122d]/80 border border-slate-300 dark:border-indigo-400/20 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition"
                    />
                  </div>
                </div>

                <div className="mb-4">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0d122d]/80 border border-slate-300 dark:border-indigo-400/20 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 dark:bg-rose-500/10 dark:border-rose-500/30 dark:text-rose-300">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 text-sm font-semibold text-white shadow-lg shadow-indigo-600/30 inline-flex items-center justify-center gap-2 transition mt-2"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Please wait...
                    </>
                  ) : (
                    <>
                      {mode === 'signup' ? 'Create Private Workspace' : 'Sign In'}
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              <p className="mt-6 pt-4 border-t border-slate-200 dark:border-indigo-500/15 text-center text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center justify-center gap-1.5 w-full">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                Protected by JWT authentication &amp; strict per-user data isolation.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

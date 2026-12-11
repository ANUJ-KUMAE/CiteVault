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
  X,
} from 'lucide-react';
import neonIllustration from '../assets/Neon.png';
import { clearAuthError, login, signup } from '../store/authSlice';
import { useAppDispatch, useAppSelector } from '../store/store';
import { ThemeToggle } from './ThemeToggle';

type InfoTopic = 'features' | 'how' | 'security' | null;

const TOPIC_CONTENT: Record<
  Exclude<InfoTopic, null>,
  { title: string; bullets: string[] }
> = {
  features: {
    title: 'Core Capabilities',
    bullets: [
      'Upload PDF, DOCX, CSV, TSV, Markdown, TXT, and JSON files into your private vault.',
      'Table-aware parsing keeps rows and headers intact inside Markdown tables.',
      'Interactive Bar, Line, and Pie charts generated strictly from retrieved document numbers.',
    ],
  },
  how: {
    title: 'How CiteVault Works',
    bullets: [
      'Hybrid Retrieval fuses semantic vector similarity, PostgreSQL full-text search, and exact SKU/ID matching via Reciprocal Rank Fusion.',
      'Every answer carries clickable [1], [2] citations pointing to the exact document, active version, and page.',
      'If supporting evidence is missing, CiteVault abstains instead of guessing.',
    ],
  },
  security: {
    title: 'Privacy & Version Safety',
    bullets: [
      'Strict per-user isolation: every query and stored file path is scoped to your verified JWT.',
      'Uploading a newer version automatically deactivates older versions so stale clauses never leak.',
      'Permanent delete removes disk files, database chunks/vectors, and scrubs past citation snippets.',
    ],
  },
};

export const AuthScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const { loading, error } = useAppSelector((s) => s.auth);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [activeTopic, setActiveTopic] = useState<InfoTopic>(null);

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
    <div className="min-h-[100dvh] bg-slate-50 text-slate-900 dark:bg-[#060919] dark:text-slate-100 flex flex-col relative overflow-hidden transition-colors">
      {/* Ambient neon radial glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-32 -left-24 w-[460px] h-[460px] rounded-full bg-indigo-500/15 dark:bg-indigo-600/20 blur-3xl" />
        <div className="absolute top-1/3 left-1/4 w-[380px] h-[380px] rounded-full bg-violet-500/10 dark:bg-violet-600/15 blur-3xl" />
        <div className="absolute -bottom-36 -right-24 w-[460px] h-[460px] rounded-full bg-indigo-500/10 dark:bg-indigo-500/20 blur-3xl" />
      </div>

      {/* Top Navigation */}
      <header className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-md shadow-indigo-600/30">
              <ShieldCheck className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white">
              CiteVault
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => setActiveTopic('features')}
              className="hover:text-indigo-600 dark:hover:text-white transition"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => setActiveTopic('how')}
              className="hover:text-indigo-600 dark:hover:text-white transition"
            >
              How it Works
            </button>
            <button
              type="button"
              onClick={() => setActiveTopic('security')}
              className="hover:text-indigo-600 dark:hover:text-white transition"
            >
              Security
            </button>
          </nav>
        </div>

        <ThemeToggle />
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-8 py-6 lg:py-10">
        <div className="w-full max-w-7xl grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Hero: Neon illustration + Copy + Trust Pillars */}
          <div className="lg:col-span-7 flex flex-col xl:flex-row items-center xl:items-start gap-6 xl:gap-8 order-2 lg:order-1">
            {/* Neon 3D Artwork */}
            <div className="relative shrink-0 flex items-center justify-center w-48 sm:w-56 xl:w-64">
              <div
                aria-hidden="true"
                className="absolute inset-4 rounded-full bg-indigo-500/20 dark:bg-indigo-500/30 blur-2xl"
              />
              <img
                src={neonIllustration}
                alt="CiteVault secure PDF, table, and analytics vault"
                className="relative w-full h-auto object-contain drop-shadow-[0_18px_35px_rgba(99,102,241,0.35)] select-none"
              />
            </div>

            {/* Headline & Feature Pillars */}
            <div className="space-y-5 flex-1 max-w-lg text-center xl:text-left">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 dark:bg-indigo-500/15 dark:border-indigo-400/30 dark:text-indigo-300 text-xs font-medium">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Private Document Intelligence
                </div>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                  Ask real questions.
                  <br />
                  <span className="bg-gradient-to-r from-indigo-600 to-violet-600 dark:from-indigo-400 dark:to-violet-400 bg-clip-text text-transparent">
                    Verify every answer.
                  </span>
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Upload contracts, policies, reports, and table-heavy PDFs. Get plain-language answers backed by exact source citations — never guesses.
                </p>
              </div>

              <div className="space-y-2.5 text-left">
                <div className="flex items-start gap-3 p-3 rounded-xl bg-white/85 dark:bg-slate-900/55 border border-slate-200/90 dark:border-slate-800/80 backdrop-blur-sm shadow-xs">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/20 flex items-center justify-center shrink-0">
                    <FileCheck2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Cited or Abstained
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Every claim links to its document, active version, and page — or refuses to guess when evidence is missing.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-xl bg-white/85 dark:bg-slate-900/55 border border-slate-200/90 dark:border-slate-800/80 backdrop-blur-sm shadow-xs">
                  <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/20 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Version-Safe &amp; Table-Aware
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Uploading v2 supersedes v1 automatically, and complex tables stay intact with column headers preserved.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-xl bg-white/85 dark:bg-slate-900/55 border border-slate-200/90 dark:border-slate-800/80 backdrop-blur-sm shadow-xs">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200/70 dark:border-indigo-500/20 flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Private &amp; Hard-Deletable
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Strict per-user isolation. Deleting a document permanently purges files, vectors, and cached snippets.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Auth Card */}
          <div className="lg:col-span-5 order-1 lg:order-2">
            <div className="w-full max-w-md mx-auto bg-white/95 dark:bg-slate-900/75 backdrop-blur-xl border border-slate-200 dark:border-indigo-500/25 rounded-2xl shadow-2xl shadow-slate-200/70 dark:shadow-indigo-950/50 p-6 sm:p-8">
              <div className="text-center mb-6">
                <div className="inline-flex items-center gap-2 mb-3">
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-sm shadow-indigo-600/30">
                    <ShieldCheck className="w-3.5 h-3.5 text-white" />
                  </div>
                  <span className="font-bold text-sm text-slate-900 dark:text-white">
                    CiteVault
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                  {mode === 'login' ? 'Welcome back' : 'Create your account'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {mode === 'login'
                    ? 'Sign in to access your private document vault.'
                    : 'Set up your isolated workspace in seconds.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-950/90 rounded-xl border border-slate-200 dark:border-slate-800 mb-6">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition ${
                    mode === 'login'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-gradient-to-r dark:from-indigo-600 dark:to-violet-600 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition ${
                    mode === 'signup'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-gradient-to-r dark:from-indigo-600 dark:to-violet-600 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'signup' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Full Name
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Alex Rivera"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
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
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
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
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-300 dark:border-slate-800 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition"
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
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 dark:bg-rose-500/10 dark:border-rose-500/30 dark:text-rose-300">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 text-sm font-semibold text-white shadow-md shadow-indigo-600/25 inline-flex items-center justify-center gap-2 transition"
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

              <p className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 text-center text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center justify-center gap-1.5 w-full">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                Protected by JWT authentication &amp; strict per-user data isolation.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Info modal for top nav links */}
      {activeTopic && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveTopic(null)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {TOPIC_CONTENT[activeTopic].title}
              </h3>
              <button
                type="button"
                onClick={() => setActiveTopic(null)}
                className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed list-disc pl-4">
              {TOPIC_CONTENT[activeTopic].bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { FolderOpen, LogOut, ShieldCheck } from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { ChatPanel } from './components/ChatPanel';
import { CitationDrawer } from './components/CitationDrawer';
import { DocumentInspectorModal } from './components/DocumentInspectorModal';
import { DocumentSidebar } from './components/DocumentSidebar';
import { ThemeToggle } from './components/ThemeToggle';
import { fetchHealth, fetchMe, logout } from './store/authSlice';
import { fetchConversations } from './store/chatSlice';
import { fetchDocuments } from './store/documentsSlice';
import { useAppDispatch, useAppSelector } from './store/store';

export const App: React.FC = () => {
  const dispatch = useAppDispatch();
  const { user, token, initializing } = useAppSelector((s) => s.auth);
  const docCount = useAppSelector((s) => s.documents.items.length);
  const [mobileVaultOpen, setMobileVaultOpen] = useState(false);

  useEffect(() => {
    void dispatch(fetchHealth());
    if (token && !user) {
      void dispatch(fetchMe());
    }
  }, [dispatch, token, user]);

  useEffect(() => {
    if (user) {
      void dispatch(fetchDocuments());
      void dispatch(fetchConversations());
    }
  }, [dispatch, user]);

  if (initializing) {
    return (
      <div className="min-h-[100dvh] bg-slate-50 text-slate-600 dark:bg-slate-950 dark:text-slate-300 flex items-center justify-center text-sm">
        Restoring private workspace...
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="h-[100dvh] flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 overflow-hidden transition-colors">
      <header className="px-3 sm:px-5 py-2.5 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileVaultOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700 text-xs font-medium shrink-0 transition"
            aria-label="Open document vault"
          >
            <FolderOpen className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>Docs ({docCount})</span>
          </button>

          <div className="w-7 h-7 rounded-lg bg-indigo-600 hidden sm:flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 text-white" />
          </div>
          <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
            ViralLens Docs
          </span>
          <span className="hidden md:inline-flex text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 shrink-0">
            Grounded RAG
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 text-xs shrink-0">
          <span className="text-slate-500 dark:text-slate-400 hidden md:inline truncate max-w-[260px]">
            Signed in as{' '}
            <strong className="text-slate-800 dark:text-slate-200">
              {user.name}
            </strong>{' '}
            ({user.email})
          </span>
          <ThemeToggle />
          <button
            type="button"
            onClick={() => dispatch(logout())}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        <DocumentSidebar
          mobileOpen={mobileVaultOpen}
          onCloseMobile={() => setMobileVaultOpen(false)}
        />
        <ChatPanel onOpenVault={() => setMobileVaultOpen(true)} />
        <CitationDrawer />
      </div>

      <DocumentInspectorModal />
    </div>
  );
};

export default App;

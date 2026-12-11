import React, { useEffect } from 'react';
import { LogOut, ShieldCheck } from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { ChatPanel } from './components/ChatPanel';
import { CitationDrawer } from './components/CitationDrawer';
import { DocumentInspectorModal } from './components/DocumentInspectorModal';
import { DocumentSidebar } from './components/DocumentSidebar';
import { fetchHealth, fetchMe, logout } from './store/authSlice';
import { fetchConversations } from './store/chatSlice';
import { fetchDocuments } from './store/documentsSlice';
import { useAppDispatch, useAppSelector } from './store/store';

export const App: React.FC = () => {
  const dispatch = useAppDispatch();
  const { user, token, initializing } = useAppSelector((s) => s.auth);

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
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-sm">
        Restoring private workspace...
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="h-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      <header className="h-13 px-5 py-2.5 border-b border-slate-800 bg-slate-900 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center">
            <ShieldCheck className="w-4 h-4 text-white" />
          </div>
          <span className="font-semibold text-sm text-white">
            ViralLens Docs
          </span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
            Grounded RAG
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="text-slate-400 hidden sm:inline">
            Signed in as <strong className="text-slate-200">{user.name}</strong> ({user.email})
          </span>
          <button
            type="button"
            onClick={() => dispatch(logout())}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </header>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <DocumentSidebar />
        <ChatPanel />
        <CitationDrawer />
      </div>

      <DocumentInspectorModal />
    </div>
  );
};

export default App;

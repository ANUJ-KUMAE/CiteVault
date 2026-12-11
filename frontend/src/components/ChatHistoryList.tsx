import React, { useMemo, useState } from 'react';
import {
  MessageSquare,
  MessageSquarePlus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  createConversation,
  deleteConversation,
  selectConversation,
} from '../store/chatSlice';
import { useAppDispatch, useAppSelector } from '../store/store';
import { Conversation } from '../types';

interface ChatHistoryListProps {
  onSelectDone?: () => void;
}

function formatTimeLabel(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function getBucketLabel(iso: string): 'Today' | 'Yesterday' | 'Earlier' {
  const d = new Date(iso);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday);
  startOfYesterday.setDate(startOfYesterday.getDate() - 1);

  if (d >= startOfToday) return 'Today';
  if (d >= startOfYesterday) return 'Yesterday';
  return 'Earlier';
}

export const ChatHistoryList: React.FC<ChatHistoryListProps> = ({
  onSelectDone,
}) => {
  const dispatch = useAppDispatch();
  const { conversations, activeConversationId } = useAppSelector((s) => s.chat);
  const scopedDocumentIds = useAppSelector((s) => s.documents.scopedDocumentIds);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? conversations.filter((c) => c.title.toLowerCase().includes(q))
      : conversations;
    return [...list].sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }, [conversations, query]);

  const grouped = useMemo(() => {
    const groups: Record<'Today' | 'Yesterday' | 'Earlier', Conversation[]> = {
      Today: [],
      Yesterday: [],
      Earlier: [],
    };
    for (const c of filtered) {
      groups[getBucketLabel(c.updatedAt)].push(c);
    }
    return groups;
  }, [filtered]);

  const handleNewChat = async () => {
    await dispatch(
      createConversation({
        scopedDocumentIds:
          scopedDocumentIds.length > 0 ? scopedDocumentIds : undefined,
      }),
    );
    onSelectDone?.();
  };

  const handleSelect = async (id: string) => {
    await dispatch(selectConversation(id));
    onSelectDone?.();
  };

  const bucketOrder: Array<'Today' | 'Yesterday' | 'Earlier'> = [
    'Today',
    'Yesterday',
    'Earlier',
  ];

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
        <button
          type="button"
          onClick={() => void handleNewChat()}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white shadow-xs transition"
        >
          <MessageSquarePlus className="w-4 h-4" />
          Start New Chat
        </button>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search chat history..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {filtered.length === 0 ? (
          <div className="text-center py-10 px-4 text-xs text-slate-500 leading-relaxed">
            {conversations.length === 0
              ? 'No conversations yet. Ask a question to start your first chat.'
              : 'No chats match your search.'}
          </div>
        ) : (
          bucketOrder.map((bucket) => {
            const list = grouped[bucket];
            if (list.length === 0) return null;

            return (
              <div key={bucket} className="space-y-1.5">
                <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {bucket}
                </p>
                <div className="space-y-1">
                  {list.map((c) => {
                    const isActive = c.id === activeConversationId;
                    return (
                      <div
                        key={c.id}
                        className={`group flex items-center gap-2 rounded-xl border px-2.5 py-2 transition ${
                          isActive
                            ? 'bg-indigo-50/90 border-indigo-300 text-indigo-950 dark:bg-indigo-950/40 dark:border-indigo-500/50 dark:text-white'
                            : 'bg-slate-50/60 border-transparent hover:bg-slate-100/80 hover:border-slate-200 text-slate-700 dark:bg-slate-950/40 dark:hover:bg-slate-800/60 dark:hover:border-slate-800 dark:text-slate-300'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => void handleSelect(c.id)}
                          className="flex-1 min-w-0 flex items-start gap-2.5 text-left"
                        >
                          <MessageSquare
                            className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                              isActive
                                ? 'text-indigo-600 dark:text-indigo-400'
                                : 'text-slate-400'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium truncate">
                              {c.title}
                            </p>
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                              {formatTimeLabel(c.updatedAt)}
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => dispatch(deleteConversation(c.id))}
                          className="p-1 rounded-md opacity-100 sm:opacity-0 sm:group-hover:opacity-100 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-500 dark:hover:text-rose-400 dark:hover:bg-rose-500/10 transition shrink-0"
                          title="Delete conversation"
                          aria-label={`Delete ${c.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};


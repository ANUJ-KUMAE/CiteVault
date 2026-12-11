import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertTriangle,
  CheckCircle2,
  FolderOpen,
  Loader2,
  MessageSquarePlus,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  askQuestion,
  clearChatError,
  createConversation,
  deleteConversation,
  selectConversation,
  setActiveCitation,
} from '../store/chatSlice';
import { useAppDispatch, useAppSelector } from '../store/store';
import { Citation } from '../types';

interface ChatPanelProps {
  onOpenVault?: () => void;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({ onOpenVault }) => {
  const dispatch = useAppDispatch();
  const {
    conversations,
    activeConversationId,
    messages,
    sending,
    error,
    activeCitation,
  } = useAppSelector((s) => s.chat);
  const { items: documents, scopedDocumentIds } = useAppSelector(
    (s) => s.documents,
  );
  const llmHealth = useAppSelector((s) => s.auth.health?.llm);

  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleSend = async (questionText?: string) => {
    const q = (questionText ?? input).trim();
    if (!q || sending) return;
    if (!questionText) setInput('');

    await dispatch(
      askQuestion({
        conversationId: activeConversationId,
        question: q,
        documentIds:
          scopedDocumentIds.length > 0 ? scopedDocumentIds : undefined,
      }),
    );
  };

  const suggestedPrompts = documents
    .filter(
      (d) =>
        scopedDocumentIds.length === 0 || scopedDocumentIds.includes(d.id),
    )
    .flatMap((d) =>
      d.suggestedQuestions.map((q) => ({ docTitle: d.title, question: q })),
    )
    .slice(0, 6);

  const renderMessageContent = (content: string, citations: Citation[]) => {
    if (citations.length === 0) {
      return (
        <div className="markdown-body text-sm text-slate-200 leading-relaxed overflow-x-auto">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
        </div>
      );
    }

    const linkedMarkdown = content.replace(/\[(\d+)\]/g, (_, n) => {
      return `[\\[${n}\\]](#cite-${n})`;
    });

    return (
      <div className="markdown-body text-sm text-slate-200 leading-relaxed overflow-x-auto">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            a: ({ href, children }) => {
              if (href && href.startsWith('#cite-')) {
                const idx = Number(href.replace('#cite-', ''));
                const cit = citations.find((c) => c.index === idx);
                return (
                  <button
                    type="button"
                    onClick={() => cit && dispatch(setActiveCitation(cit))}
                    className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded bg-indigo-500/20 hover:bg-indigo-500/40 text-indigo-300 text-xs font-semibold border border-indigo-400/30 align-baseline transition"
                  >
                    {children}
                  </button>
                );
              }
              return (
                <a
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="text-indigo-400 underline"
                >
                  {children}
                </a>
              );
            },
          }}
        >
          {linkedMarkdown}
        </ReactMarkdown>
      </div>
    );
  };

  return (
    <main className="flex-1 flex flex-col min-w-0 h-full bg-slate-950">
      <div className="px-3 sm:px-5 py-2.5 sm:py-3 border-b border-slate-800 bg-slate-900/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 sm:pb-0">
          <button
            type="button"
            onClick={() =>
              dispatch(
                createConversation({
                  scopedDocumentIds:
                    scopedDocumentIds.length > 0
                      ? scopedDocumentIds
                      : undefined,
                }),
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white shrink-0 transition"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            New Chat
          </button>

          <div className="flex items-center gap-1.5">
            {conversations.slice(0, 6).map((c) => (
              <div
                key={c.id}
                className={`group inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs shrink-0 transition ${
                  c.id === activeConversationId
                    ? 'bg-slate-800 border-slate-600 text-white'
                    : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => dispatch(selectConversation(c.id))}
                  className="max-w-[120px] sm:max-w-[140px] truncate"
                >
                  {c.title}
                </button>
                <button
                  type="button"
                  onClick={() => dispatch(deleteConversation(c.id))}
                  className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 text-slate-500 hover:text-rose-400 transition"
                  title="Delete chat"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <span className="self-start sm:self-auto text-[11px] text-slate-400 shrink-0 px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800">
          {scopedDocumentIds.length > 0
            ? `Scoped to ${scopedDocumentIds.length} doc(s)`
            : `Searching all ${documents.length} active doc(s)`}
        </span>
      </div>

      {llmHealth && !llmHealth.configured && (
        <div className="mx-3 sm:mx-5 mt-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            LLM provider (<strong>{llmHealth.provider}</strong>) is not
            configured: {llmHealth.missingReason}. Add your key to{' '}
            <code>.env</code> and restart the backend to enable uploads &amp; Q&amp;A.
          </span>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 sm:py-6 space-y-4 sm:space-y-5">
        {messages.length === 0 ? (
          <div className="max-w-2xl mx-auto pt-4 sm:pt-10 text-center space-y-6">
            <div>
              <h2 className="text-lg sm:text-xl font-semibold text-white">
                Ask questions grounded in your documents
              </h2>
              <p className="mt-2 text-xs sm:text-sm text-slate-400 leading-relaxed">
                Every claim is cited to its exact document, active version, and page. If the answer isn&apos;t there, ViralLens will tell you instead of guessing.
              </p>
            </div>

            {suggestedPrompts.length > 0 ? (
              <div className="text-left space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  Suggested from your uploaded documents
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {suggestedPrompts.map((item, i) => (
                    <button
                      key={`${item.docTitle}-${i}`}
                      type="button"
                      onClick={() => void handleSend(item.question)}
                      className="text-left p-3 rounded-xl bg-slate-900/70 hover:bg-slate-900 border border-slate-800 hover:border-indigo-500/40 transition"
                    >
                      <p className="text-[11px] text-indigo-400 font-medium truncate">
                        {item.docTitle}
                      </p>
                      <p className="mt-1 text-xs text-slate-200">
                        {item.question}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-5 rounded-xl bg-slate-900/40 border border-slate-800 text-xs text-slate-400 space-y-3">
                <p>
                  Upload a PDF, DOCX, CSV, or Markdown file in your Private Vault to begin.
                </p>
                {onOpenVault && (
                  <button
                    type="button"
                    onClick={onOpenVault}
                    className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Upload Document
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`max-w-3xl mx-auto flex ${
                msg.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              {msg.role === 'user' ? (
                <div className="px-3.5 sm:px-4 py-2.5 rounded-2xl bg-indigo-600 text-white text-sm max-w-[85%] sm:max-w-xl shadow break-words">
                  {msg.content}
                </div>
              ) : (
                <div
                  className={`w-full rounded-2xl border p-3.5 sm:p-4 space-y-3 min-w-0 ${
                    msg.abstained
                      ? 'bg-amber-950/20 border-amber-500/30'
                      : 'bg-slate-900/80 border-slate-800'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    {msg.abstained ? (
                      <span className="inline-flex items-center gap-1.5 text-amber-300 font-medium">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        Insufficient Evidence — Abstained
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        Grounded Answer ({msg.citations.length} source
                        {msg.citations.length === 1 ? '' : 's'})
                      </span>
                    )}
                    {msg.confidenceScore !== null && (
                      <span className="text-slate-500">
                        Retrieval signal {(msg.confidenceScore * 100).toFixed(0)}%
                      </span>
                    )}
                  </div>

                  {renderMessageContent(msg.content, msg.citations)}

                  {msg.citations.length > 0 && (
                    <div className="pt-2 border-t border-slate-800/80 flex flex-wrap gap-1.5">
                      {msg.citations.map((cit) => {
                        const selected =
                          activeCitation?.chunkId === cit.chunkId &&
                          activeCitation?.index === cit.index;
                        return (
                          <button
                            key={`${cit.chunkId}-${cit.index}`}
                            type="button"
                            onClick={() => dispatch(setActiveCitation(cit))}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] border transition max-w-full ${
                              selected
                                ? 'bg-indigo-600/30 border-indigo-400 text-white'
                                : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-indigo-500/50'
                            }`}
                          >
                            <span className="font-semibold text-indigo-300 shrink-0">
                              [{cit.index}]
                            </span>
                            <span className="truncate max-w-[120px] sm:max-w-[160px]">
                              {cit.documentTitle}
                            </span>
                            <span className="text-slate-500 shrink-0">
                              v{cit.versionNumber} • p.{cit.pageNumber}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}

        {sending && (
          <div className="max-w-3xl mx-auto flex items-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
            Searching active document versions &amp; verifying citations...
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="p-3 sm:p-4 border-t border-slate-800 bg-slate-900/40">
        {error && (
          <div className="max-w-3xl mx-auto mb-2.5 p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex justify-between gap-2">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => dispatch(clearChatError())}
              className="text-rose-400 hover:text-white shrink-0"
            >
              ×
            </button>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          className="max-w-3xl mx-auto flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question about your documents..."
            className="flex-1 min-w-0 px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium inline-flex items-center gap-1.5 sm:gap-2 shrink-0 transition"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Ask</span>
          </button>
        </form>
      </div>
    </main>
  );
};

import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Layers, Sparkles, Table, X } from 'lucide-react';
import { askQuestion } from '../store/chatSlice';
import { closeDocumentInspector } from '../store/documentsSlice';
import { useAppDispatch, useAppSelector } from '../store/store';

export const DocumentInspectorModal: React.FC = () => {
  const dispatch = useAppDispatch();
  const { inspectedDetail, inspectedChunks, loadingDetail } = useAppSelector(
    (s) => s.documents,
  );
  const { activeConversationId } = useAppSelector((s) => s.chat);
  const [tab, setTab] = useState<'overview' | 'versions' | 'chunks'>('overview');

  if (!inspectedDetail && !loadingDetail) return null;

  const activeVersion =
    inspectedDetail?.versions.find((v) => v.isActive) ||
    inspectedDetail?.versions[0];

  const handleAskSuggested = (question: string) => {
    if (!inspectedDetail) return;
    dispatch(closeDocumentInspector());
    void dispatch(
      askQuestion({
        conversationId: activeConversationId,
        question,
        documentIds: [inspectedDetail.id],
      }),
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-3xl max-h-[92dvh] sm:max-h-[85vh] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-semibold text-white truncate">
              {inspectedDetail?.title || 'Loading document...'}
            </h3>
            {activeVersion && (
              <p className="text-xs text-slate-400 mt-0.5">
                Active: v{activeVersion.versionNumber} • {activeVersion.pageCount}{' '}
                pages • {activeVersion.chunkCount} chunks
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dispatch(closeDocumentInspector())}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 sm:px-6 pt-3 border-b border-slate-800 flex gap-4 text-xs font-medium overflow-x-auto whitespace-nowrap">
          <button
            type="button"
            onClick={() => setTab('overview')}
            className={`pb-2.5 border-b-2 transition ${
              tab === 'overview'
                ? 'border-indigo-500 text-indigo-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Summary & Starter Questions
          </button>
          <button
            type="button"
            onClick={() => setTab('versions')}
            className={`pb-2.5 border-b-2 transition ${
              tab === 'versions'
                ? 'border-indigo-500 text-indigo-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Version History ({inspectedDetail?.versions.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setTab('chunks')}
            className={`pb-2.5 border-b-2 transition ${
              tab === 'chunks'
                ? 'border-indigo-500 text-indigo-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Extracted Chunks & Tables ({inspectedChunks.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {loadingDetail ? (
            <p className="text-sm text-slate-400">Loading document details...</p>
          ) : tab === 'overview' && activeVersion ? (
            <>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  What&apos;s Inside
                </h4>
                <p className="text-sm text-slate-200 leading-relaxed bg-slate-950/60 border border-slate-800 rounded-xl p-4">
                  {activeVersion.summary || 'No summary available.'}
                </p>
              </div>

              {activeVersion.keyTopics.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Key Topics
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {activeVersion.keyTopics.map((topic) => (
                      <span
                        key={topic}
                        className="px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-xs text-indigo-300"
                      >
                        {topic}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {activeVersion.suggestedQuestions.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    Suggested Questions (click to ask)
                  </h4>
                  <div className="space-y-2">
                    {activeVersion.suggestedQuestions.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => handleAskSuggested(q)}
                        className="w-full text-left px-3.5 py-2.5 rounded-xl bg-slate-950/70 hover:bg-indigo-950/40 border border-slate-800 hover:border-indigo-500/40 text-xs text-slate-200 transition"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : tab === 'versions' && inspectedDetail ? (
            <div className="space-y-3">
              {inspectedDetail.versions.map((v) => (
                <div
                  key={v.id}
                  className={`p-4 rounded-xl border ${
                    v.isActive
                      ? 'bg-emerald-950/20 border-emerald-500/40'
                      : 'bg-slate-950/50 border-slate-800 opacity-75'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Layers className="w-4 h-4 text-slate-400" />
                      <span className="text-sm font-semibold text-white">
                        Version {v.versionNumber}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                          v.isActive
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {v.isActive ? 'Active in Search' : 'Superseded (Excluded)'}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400">
                      {new Date(v.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-400">
                    File: {v.fileName} • {v.pageCount} pages • {v.chunkCount} chunks
                    • SHA256: <code className="text-slate-300">{v.sha256.slice(0, 12)}...</code>
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {inspectedChunks.map((chunk) => (
                <div
                  key={chunk.id}
                  className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2"
                >
                  <div className="flex items-center gap-2 text-[11px] text-slate-400">
                    <span className="font-semibold text-slate-200">
                      Chunk #{chunk.chunkIndex + 1}
                    </span>
                    <span>•</span>
                    <span>Page {chunk.pageNumber}</span>
                    {chunk.contentType === 'table' && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                        <Table className="w-3 h-3" />
                        Table
                      </span>
                    )}
                    {chunk.sectionTitle && (
                      <span className="text-indigo-300 truncate">
                        • {chunk.sectionTitle}
                      </span>
                    )}
                  </div>
                  <div className="markdown-body text-xs text-slate-200 overflow-x-auto">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {chunk.content}
                    </ReactMarkdown>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};


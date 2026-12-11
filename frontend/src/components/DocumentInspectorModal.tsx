import React, { useState } from 'react';
import { Layers, Sparkles, Table, X } from 'lucide-react';
import { askQuestion } from '../store/chatSlice';
import { closeDocumentInspector } from '../store/documentsSlice';
import { useAppDispatch, useAppSelector } from '../store/store';
import { MarkdownContent } from './MarkdownContent';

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
    <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-3xl max-h-[92dvh] sm:max-h-[85vh] bg-white border border-slate-200 dark:bg-slate-900 dark:border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
              {inspectedDetail?.title || 'Loading document...'}
            </h3>
            {activeVersion && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Active: v{activeVersion.versionNumber} • {activeVersion.pageCount}{' '}
                pages • {activeVersion.chunkCount} chunks
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dispatch(closeDocumentInspector())}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 sm:px-6 pt-3 border-b border-slate-200 dark:border-slate-800 flex gap-4 text-xs font-medium overflow-x-auto whitespace-nowrap">
          <button
            type="button"
            onClick={() => setTab('overview')}
            className={`pb-2.5 border-b-2 transition ${
              tab === 'overview'
                ? 'border-indigo-600 text-indigo-600 dark:border-indigo-500 dark:text-indigo-300'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Summary &amp; Starter Questions
          </button>
          <button
            type="button"
            onClick={() => setTab('versions')}
            className={`pb-2.5 border-b-2 transition ${
              tab === 'versions'
                ? 'border-indigo-600 text-indigo-600 dark:border-indigo-500 dark:text-indigo-300'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Version History ({inspectedDetail?.versions.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setTab('chunks')}
            className={`pb-2.5 border-b-2 transition ${
              tab === 'chunks'
                ? 'border-indigo-600 text-indigo-600 dark:border-indigo-500 dark:text-indigo-300'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Extracted Chunks &amp; Tables ({inspectedChunks.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {loadingDetail ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Loading document details...
            </p>
          ) : tab === 'overview' && activeVersion ? (
            <>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  What&apos;s Inside
                </h4>
                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed bg-slate-50 border border-slate-200 dark:bg-slate-950/60 dark:border-slate-800 rounded-xl p-4">
                  {activeVersion.summary || 'No summary available.'}
                </p>
              </div>

              {activeVersion.keyTopics.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                    Key Topics
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {activeVersion.keyTopics.map((topic) => (
                      <span
                        key={topic}
                        className="px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 dark:bg-indigo-500/10 dark:border-indigo-500/30 dark:text-indigo-300 text-xs"
                      >
                        {topic}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {activeVersion.suggestedQuestions.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                    Suggested Questions (click to ask)
                  </h4>
                  <div className="space-y-2">
                    {activeVersion.suggestedQuestions.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => handleAskSuggested(q)}
                        className="w-full text-left px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-slate-800 dark:bg-slate-950/70 dark:hover:bg-indigo-950/40 dark:border-slate-800 dark:hover:border-indigo-500/40 dark:text-slate-200 text-xs transition"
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
                      ? 'bg-emerald-50/70 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-500/40'
                      : 'bg-slate-50 border-slate-200 dark:bg-slate-950/50 dark:border-slate-800 opacity-75'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Layers className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        Version {v.versionNumber}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                          v.isActive
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                            : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {v.isActive ? 'Active in Search' : 'Superseded (Excluded)'}
                      </span>
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {new Date(v.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                    File: {v.fileName} • {v.pageCount} pages • {v.chunkCount} chunks
                    • SHA256:{' '}
                    <code className="text-slate-800 dark:text-slate-300">
                      {v.sha256.slice(0, 12)}...
                    </code>
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {inspectedChunks.map((chunk) => (
                <div
                  key={chunk.id}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 dark:bg-slate-950/70 dark:border-slate-800 space-y-2"
                >
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Chunk #{chunk.chunkIndex + 1}
                    </span>
                    <span>•</span>
                    <span>Page {chunk.pageNumber}</span>
                    {chunk.contentType === 'table' && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                        <Table className="w-3 h-3" />
                        Table
                      </span>
                    )}
                    {chunk.sectionTitle && (
                      <span className="text-indigo-600 dark:text-indigo-300 truncate">
                        • {chunk.sectionTitle}
                      </span>
                    )}
                  </div>
                  <MarkdownContent
                    content={chunk.content}
                    className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

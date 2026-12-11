import React from 'react';
import { BookOpen, FileText, Table, Trash2, X } from 'lucide-react';
import { setActiveCitation } from '../store/chatSlice';
import { useAppDispatch, useAppSelector } from '../store/store';
import { MarkdownContent } from './MarkdownContent';

export const CitationDrawer: React.FC = () => {
  const dispatch = useAppDispatch();
  const citation = useAppSelector((s) => s.chat.activeCitation);

  if (!citation) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-30 bg-slate-900/40 dark:bg-slate-950/70 backdrop-blur-xs lg:hidden"
        onClick={() => dispatch(setActiveCitation(null))}
      />

      <aside className="fixed inset-y-0 right-0 z-40 w-[92vw] sm:w-96 lg:static lg:w-80 xl:w-96 shrink-0 border-l border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/80 flex flex-col h-full shadow-2xl lg:shadow-none">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Source Evidence [{citation.index}]
            </h3>
          </div>
          <button
            type="button"
            onClick={() => dispatch(setActiveCitation(null))}
            className="p-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800"
            aria-label="Close source evidence"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 dark:bg-slate-950 dark:border-slate-800 space-y-2">
            <div className="flex items-start gap-2">
              <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white break-words">
                  {citation.documentTitle}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                    v{citation.versionNumber}
                  </span>
                  <span>Page {citation.pageNumber}</span>
                  {citation.contentType === 'table' && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                      <Table className="w-3 h-3" />
                      Table
                    </span>
                  )}
                  <span>•</span>
                  <span>Match {(citation.score * 100).toFixed(0)}%</span>
                </div>
              </div>
            </div>

            {citation.sectionTitle && (
              <p className="text-xs text-indigo-600 dark:text-indigo-300 border-t border-slate-200 dark:border-slate-800 pt-2 break-words">
                Section: {citation.sectionTitle}
              </p>
            )}
          </div>

          {citation.deleted ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-950/30 dark:border-rose-500/30 dark:text-rose-300 text-xs flex items-center gap-2">
              <Trash2 className="w-4 h-4 shrink-0" />
              This source document was permanently deleted by you.
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 dark:bg-slate-950/90 dark:border-slate-800">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Exact Retrieved Passage
              </p>
              <MarkdownContent
                content={citation.snippet}
                className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed"
              />
            </div>
          )}
        </div>
      </aside>
    </>
  );
};

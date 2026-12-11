import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Citation } from '../types';

interface MarkdownContentProps {
  content: string;
  citations?: Citation[];
  onCitationClick?: (citation: Citation) => void;
  className?: string;
}

export const MarkdownContent: React.FC<MarkdownContentProps> = ({
  content,
  citations = [],
  onCitationClick,
  className = 'text-sm text-slate-800 dark:text-slate-200 leading-relaxed',
}) => {
  const hasCitations = citations.length > 0 && Boolean(onCitationClick);
  const rendered = hasCitations
    ? content.replace(/\[(\d+)\]/g, (_, n) => `[\\[${n}\\]](#cite-${n})`)
    : content;

  return (
    <div className={`markdown-body min-w-0 max-w-full ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          table: ({ children }) => (
            <div className="markdown-table-wrap">
              <table>{children}</table>
            </div>
          ),
          a: ({ href, children }) => {
            if (hasCitations && href && href.startsWith('#cite-')) {
              const idx = Number(href.replace('#cite-', ''));
              const cit = citations.find((c) => c.index === idx);
              return (
                <button
                  type="button"
                  onClick={() => cit && onCitationClick?.(cit)}
                  className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/20 dark:hover:bg-indigo-500/40 dark:text-indigo-300 dark:border-indigo-400/30 text-xs font-semibold align-baseline transition"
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
                className="text-indigo-600 dark:text-indigo-400 underline break-all"
              >
                {children}
              </a>
            );
          },
        }}
      >
        {rendered}
      </ReactMarkdown>
    </div>
  );
};

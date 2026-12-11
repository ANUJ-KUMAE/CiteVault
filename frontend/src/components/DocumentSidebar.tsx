import React, { useRef, useState } from 'react';
import {
  CheckSquare,
  Eye,
  FileText,
  FolderOpen,
  History,
  Loader2,
  MessageSquare,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  clearDocumentAlerts,
  clearDocumentScope,
  fetchDocumentDetail,
  hardDeleteDocument,
  toggleDocumentScope,
  uploadDocument,
} from '../store/documentsSlice';
import { useAppDispatch, useAppSelector } from '../store/store';
import { ChatHistoryList } from './ChatHistoryList';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface DocumentSidebarProps {
  activeTab: 'vault' | 'history';
  onTabChange: (tab: 'vault' | 'history') => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const DocumentSidebar: React.FC<DocumentSidebarProps> = ({
  activeTab,
  onTabChange,
  mobileOpen = false,
  onCloseMobile,
}) => {
  const dispatch = useAppDispatch();
  const { items, loading, uploading, error, notice, scopedDocumentIds } =
    useAppSelector((s) => s.documents);
  const chatCount = useAppSelector((s) => s.chat.conversations.length);

  const mainUploadRef = useRef<HTMLInputElement>(null);
  const versionUploadRef = useRef<HTMLInputElement>(null);
  const [versionTargetId, setVersionTargetId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    for (const file of Array.from(files)) {
      await dispatch(uploadDocument({ file }));
    }
  };

  const handleVersionFile = async (files: FileList | null) => {
    if (!files || files.length === 0 || !versionTargetId) return;
    await dispatch(
      uploadDocument({ file: files[0], targetDocumentId: versionTargetId }),
    );
    setVersionTargetId(null);
    if (versionUploadRef.current) versionUploadRef.current.value = '';
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 dark:bg-slate-950/70 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`${
          mobileOpen ? 'fixed inset-y-0 left-0 z-40 flex' : 'hidden'
        } lg:static lg:flex w-[86vw] max-w-xs lg:w-72 xl:w-80 shrink-0 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70 flex-col h-full shadow-2xl lg:shadow-none`}
      >
        <div className="px-3 pt-3 pb-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <div className="flex-1 grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onTabChange('vault')}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-medium transition ${
                activeTab === 'vault'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Vault ({items.length})</span>
            </button>
            <button
              type="button"
              onClick={() => onTabChange('history')}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-medium transition ${
                activeTab === 'history'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>History ({chatCount})</span>
            </button>
          </div>

          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800"
              aria-label="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {activeTab === 'history' ? (
          <ChatHistoryList onSelectDone={onCloseMobile} />
        ) : (
          <>
            <div className="p-3.5 border-b border-slate-200 dark:border-slate-800">
              {scopedDocumentIds.length > 0 && (
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                    {scopedDocumentIds.length} doc(s) selected
                  </span>
                  <button
                    type="button"
                    onClick={() => dispatch(clearDocumentScope())}
                    className="text-xs text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300"
                  >
                    Clear scope
                  </button>
                </div>
              )}

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  void handleFiles(e.dataTransfer.files);
                }}
                onClick={() => mainUploadRef.current?.click()}
                className={`cursor-pointer rounded-xl border-2 border-dashed p-3.5 text-center transition ${
                  dragActive
                    ? 'border-indigo-500 bg-indigo-50 dark:border-indigo-400 dark:bg-indigo-500/10'
                    : 'border-slate-300 hover:border-indigo-400 bg-slate-50 dark:border-slate-700 dark:hover:border-slate-500 dark:bg-slate-950/50'
                }`}
              >
                <input
                  ref={mainUploadRef}
                  type="file"
                  multiple
                  accept=".pdf,.docx,.csv,.tsv,.md,.markdown,.txt,.json"
                  className="hidden"
                  onChange={(e) => {
                    void handleFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                <input
                  ref={versionUploadRef}
                  type="file"
                  accept=".pdf,.docx,.csv,.tsv,.md,.markdown,.txt,.json"
                  className="hidden"
                  onChange={(e) => void handleVersionFile(e.target.files)}
                />
                {uploading ? (
                  <div className="flex items-center justify-center gap-2 text-indigo-600 dark:text-indigo-300 text-xs font-medium py-1">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Parsing tables &amp; indexing...
                  </div>
                ) : (
                  <div className="space-y-1">
                    <Upload className="w-5 h-5 mx-auto text-indigo-600 dark:text-indigo-400" />
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                      Drop files or tap to upload
                    </p>
                    <p className="text-[11px] text-slate-500">
                      PDF, DOCX, CSV, MD, TXT • Same name = new version
                    </p>
                  </div>
                )}
              </div>

              {notice && (
                <div className="mt-2.5 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 dark:bg-emerald-500/10 dark:border-emerald-500/30 dark:text-emerald-300 text-[11px] flex justify-between gap-2">
                  <span>{notice}</span>
                  <button
                    type="button"
                    onClick={() => dispatch(clearDocumentAlerts())}
                    className="text-emerald-600 hover:text-emerald-900 dark:text-emerald-400 dark:hover:text-white shrink-0"
                  >
                    ×
                  </button>
                </div>
              )}

              {error && (
                <div className="mt-2.5 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-500/10 dark:border-rose-500/30 dark:text-rose-300 text-[11px] flex justify-between gap-2">
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={() => dispatch(clearDocumentAlerts())}
                    className="text-rose-600 hover:text-rose-900 dark:text-rose-400 dark:hover:text-white shrink-0"
                  >
                    ×
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {loading && items.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-500">
                  Loading your documents...
                </div>
              ) : items.length === 0 ? (
                <div className="text-center py-10 px-4 text-xs text-slate-500 leading-relaxed">
                  No documents yet. Upload contracts, policies, or table-heavy PDFs to start asking grounded questions.
                </div>
              ) : (
                items.map((doc) => {
                  const isScoped = scopedDocumentIds.includes(doc.id);
                  const confirmingDelete = confirmDeleteId === doc.id;

                  return (
                    <div
                      key={doc.id}
                      className={`rounded-xl border p-3 transition ${
                        isScoped
                          ? 'bg-indigo-50/70 border-indigo-300 dark:bg-indigo-950/30 dark:border-indigo-500/50'
                          : 'bg-slate-50/70 border-slate-200 hover:border-slate-300 dark:bg-slate-950/60 dark:border-slate-800 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <button
                          type="button"
                          title="Filter chat to selected documents"
                          onClick={() => dispatch(toggleDocumentScope(doc.id))}
                          className="mt-0.5 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 shrink-0"
                        >
                          {isScoped ? (
                            <CheckSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <p
                              className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate"
                              title={doc.title}
                            >
                              {doc.title}
                            </p>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 font-medium">
                              v{doc.versionNumber} active
                            </span>
                            <span>{doc.pageCount}p</span>
                            <span>•</span>
                            <span>{doc.chunkCount} chunks</span>
                            <span>•</span>
                            <span>{formatBytes(doc.fileSize)}</span>
                          </div>

                          {doc.summary && (
                            <p className="mt-2 text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                              {doc.summary}
                            </p>
                          )}

                          {confirmingDelete ? (
                            <div className="mt-2.5 p-2 rounded-lg bg-rose-50 border border-rose-200 dark:bg-rose-950/50 dark:border-rose-500/40 text-[11px] space-y-2">
                              <p className="text-rose-700 dark:text-rose-200">
                                Permanently delete file, all versions, vectors &amp; citations?
                              </p>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    void dispatch(hardDeleteDocument(doc.id));
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-medium"
                                >
                                  Yes, Delete Forever
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1 rounded bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 dark:bg-slate-800 dark:border-slate-700 dark:hover:bg-slate-700 dark:text-slate-300"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  void dispatch(fetchDocumentDetail(doc.id));
                                  onCloseMobile?.();
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:hover:bg-slate-700 dark:text-slate-200 text-[11px] transition"
                              >
                                <Eye className="w-3 h-3" />
                                Inspect
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setVersionTargetId(doc.id);
                                  versionUploadRef.current?.click();
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:hover:bg-slate-700 dark:text-slate-200 text-[11px] transition"
                                title="Upload a newer version (deactivates previous)"
                              >
                                <History className="w-3 h-3" />
                                New v{doc.versionNumber + 1}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(doc.id)}
                                className="ml-auto p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-500 dark:hover:text-rose-400 dark:hover:bg-rose-500/10 transition"
                                title="Permanently delete document"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </aside>
    </>
  );
};

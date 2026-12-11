import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { apiRequest } from '../api/client';
import {
  DocumentChunkPreview,
  DocumentDetail,
  DocumentSummary,
} from '../types';
import { logout } from './authSlice';

interface DocumentsState {
  items: DocumentSummary[];
  loading: boolean;
  uploading: boolean;
  error: string | null;
  notice: string | null;
  scopedDocumentIds: string[];
  inspectedDetail: DocumentDetail | null;
  inspectedChunks: DocumentChunkPreview[];
  loadingDetail: boolean;
}

const initialState: DocumentsState = {
  items: [],
  loading: false,
  uploading: false,
  error: null,
  notice: null,
  scopedDocumentIds: [],
  inspectedDetail: null,
  inspectedChunks: [],
  loadingDetail: false,
};

export const fetchDocuments = createAsyncThunk(
  'documents/fetchAll',
  async (_, { rejectWithValue }) => {
    try {
      return await apiRequest<DocumentSummary[]>('/documents');
    } catch (err) {
      return rejectWithValue((err as Error).message);
    }
  },
);

export const uploadDocument = createAsyncThunk(
  'documents/upload',
  async (
    params: { file: File; targetDocumentId?: string },
    { rejectWithValue },
  ) => {
    try {
      const formData = new FormData();
      formData.append('file', params.file);
      const endpoint = params.targetDocumentId
        ? `/documents/${params.targetDocumentId}/versions`
        : '/documents/upload';
      return await apiRequest<{
        document: DocumentSummary;
        replacedPreviousVersion: boolean;
      }>(endpoint, {
        method: 'POST',
        body: formData,
      });
    } catch (err) {
      return rejectWithValue((err as Error).message);
    }
  },
);

export const fetchDocumentDetail = createAsyncThunk(
  'documents/fetchDetail',
  async (documentId: string, { rejectWithValue }) => {
    try {
      const detail = await apiRequest<DocumentDetail>(`/documents/${documentId}`);
      let chunks: DocumentChunkPreview[] = [];
      if (detail.activeVersionId) {
        chunks = await apiRequest<DocumentChunkPreview[]>(
          `/documents/${documentId}/versions/${detail.activeVersionId}/chunks`,
        );
      }
      return { detail, chunks };
    } catch (err) {
      return rejectWithValue((err as Error).message);
    }
  },
);

export const hardDeleteDocument = createAsyncThunk(
  'documents/hardDelete',
  async (documentId: string, { rejectWithValue }) => {
    try {
      await apiRequest(`/documents/${documentId}`, { method: 'DELETE' });
      return documentId;
    } catch (err) {
      return rejectWithValue((err as Error).message);
    }
  },
);

const documentsSlice = createSlice({
  name: 'documents',
  initialState,
  reducers: {
    toggleDocumentScope(state, action: PayloadAction<string>) {
      const id = action.payload;
      if (state.scopedDocumentIds.includes(id)) {
        state.scopedDocumentIds = state.scopedDocumentIds.filter((d) => d !== id);
      } else {
        state.scopedDocumentIds.push(id);
      }
    },
    clearDocumentScope(state) {
      state.scopedDocumentIds = [];
    },
    closeDocumentInspector(state) {
      state.inspectedDetail = null;
      state.inspectedChunks = [];
    },
    clearDocumentAlerts(state) {
      state.error = null;
      state.notice = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(logout, () => initialState)
      .addCase(fetchDocuments.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchDocuments.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchDocuments.rejected, (state, action) => {
        state.loading = false;
        state.error = String(action.payload || 'Failed to load documents');
      })
      .addCase(uploadDocument.pending, (state) => {
        state.uploading = true;
        state.error = null;
        state.notice = null;
      })
      .addCase(uploadDocument.fulfilled, (state, action) => {
        state.uploading = false;
        const { document, replacedPreviousVersion } = action.payload;
        const idx = state.items.findIndex((d) => d.id === document.id);
        if (idx >= 0) {
          state.items[idx] = document;
        } else {
          state.items.unshift(document);
        }
        state.notice = replacedPreviousVersion
          ? `Uploaded v${document.versionNumber} of "${document.title}". Previous version deactivated.`
          : `Uploaded "${document.title}" (${document.chunkCount} indexed chunks).`;
      })
      .addCase(uploadDocument.rejected, (state, action) => {
        state.uploading = false;
        state.error = String(action.payload || 'Upload failed');
      })
      .addCase(fetchDocumentDetail.pending, (state) => {
        state.loadingDetail = true;
      })
      .addCase(fetchDocumentDetail.fulfilled, (state, action) => {
        state.loadingDetail = false;
        state.inspectedDetail = action.payload.detail;
        state.inspectedChunks = action.payload.chunks;
      })
      .addCase(fetchDocumentDetail.rejected, (state, action) => {
        state.loadingDetail = false;
        state.error = String(action.payload || 'Failed to inspect document');
      })
      .addCase(hardDeleteDocument.fulfilled, (state, action) => {
        const deletedId = action.payload;
        state.items = state.items.filter((d) => d.id !== deletedId);
        state.scopedDocumentIds = state.scopedDocumentIds.filter(
          (id) => id !== deletedId,
        );
        if (state.inspectedDetail?.id === deletedId) {
          state.inspectedDetail = null;
          state.inspectedChunks = [];
        }
        state.notice = 'Document permanently deleted across storage and index.';
      })
      .addCase(hardDeleteDocument.rejected, (state, action) => {
        state.error = String(action.payload || 'Failed to delete document');
      });
  },
});

export const {
  toggleDocumentScope,
  clearDocumentScope,
  closeDocumentInspector,
  clearDocumentAlerts,
} = documentsSlice.actions;

export default documentsSlice.reducer;


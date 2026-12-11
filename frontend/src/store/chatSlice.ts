import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { apiRequest } from '../api/client';
import { Citation, Conversation, Message } from '../types';
import { logout } from './authSlice';
import { hardDeleteDocument } from './documentsSlice';

interface ChatState {
  conversations: Conversation[];
  activeConversationId: string | null;
  messages: Message[];
  loadingMessages: boolean;
  sending: boolean;
  error: string | null;
  activeCitation: Citation | null;
}

const initialState: ChatState = {
  conversations: [],
  activeConversationId: null,
  messages: [],
  loadingMessages: false,
  sending: false,
  error: null,
  activeCitation: null,
};

export const fetchConversations = createAsyncThunk(
  'chat/fetchConversations',
  async (_, { rejectWithValue }) => {
    try {
      return await apiRequest<Conversation[]>('/chat/conversations');
    } catch (err) {
      return rejectWithValue((err as Error).message);
    }
  },
);

export const createConversation = createAsyncThunk(
  'chat/createConversation',
  async (
    params: { title?: string; scopedDocumentIds?: string[] } | undefined,
    { rejectWithValue },
  ) => {
    try {
      return await apiRequest<Conversation>('/chat/conversations', {
        method: 'POST',
        body: JSON.stringify(params || {}),
      });
    } catch (err) {
      return rejectWithValue((err as Error).message);
    }
  },
);

export const selectConversation = createAsyncThunk(
  'chat/selectConversation',
  async (conversationId: string, { rejectWithValue }) => {
    try {
      const messages = await apiRequest<Message[]>(
        `/chat/conversations/${conversationId}/messages`,
      );
      return { conversationId, messages };
    } catch (err) {
      return rejectWithValue((err as Error).message);
    }
  },
);

export const deleteConversation = createAsyncThunk(
  'chat/deleteConversation',
  async (conversationId: string, { rejectWithValue }) => {
    try {
      await apiRequest(`/chat/conversations/${conversationId}`, {
        method: 'DELETE',
      });
      return conversationId;
    } catch (err) {
      return rejectWithValue((err as Error).message);
    }
  },
);

export const askQuestion = createAsyncThunk(
  'chat/askQuestion',
  async (
    params: {
      conversationId?: string | null;
      question: string;
      documentIds?: string[];
    },
    { dispatch, rejectWithValue },
  ) => {
    try {
      let targetConversationId = params.conversationId;
      if (!targetConversationId) {
        const created = await dispatch(
          createConversation({ scopedDocumentIds: params.documentIds }),
        ).unwrap();
        targetConversationId = created.id;
      }

      const res = await apiRequest<{
        userMessage: Message;
        assistantMessage: Message;
        conversationTitle: string;
      }>(`/chat/conversations/${targetConversationId}/ask`, {
        method: 'POST',
        body: JSON.stringify({
          question: params.question,
          documentIds: params.documentIds,
        }),
      });

      return {
        conversationId: targetConversationId,
        ...res,
      };
    } catch (err) {
      return rejectWithValue((err as Error).message);
    }
  },
);

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    setActiveCitation(state, action: PayloadAction<Citation | null>) {
      state.activeCitation = action.payload;
    },
    clearChatError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(logout, () => initialState)
      .addCase(fetchConversations.fulfilled, (state, action) => {
        state.conversations = action.payload;
      })
      .addCase(createConversation.fulfilled, (state, action) => {
        state.conversations.unshift(action.payload);
        state.activeConversationId = action.payload.id;
        state.messages = state.sending
          ? state.messages.filter((m) => m.id.startsWith('temp-'))
          : [];
        state.activeCitation = null;
      })
      .addCase(selectConversation.pending, (state) => {
        state.loadingMessages = true;
        state.error = null;
      })
      .addCase(selectConversation.fulfilled, (state, action) => {
        state.loadingMessages = false;
        state.activeConversationId = action.payload.conversationId;
        state.messages = action.payload.messages;
        state.activeCitation = null;
      })
      .addCase(selectConversation.rejected, (state, action) => {
        state.loadingMessages = false;
        state.error = String(action.payload || 'Failed to load messages');
      })
      .addCase(deleteConversation.fulfilled, (state, action) => {
        state.conversations = state.conversations.filter(
          (c) => c.id !== action.payload,
        );
        if (state.activeConversationId === action.payload) {
          state.activeConversationId = null;
          state.messages = [];
          state.activeCitation = null;
        }
      })
      .addCase(askQuestion.pending, (state, action) => {
        state.sending = true;
        state.error = null;
        state.messages.push({
          id: `temp-${action.meta.requestId}`,
          conversationId: action.meta.arg.conversationId || 'pending',
          role: 'user',
          content: action.meta.arg.question.trim(),
          abstained: false,
          confidenceScore: null,
          citations: [],
          chart: null,
          createdAt: new Date().toISOString(),
        });
      })
      .addCase(askQuestion.fulfilled, (state, action) => {
        state.sending = false;
        state.activeConversationId = action.payload.conversationId;
        const tempId = `temp-${action.meta.requestId}`;
        const tempIdx = state.messages.findIndex((m) => m.id === tempId);
        if (tempIdx >= 0) {
          state.messages[tempIdx] = action.payload.userMessage;
        } else {
          state.messages.push(action.payload.userMessage);
        }
        state.messages.push(action.payload.assistantMessage);
        const convo = state.conversations.find(
          (c) => c.id === action.payload.conversationId,
        );
        if (convo) {
          convo.title = action.payload.conversationTitle;
          convo.updatedAt = new Date().toISOString();
        }
        if (action.payload.assistantMessage.citations.length > 0) {
          state.activeCitation = action.payload.assistantMessage.citations[0];
        }
      })
      .addCase(askQuestion.rejected, (state, action) => {
        state.sending = false;
        const tempId = `temp-${action.meta.requestId}`;
        state.messages = state.messages.filter((m) => m.id !== tempId);
        state.error = String(action.payload || 'Failed to get answer');
      })
      .addCase(hardDeleteDocument.fulfilled, (state, action) => {
        const deletedId = action.payload;
        state.messages = state.messages.map((m) => ({
          ...m,
          citations: m.citations.map((c) =>
            c.documentId === deletedId
              ? { ...c, deleted: true, snippet: '[Deleted by user]' }
              : c,
          ),
        }));
        if (state.activeCitation?.documentId === deletedId) {
          state.activeCitation = null;
        }
      });
  },
});

export const { setActiveCitation, clearChatError } = chatSlice.actions;
export default chatSlice.reducer;


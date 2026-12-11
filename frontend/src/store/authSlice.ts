import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { apiRequest, TOKEN_STORAGE_KEY } from '../api/client';
import { HealthResponse, User } from '../types';

interface AuthState {
  user: User | null;
  token: string | null;
  loading: boolean;
  initializing: boolean;
  error: string | null;
  health: HealthResponse | null;
}

const initialState: AuthState = {
  user: null,
  token: localStorage.getItem(TOKEN_STORAGE_KEY),
  loading: false,
  initializing: Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)),
  error: null,
  health: null,
};

export const fetchHealth = createAsyncThunk('auth/fetchHealth', async () => {
  return apiRequest<HealthResponse>('/health');
});

export const fetchMe = createAsyncThunk(
  'auth/fetchMe',
  async (_, { rejectWithValue }) => {
    try {
      const res = await apiRequest<{ user: User }>('/auth/me');
      return res.user;
    } catch (err) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      return rejectWithValue((err as Error).message);
    }
  },
);

export const signup = createAsyncThunk(
  'auth/signup',
  async (
    payload: { email: string; name: string; password: string },
    { rejectWithValue },
  ) => {
    try {
      const res = await apiRequest<{ accessToken: string; user: User }>(
        '/auth/signup',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      );
      localStorage.setItem(TOKEN_STORAGE_KEY, res.accessToken);
      return res;
    } catch (err) {
      return rejectWithValue((err as Error).message);
    }
  },
);

export const login = createAsyncThunk(
  'auth/login',
  async (
    payload: { email: string; password: string },
    { rejectWithValue },
  ) => {
    try {
      const res = await apiRequest<{ accessToken: string; user: User }>(
        '/auth/login',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      );
      localStorage.setItem(TOKEN_STORAGE_KEY, res.accessToken);
      return res;
    } catch (err) {
      return rejectWithValue((err as Error).message);
    }
  },
);

export const updateProfile = createAsyncThunk(
  'auth/updateProfile',
  async (payload: { name: string }, { rejectWithValue }) => {
    try {
      const res = await apiRequest<{ user: User }>('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      return res.user;
    } catch (err) {
      return rejectWithValue((err as Error).message);
    }
  },
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logout(state) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      state.user = null;
      state.token = null;
      state.error = null;
    },
    clearAuthError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchHealth.fulfilled, (state, action) => {
        state.health = action.payload;
      })
      .addCase(fetchMe.pending, (state) => {
        state.initializing = true;
      })
      .addCase(fetchMe.fulfilled, (state, action) => {
        state.initializing = false;
        state.user = action.payload;
      })
      .addCase(fetchMe.rejected, (state) => {
        state.initializing = false;
        state.user = null;
        state.token = null;
      })
      .addCase(signup.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(signup.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.accessToken;
      })
      .addCase(signup.rejected, (state, action) => {
        state.loading = false;
        state.error = String(action.payload || 'Signup failed');
      })
      .addCase(login.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.accessToken;
      })
      .addCase(login.rejected, (state, action) => {
        state.loading = false;
        state.error = String(action.payload || 'Login failed');
      })
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.user = action.payload;
      });
  },
});

export const { logout, clearAuthError } = authSlice.actions;
export default authSlice.reducer;


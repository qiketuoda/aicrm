// src/store/slices/usersSlice.ts
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { UsersState, User } from '@/types';
import apiClient from '@/services/api';

// 获取用户列表的API调用
export const fetchUsers = createAsyncThunk('users/fetchUsers', async (_, { rejectWithValue }) => {
  try {
    const response = await apiClient.get<User[]>('/crm/users');
    return response.data;
  } catch (error: any) {
    return rejectWithValue(error.response?.data?.message || '获取用户列表失败');
  }
});

// 创建用户的API调用
export const createUser = createAsyncThunk('users/createUser', async (userData: any, { rejectWithValue }) => {
  try {
    const response = await apiClient.post<User>('/crm/users', userData);
    return response.data;
  } catch (error: any) {
    return rejectWithValue(error.response?.data?.message || '创建用户失败');
  }
});

// 更新用户的API调用
export const updateUser = createAsyncThunk('users/updateUser', async ({ id, data }: { id: number, data: any }, { rejectWithValue }) => {
  try {
    const response = await apiClient.put<User>(`/crm/users/${id}`, data);
    return response.data;
  } catch (error: any) {
    return rejectWithValue(error.response?.data?.message || '更新用户失败');
  }
});

// 删除用户的API调用
export const deleteUser = createAsyncThunk('users/deleteUser', async (userId: number, { rejectWithValue }) => {
  try {
    await apiClient.delete(`/crm/users/${userId}`);
    return userId;
  } catch (error: any) {
    return rejectWithValue(error.response?.data?.message || '删除用户失败');
  }
});

const initialState: UsersState = {
  id: 0,
  username: '',
  email: '',
  fullName: '',
  isActive: false,
  isSuperuser: false,
  isAdmin: false,
  accessToken: '',
  users: [],
  loading: false,
  error: null,
};

const usersSlice = createSlice({
  name: 'users',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchUsers.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchUsers.fulfilled, (state, action) => {
        state.loading = false;
        state.users = action.payload;
      })
      .addCase(fetchUsers.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string || '获取用户列表失败';
      })
      .addCase(createUser.fulfilled, (state, action) => {
        state.users.push(action.payload);
      })
      .addCase(updateUser.fulfilled, (state, action) => {
        const index = state.users.findIndex(user => user.id === action.payload.id);
        if (index !== -1) {
          state.users[index] = action.payload;
        }
      })
      .addCase(deleteUser.fulfilled, (state, action) => {
        state.users = state.users.filter(user => user.id !== action.payload);
      });
  },
});

export default usersSlice.reducer;
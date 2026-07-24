// src/store/slices/followUpSlice.ts
import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { FollowUp, FollowUpCreate, FollowUpUpdate } from '@/types';
import { followUpService } from '@/services';
import apiClient from '@/services/api';

// 获取跟进记录列表
export const fetchFollowUps = createAsyncThunk(
  'followUps/fetchFollowUps',
  async (_, { rejectWithValue }) => {
    try {
      const data = await followUpService.getFollowUps();
      return data;
    } catch (error: any) {
      return rejectWithValue(error.message || '获取跟进记录列表失败');
    }
  }
);

// 创建跟进记录
export const createFollowUp = createAsyncThunk(
  'followUps/createFollowUp',
  async (followUpData: FollowUpCreate, { rejectWithValue }) => {
    try {
      const response = await followUpService.createFollowUp(followUpData);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || '创建跟进记录失败');
    }
  }
);

// 更新跟进记录
export const updateFollowUp = createAsyncThunk(
  'followUps/updateFollowUp',
  async ({ id, data }: { id: number; data: FollowUpUpdate }, { rejectWithValue }) => {
    try {
      const response = await followUpService.updateFollowUp(id, data);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || '更新跟进记录失败');
    }
  }
);

// 删除跟进记录
export const deleteFollowUp = createAsyncThunk(
  'followUps/deleteFollowUp',
  async (id: number, { rejectWithValue }) => {
    try {
      await followUpService.deleteFollowUp(id);
      return id;
    } catch (error: any) {
      return rejectWithValue(error.message || '删除跟进记录失败');
    }
  }
);

// 定义跟进记录状态类型
interface FollowUpsState {
  followUps: FollowUp[];
  total: number;
  loading: boolean;
  error: string | null;
}

// 初始状态
const initialState: FollowUpsState = {
  followUps: [],
  total: 0,
  loading: false,
  error: null,
};

// 创建跟进记录 slice
const followUpSlice = createSlice({
  name: 'followUps',
  initialState,
  reducers: {
    // 清除错误信息
    clearError: (state) => {
      state.error = null;
    },
    // 乐观更新添加跟进记录
    addFollowUpOptimistic: (state, action: PayloadAction<FollowUp>) => {
      state.followUps.push(action.payload);
    },
    // 乐观更新修改跟进记录
    updateFollowUpOptimistic: (state, action: PayloadAction<FollowUp>) => {
      const index = state.followUps.findIndex(followUp => followUp.id === action.payload.id);
      if (index !== -1) {
        state.followUps[index] = action.payload;
      }
    },
    // 乐观更新删除跟进记录
    deleteFollowUpOptimistic: (state, action: PayloadAction<number>) => {
      state.followUps = state.followUps.filter(followUp => followUp.id !== action.payload);
    },
    // 恢复删除的跟进记录（当删除失败时）
    restoreDeletedFollowUp: (state, action: PayloadAction<FollowUp>) => {
      state.followUps.push(action.payload);
    },
    // 恢复更新的跟进记录（当更新失败时）
    restoreUpdatedFollowUp: (state, action: PayloadAction<FollowUp>) => {
      const index = state.followUps.findIndex(followUp => followUp.id === action.payload.id);
      if (index !== -1) {
        state.followUps[index] = action.payload;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // 获取跟进记录列表
      .addCase(fetchFollowUps.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchFollowUps.fulfilled, (state, action) => {
        state.loading = false;
        state.followUps = action.payload;
        // 从apiClient获取总数
        state.total = (apiClient as any).getLastTotalCount ? (apiClient as any).getLastTotalCount() : 0;
      })
      .addCase(fetchFollowUps.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string || '获取跟进记录列表失败';
      })
      // 创建跟进记录
      .addCase(createFollowUp.fulfilled, (state, action) => {
        const index = state.followUps.findIndex(followUp => followUp.id === action.payload.id);
        if (index !== -1) {
          state.followUps[index] = action.payload; // 更新临时ID为真实ID
        } else {
          state.followUps.push(action.payload);
        }
      })
      .addCase(createFollowUp.rejected, (state, action) => {
        state.error = action.payload as string || '创建跟进记录失败';
      })
      // 更新跟进记录
      .addCase(updateFollowUp.fulfilled, (state, action) => {
        const index = state.followUps.findIndex(followUp => followUp.id === action.payload.id);
        if (index !== -1) {
          state.followUps[index] = action.payload;
        }
      })
      .addCase(updateFollowUp.rejected, (state, action) => {
        state.error = action.payload as string || '更新跟进记录失败';
      })
      // 删除跟进记录
      .addCase(deleteFollowUp.fulfilled, (state, action) => {
        state.followUps = state.followUps.filter(followUp => followUp.id !== action.payload);
      })
      .addCase(deleteFollowUp.rejected, (state, action) => {
        state.error = action.payload as string || '删除跟进记录失败';
      });
  },
});

export const { 
  clearError, 
  addFollowUpOptimistic, 
  updateFollowUpOptimistic, 
  deleteFollowUpOptimistic,
  restoreDeletedFollowUp,
  restoreUpdatedFollowUp
} = followUpSlice.actions;

export default followUpSlice.reducer;
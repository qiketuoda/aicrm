// src/store/slices/opportunitySlice.ts
import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { Opportunity, OpportunityCreate, OpportunityUpdate } from '@/types';
import { opportunityService } from '@/services';
import apiClient from '@/services/api';

// 获取商机列表
export const fetchOpportunities = createAsyncThunk(
  'opportunities/fetchOpportunities',
  async (_, { rejectWithValue }) => {
    try {
      const data = await opportunityService.getOpportunities();
      return data;
    } catch (error: any) {
      return rejectWithValue(error.message || '获取商机列表失败');
    }
  }
);

// 创建商机
export const createOpportunity = createAsyncThunk(
  'opportunities/createOpportunity',
  async (opportunityData: OpportunityCreate, { rejectWithValue }) => {
    try {
      const response = await opportunityService.createOpportunity(opportunityData);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || '创建商机失败');
    }
  }
);

// 更新商机
export const updateOpportunity = createAsyncThunk(
  'opportunities/updateOpportunity',
  async ({ id, data }: { id: number; data: OpportunityUpdate }, { rejectWithValue }) => {
    try {
      const response = await opportunityService.updateOpportunity(id, data);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || '更新商机失败');
    }
  }
);

// 删除商机
export const deleteOpportunity = createAsyncThunk(
  'opportunities/deleteOpportunity',
  async (id: number, { rejectWithValue }) => {
    try {
      await opportunityService.deleteOpportunity(id);
      return id;
    } catch (error: any) {
      return rejectWithValue(error.message || '删除商机失败');
    }
  }
);

// 定义商机状态类型
interface OpportunitiesState {
  opportunities: Opportunity[];
  total: number;
  loading: boolean;
  error: string | null;
}

// 初始状态
const initialState: OpportunitiesState = {
  opportunities: [],
  total: 0,
  loading: false,
  error: null,
};

// 创建商机 slice
const opportunitySlice = createSlice({
  name: 'opportunities',
  initialState,
  reducers: {
    // 清除错误信息
    clearError: (state) => {
      state.error = null;
    },
    // 乐观更新添加商机
    addOpportunityOptimistic: (state, action: PayloadAction<Opportunity>) => {
      state.opportunities.push(action.payload);
    },
    // 乐观更新修改商机
    updateOpportunityOptimistic: (state, action: PayloadAction<Opportunity>) => {
      const index = state.opportunities.findIndex(opportunity => opportunity.id === action.payload.id);
      if (index !== -1) {
        state.opportunities[index] = action.payload;
      }
    },
    // 乐观更新删除商机
    deleteOpportunityOptimistic: (state, action: PayloadAction<number>) => {
      state.opportunities = state.opportunities.filter(opportunity => opportunity.id !== action.payload);
    },
    // 恢复删除的商机（当删除失败时）
    restoreDeletedOpportunity: (state, action: PayloadAction<Opportunity>) => {
      state.opportunities.push(action.payload);
    },
    // 恢复更新的商机（当更新失败时）
    restoreUpdatedOpportunity: (state, action: PayloadAction<Opportunity>) => {
      const index = state.opportunities.findIndex(opportunity => opportunity.id === action.payload.id);
      if (index !== -1) {
        state.opportunities[index] = action.payload;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // 获取商机列表
      .addCase(fetchOpportunities.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchOpportunities.fulfilled, (state, action) => {
        state.loading = false;
        state.opportunities = action.payload;
        // 从apiClient获取总数
        state.total = (apiClient as any).getLastTotalCount ? (apiClient as any).getLastTotalCount() : 0;
      })
      .addCase(fetchOpportunities.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string || '获取商机列表失败';
      })
      // 创建商机
      .addCase(createOpportunity.fulfilled, (state, action) => {
        const index = state.opportunities.findIndex(opportunity => opportunity.id === action.payload.id);
        if (index !== -1) {
          state.opportunities[index] = action.payload; // 更新临时ID为真实ID
        } else {
          state.opportunities.push(action.payload);
        }
      })
      .addCase(createOpportunity.rejected, (state, action) => {
        state.error = action.payload as string || '创建商机失败';
      })
      // 更新商机
      .addCase(updateOpportunity.fulfilled, (state, action) => {
        const index = state.opportunities.findIndex(opportunity => opportunity.id === action.payload.id);
        if (index !== -1) {
          state.opportunities[index] = action.payload;
        }
      })
      .addCase(updateOpportunity.rejected, (state, action) => {
        state.error = action.payload as string || '更新商机失败';
      })
      // 删除商机
      .addCase(deleteOpportunity.fulfilled, (state, action) => {
        state.opportunities = state.opportunities.filter(opportunity => opportunity.id !== action.payload);
      })
      .addCase(deleteOpportunity.rejected, (state, action) => {
        state.error = action.payload as string || '删除商机失败';
      });
  },
});

export const { 
  clearError, 
  addOpportunityOptimistic, 
  updateOpportunityOptimistic, 
  deleteOpportunityOptimistic,
  restoreDeletedOpportunity,
  restoreUpdatedOpportunity
} = opportunitySlice.actions;

export default opportunitySlice.reducer;
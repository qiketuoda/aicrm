// src/store/slices/publicCustomerSlice.ts
import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { PublicCustomer, PublicCustomerCreate, PublicCustomerUpdate } from '@/types';
import { publicCustomerService } from '@/services';

// 获取公海客户列表
export const fetchPublicCustomers = createAsyncThunk(
  'publicCustomers/fetchPublicCustomers',
  async (_, { rejectWithValue }) => {
    try {
      const response = await publicCustomerService.getPublicCustomers();
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || '获取公海客户列表失败');
    }
  }
);

// 创建公海客户
export const createPublicCustomer = createAsyncThunk(
  'publicCustomers/createPublicCustomer',
  async (publicCustomerData: PublicCustomerCreate, { rejectWithValue }) => {
    try {
      const response = await publicCustomerService.createPublicCustomer(publicCustomerData);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || '创建公海客户失败');
    }
  }
);

// 更新公海客户
export const updatePublicCustomer = createAsyncThunk(
  'publicCustomers/updatePublicCustomer',
  async ({ id, data }: { id: number; data: PublicCustomerUpdate }, { rejectWithValue }) => {
    try {
      const response = await publicCustomerService.updatePublicCustomer(id, data);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || '更新公海客户失败');
    }
  }
);

// 删除公海客户
export const deletePublicCustomer = createAsyncThunk(
  'publicCustomers/deletePublicCustomer',
  async (id: number, { rejectWithValue }) => {
    try {
      await publicCustomerService.deletePublicCustomer(id);
      return id;
    } catch (error: any) {
      return rejectWithValue(error.message || '删除公海客户失败');
    }
  }
);

// 定义公海客户状态类型
interface PublicCustomersState {
  publicCustomers: PublicCustomer[];
  loading: boolean;
  error: string | null;
}

// 初始状态
const initialState: PublicCustomersState = {
  publicCustomers: [],
  loading: false,
  error: null,
};

// 创建公海客户 slice
const publicCustomerSlice = createSlice({
  name: 'publicCustomers',
  initialState,
  reducers: {
    // 清除错误信息
    clearError: (state) => {
      state.error = null;
    },
    // 乐观更新添加公海客户
    addPublicCustomerOptimistic: (state, action: PayloadAction<PublicCustomer>) => {
      state.publicCustomers.push(action.payload);
    },
    // 乐观更新修改公海客户
    updatePublicCustomerOptimistic: (state, action: PayloadAction<PublicCustomer>) => {
      const index = state.publicCustomers.findIndex(publicCustomer => publicCustomer.id === action.payload.id);
      if (index !== -1) {
        state.publicCustomers[index] = action.payload;
      }
    },
    // 乐观更新删除公海客户
    deletePublicCustomerOptimistic: (state, action: PayloadAction<number>) => {
      state.publicCustomers = state.publicCustomers.filter(publicCustomer => publicCustomer.id !== action.payload);
    },
    // 恢复删除的公海客户（当删除失败时）
    restoreDeletedPublicCustomer: (state, action: PayloadAction<PublicCustomer>) => {
      state.publicCustomers.push(action.payload);
    },
    // 恢复更新的公海客户（当更新失败时）
    restoreUpdatedPublicCustomer: (state, action: PayloadAction<PublicCustomer>) => {
      const index = state.publicCustomers.findIndex(publicCustomer => publicCustomer.id === action.payload.id);
      if (index !== -1) {
        state.publicCustomers[index] = action.payload;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // 获取公海客户列表
      .addCase(fetchPublicCustomers.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchPublicCustomers.fulfilled, (state, action) => {
        state.loading = false;
        state.publicCustomers = action.payload;
      })
      .addCase(fetchPublicCustomers.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string || '获取公海客户列表失败';
      })
      // 创建公海客户
      .addCase(createPublicCustomer.fulfilled, (state, action) => {
        const index = state.publicCustomers.findIndex(publicCustomer => publicCustomer.id === action.payload.id);
        if (index !== -1) {
          state.publicCustomers[index] = action.payload; // 更新临时ID为真实ID
        } else {
          state.publicCustomers.push(action.payload);
        }
      })
      .addCase(createPublicCustomer.rejected, (state, action) => {
        state.error = action.payload as string || '创建公海客户失败';
      })
      // 更新公海客户
      .addCase(updatePublicCustomer.fulfilled, (state, action) => {
        const index = state.publicCustomers.findIndex(publicCustomer => publicCustomer.id === action.payload.id);
        if (index !== -1) {
          state.publicCustomers[index] = action.payload;
        }
      })
      .addCase(updatePublicCustomer.rejected, (state, action) => {
        state.error = action.payload as string || '更新公海客户失败';
      })
      // 删除公海客户
      .addCase(deletePublicCustomer.fulfilled, (state, action) => {
        state.publicCustomers = state.publicCustomers.filter(publicCustomer => publicCustomer.id !== action.payload);
      })
      .addCase(deletePublicCustomer.rejected, (state, action) => {
        state.error = action.payload as string || '删除公海客户失败';
      });
  },
});

export const { 
  clearError, 
  addPublicCustomerOptimistic, 
  updatePublicCustomerOptimistic, 
  deletePublicCustomerOptimistic,
  restoreDeletedPublicCustomer,
  restoreUpdatedPublicCustomer
} = publicCustomerSlice.actions;

export default publicCustomerSlice.reducer;
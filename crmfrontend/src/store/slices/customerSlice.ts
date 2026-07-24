// src/store/slices/customerSlice.ts
import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { Customer, CustomerCreate, CustomerUpdate } from '@/types';
import { customerService } from '@/services';
import apiClient from '@/services/api';

// 获取客户列表
export const fetchCustomers = createAsyncThunk(
  'customers/fetchCustomers',
  async (params: any = {}, { rejectWithValue }) => {
    try {
      const data = await customerService.getCustomers(params);
      return data;
    } catch (error: any) {
      return rejectWithValue(error.message || '获取客户列表失败');
    }
  }
);

// 创建客户
export const createCustomer = createAsyncThunk(
  'customers/createCustomer',
  async (customerData: CustomerCreate, { rejectWithValue }) => {
    try {
      const response = await customerService.createCustomer(customerData);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || '创建客户失败');
    }
  }
);

// 更新客户
export const updateCustomer = createAsyncThunk(
  'customers/updateCustomer',
  async ({ id, data }: { id: number; data: CustomerUpdate }, { rejectWithValue }) => {
    try {
      const response = await customerService.updateCustomer(id, data);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || '更新客户失败');
    }
  }
);

// 删除客户
export const deleteCustomer = createAsyncThunk(
  'customers/deleteCustomer',
  async (id: number, { rejectWithValue }) => {
    try {
      await customerService.deleteCustomer(id);
      return id;
    } catch (error: any) {
      return rejectWithValue(error.message || '删除客户失败');
    }
  }
);

// 定义客户状态类型
interface CustomersState {
  customers: Customer[];
  total: number;
  loading: boolean;
  error: string | null;
}

// 初始状态
const initialState: CustomersState = {
  customers: [],
  total: 0,
  loading: false,
  error: null,
};

// 创建客户 slice
const customerSlice = createSlice({
  name: 'customers',
  initialState,
  reducers: {
    // 清除错误信息
    clearError: (state) => {
      state.error = null;
    },
    // 乐观更新添加客户
    addCustomerOptimistic: (state, action: PayloadAction<Customer>) => {
      state.customers.push(action.payload);
    },
    // 乐观更新修改客户
    updateCustomerOptimistic: (state, action: PayloadAction<Customer>) => {
      const index = state.customers.findIndex(customer => customer.id === action.payload.id);
      if (index !== -1) {
        state.customers[index] = action.payload;
      }
    },
    // 乐观更新删除客户
    deleteCustomerOptimistic: (state, action: PayloadAction<number>) => {
      state.customers = state.customers.filter(customer => customer.id !== action.payload);
    },
    // 恢复删除的客户（当删除失败时）
    restoreDeletedCustomer: (state, action: PayloadAction<Customer>) => {
      state.customers.push(action.payload);
    },
    // 恢复更新的客户（当更新失败时）
    restoreUpdatedCustomer: (state, action: PayloadAction<Customer>) => {
      const index = state.customers.findIndex(customer => customer.id === action.payload.id);
      if (index !== -1) {
        state.customers[index] = action.payload;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // 获取客户列表
      .addCase(fetchCustomers.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCustomers.fulfilled, (state, action) => {
        state.loading = false;
        state.customers = action.payload;
        // 从apiClient获取总数
        state.total = (apiClient as any).getLastTotalCount ? (apiClient as any).getLastTotalCount() : 0;
      })
      .addCase(fetchCustomers.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string || '获取客户列表失败';
      })
      // 创建客户
      .addCase(createCustomer.fulfilled, (state, action) => {
        const index = state.customers.findIndex(customer => customer.id === action.payload.id);
        if (index !== -1) {
          state.customers[index] = action.payload; // 更新临时ID为真实ID
        } else {
          state.customers.push(action.payload);
        }
      })
      .addCase(createCustomer.rejected, (state, action) => {
        state.error = action.payload as string || '创建客户失败';
      })
      // 更新客户
      .addCase(updateCustomer.fulfilled, (state, action) => {
        const index = state.customers.findIndex(customer => customer.id === action.payload.id);
        if (index !== -1) {
          state.customers[index] = action.payload;
        }
      })
      .addCase(updateCustomer.rejected, (state, action) => {
        state.error = action.payload as string || '更新客户失败';
      })
      // 删除客户
      .addCase(deleteCustomer.fulfilled, (_state, _action) => {
        // 实际上不需要任何操作，因为乐观更新已经删除了客户
      })
      .addCase(deleteCustomer.rejected, (state, action) => {
        state.error = action.payload as string || '删除客户失败';
      });
  },
});

export const { 
  clearError, 
  addCustomerOptimistic, 
  updateCustomerOptimistic, 
  deleteCustomerOptimistic,
  restoreDeletedCustomer,
  restoreUpdatedCustomer
} = customerSlice.actions;

export default customerSlice.reducer;
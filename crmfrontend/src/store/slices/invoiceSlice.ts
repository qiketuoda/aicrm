// src/store/slices/invoiceSlice.ts
import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { Invoice, InvoiceCreate, InvoiceUpdate } from '@/types';
import { invoiceService } from '@/services';
import apiClient from '@/services/api';

// 获取发票列表
export const fetchInvoices = createAsyncThunk(
  'invoices/fetchInvoices',
  async (params: any = undefined, { rejectWithValue }) => {
    try {
      const data = await invoiceService.getInvoices(params);
      return data;
    } catch (error: any) {
      return rejectWithValue(error.message || '获取发票列表失败');
    }
  }
);

// 创建发票
export const createInvoice = createAsyncThunk(
  'invoices/createInvoice',
  async (invoiceData: InvoiceCreate, { rejectWithValue }) => {
    try {
      const response = await invoiceService.createInvoice(invoiceData);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || '创建发票失败');
    }
  }
);

// 更新发票
export const updateInvoice = createAsyncThunk(
  'invoices/updateInvoice',
  async ({ id, data }: { id: number; data: InvoiceUpdate }, { rejectWithValue }) => {
    try {
      const response = await invoiceService.updateInvoice(id, data);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || '更新发票失败');
    }
  }
);

// 删除发票
export const deleteInvoice = createAsyncThunk(
  'invoices/deleteInvoice',
  async (id: number, { rejectWithValue }) => {
    try {
      await invoiceService.deleteInvoice(id);
      return id;
    } catch (error: any) {
      return rejectWithValue(error.message || '删除发票失败');
    }
  }
);

// 定义发票状态类型
interface InvoicesState {
  invoices: Invoice[];
  total: number;
  loading: boolean;
  error: string | null;
  searchParams: any;
}

// 初始状态
const initialState: InvoicesState = {
  invoices: [],
  total: 0,
  loading: false,
  error: null,
  searchParams: {},
};

// 创建发票 slice
const invoiceSlice = createSlice({
  name: 'invoices',
  initialState,
  reducers: {
    // 清除错误信息
    clearError: (state) => {
      state.error = null;
    },
    // 乐观更新添加发票
    addInvoiceOptimistic: (state, action: PayloadAction<Invoice>) => {
      state.invoices.push(action.payload);
    },
    // 乐观更新修改发票
    updateInvoiceOptimistic: (state, action: PayloadAction<Invoice>) => {
      const index = state.invoices.findIndex(invoice => invoice.id === action.payload.id);
      if (index !== -1) {
        state.invoices[index] = action.payload;
      }
    },
    // 乐观更新删除发票
    deleteInvoiceOptimistic: (state, action: PayloadAction<number>) => {
      state.invoices = state.invoices.filter(invoice => invoice.id !== action.payload);
    },
    // 恢复删除的发票（当删除失败时）
    restoreDeletedInvoice: (state, action: PayloadAction<Invoice>) => {
      state.invoices.push(action.payload);
    },
    // 恢复更新的发票（当更新失败时）
    restoreUpdatedInvoice: (state, action: PayloadAction<Invoice>) => {
      const index = state.invoices.findIndex(invoice => invoice.id === action.payload.id);
      if (index !== -1) {
        state.invoices[index] = action.payload;
      }
    },
    // 设置搜索参数
    setSearchParams: (state, action: PayloadAction<any>) => {
      state.searchParams = action.payload;
    },
    // 重置搜索参数
    resetSearchParams: (state) => {
      state.searchParams = {};
    },
  },
  extraReducers: (builder) => {
    builder
      // 获取发票列表
      .addCase(fetchInvoices.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchInvoices.fulfilled, (state, action) => {
        state.loading = false;
        state.invoices = action.payload;
        // 从apiClient获取总数
        state.total = (apiClient as any).getLastTotalCount ? (apiClient as any).getLastTotalCount() : 0;
      })
      .addCase(fetchInvoices.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string || '获取发票列表失败';
      })
      // 创建发票
      .addCase(createInvoice.fulfilled, (state, action) => {
        const index = state.invoices.findIndex(invoice => invoice.id === action.payload.id);
        if (index !== -1) {
          state.invoices[index] = action.payload; // 更新临时ID为真实ID
        } else {
          state.invoices.push(action.payload);
        }
      })
      .addCase(createInvoice.rejected, (state, action) => {
        state.error = action.payload as string || '创建发票失败';
      })
      // 更新发票
      .addCase(updateInvoice.fulfilled, (state, action) => {
        const index = state.invoices.findIndex(invoice => invoice.id === action.payload.id);
        if (index !== -1) {
          state.invoices[index] = action.payload;
        }
      })
      .addCase(updateInvoice.rejected, (state, action) => {
        state.error = action.payload as string || '更新发票失败';
      })
      // 删除发票
      .addCase(deleteInvoice.fulfilled, (state, action) => {
        state.invoices = state.invoices.filter(invoice => invoice.id !== action.payload);
      })
      .addCase(deleteInvoice.rejected, (state, action) => {
        state.error = action.payload as string || '删除发票失败';
      });
  },
});

export const { 
  clearError, 
  addInvoiceOptimistic, 
  updateInvoiceOptimistic, 
  deleteInvoiceOptimistic,
  restoreDeletedInvoice,
  restoreUpdatedInvoice,
  setSearchParams,
  resetSearchParams
} = invoiceSlice.actions;

export default invoiceSlice.reducer;
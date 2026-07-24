// src/store/slices/orderSlice.ts
import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { Order, OrderCreate, OrderUpdate } from '@/types';
import { orderService } from '@/services';
import apiClient from '@/services/api';

// 获取订单列表
export const fetchOrders = createAsyncThunk(
  'orders/fetchOrders',
  async (params: any = undefined, { rejectWithValue }) => {
    try {
      const data = await orderService.getOrders(params);
      return data;
    } catch (error: any) {
      return rejectWithValue(error.message || '获取订单列表失败');
    }
  }
);

// 创建订单
export const createOrder = createAsyncThunk(
  'orders/createOrder',
  async (orderData: OrderCreate, { rejectWithValue }) => {
    try {
      const response = await orderService.createOrder(orderData);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || '创建订单失败');
    }
  }
);

// 更新订单
export const updateOrder = createAsyncThunk(
  'orders/updateOrder',
  async ({ id, data }: { id: number; data: OrderUpdate }, { rejectWithValue }) => {
    try {
      const response = await orderService.updateOrder(id, data);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || '更新订单失败');
    }
  }
);

// 删除订单
export const deleteOrder = createAsyncThunk(
  'orders/deleteOrder',
  async (id: number, { rejectWithValue }) => {
    try {
      await orderService.deleteOrder(id);
      return id;
    } catch (error: any) {
      return rejectWithValue(error.message || '删除订单失败');
    }
  }
);

// 定义订单状态类型
interface OrdersState {
  orders: Order[];
  total: number;
  loading: boolean;
  error: string | null;
  searchParams: any;
}

// 初始状态
const initialState: OrdersState = {
  orders: [],
  total: 0,
  loading: false,
  error: null,
  searchParams: {},
};

// 创建订单 slice
const orderSlice = createSlice({
  name: 'orders',
  initialState,
  reducers: {
    // 清除错误信息
    clearError: (state) => {
      state.error = null;
    },
    // 乐观更新添加订单
    addOrderOptimistic: (state, action: PayloadAction<Order>) => {
      state.orders.push(action.payload);
    },
    // 乐观更新修改订单
    updateOrderOptimistic: (state, action: PayloadAction<Order>) => {
      const index = state.orders.findIndex(order => order.id === action.payload.id);
      if (index !== -1) {
        state.orders[index] = action.payload;
      }
    },
    // 乐观更新删除订单
    deleteOrderOptimistic: (state, action: PayloadAction<number>) => {
      state.orders = state.orders.filter(order => order.id !== action.payload);
    },
    // 恢复删除的订单（当删除失败时）
    restoreDeletedOrder: (state, action: PayloadAction<Order>) => {
      state.orders.push(action.payload);
    },
    // 恢复更新的订单（当更新失败时）
    restoreUpdatedOrder: (state, action: PayloadAction<Order>) => {
      const index = state.orders.findIndex(order => order.id === action.payload.id);
      if (index !== -1) {
        state.orders[index] = action.payload;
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
      // 获取订单列表
      .addCase(fetchOrders.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchOrders.fulfilled, (state, action) => {
        state.loading = false;
        state.orders = action.payload;
        // 从apiClient获取总数
        state.total = (apiClient as any).getLastTotalCount ? (apiClient as any).getLastTotalCount() : 0;
      })
      .addCase(fetchOrders.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string || '获取订单列表失败';
      })
      // 创建订单
      .addCase(createOrder.fulfilled, (state, action) => {
        const index = state.orders.findIndex(order => order.id === action.payload.id);
        if (index !== -1) {
          state.orders[index] = action.payload; // 更新临时ID为真实ID
        } else {
          state.orders.push(action.payload);
        }
      })
      .addCase(createOrder.rejected, (state, action) => {
        state.error = action.payload as string || '创建订单失败';
      })
      // 更新订单
      .addCase(updateOrder.fulfilled, (state, action) => {
        const index = state.orders.findIndex(order => order.id === action.payload.id);
        if (index !== -1) {
          state.orders[index] = action.payload;
        }
      })
      .addCase(updateOrder.rejected, (state, action) => {
        state.error = action.payload as string || '更新订单失败';
      })
      // 删除订单
      .addCase(deleteOrder.fulfilled, (state, action) => {
        state.orders = state.orders.filter(order => order.id !== action.payload);
      })
      .addCase(deleteOrder.rejected, (state, action) => {
        state.error = action.payload as string || '删除订单失败';
      });
  },
});

export const { 
  clearError, 
  addOrderOptimistic, 
  updateOrderOptimistic, 
  deleteOrderOptimistic,
  restoreDeletedOrder,
  restoreUpdatedOrder,
  setSearchParams,
  resetSearchParams
} = orderSlice.actions;

export default orderSlice.reducer;
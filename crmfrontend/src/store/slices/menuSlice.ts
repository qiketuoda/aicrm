import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import menuService from '@/services/menuService';
import { MenuItem } from '@/types';

// 异步action：获取菜单项
export const fetchMenuItems = createAsyncThunk(
  'menu/fetchMenuItems',
  async ({ userType, includeHidden }: { userType: string; includeHidden?: boolean }) => {
    const response = await menuService.getMenuTree(userType, includeHidden);
    return response;
  }
);

// 异步action：创建菜单
export const createMenuItem = createAsyncThunk(
  'menu/createMenuItem',
  async (menuData: any) => {
    const response = await menuService.createMenu(menuData);
    return response;
  }
);

// 异步action：更新菜单
export const updateMenuItem = createAsyncThunk(
  'menu/updateMenuItem',
  async ({ id, data }: { id: number; data: any }) => {
    const response = await menuService.updateMenu(id, data);
    return response;
  }
);

// 异步action：删除菜单
export const deleteMenuItem = createAsyncThunk(
  'menu/deleteMenuItem',
  async (id: number) => {
    await menuService.deleteMenu(id);
    return id;
  }
);

interface MenuState {
  items: MenuItem[];
  loading: boolean;
  error: string | null;
}

const initialState: MenuState = {
  items: [],
  loading: false,
  error: null,
};

const menuSlice = createSlice({
  name: 'menu',
  initialState,
  reducers: {
    clearMenuError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // 获取菜单
      .addCase(fetchMenuItems.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchMenuItems.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchMenuItems.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || '获取菜单失败';
      })
      // 创建菜单
      .addCase(createMenuItem.fulfilled, (state, action) => {
        // 添加新菜单到状态中
        state.items.push(action.payload);
      })
      // 更新菜单
      .addCase(updateMenuItem.fulfilled, (state, action) => {
        // 更新状态中的菜单项
        const index = state.items.findIndex(item => item.id === action.payload.id);
        if (index !== -1) {
          state.items[index] = action.payload;
        }
      })
      // 删除菜单
      .addCase(deleteMenuItem.fulfilled, (state, action) => {
        // 从状态中移除菜单项
        state.items = state.items.filter(item => item.id !== action.payload);
      });
  },
});

export const { clearMenuError } = menuSlice.actions;
export default menuSlice.reducer;
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { AuthState } from '@/types';
import AuthService, { LoginCredentials, AuthResponse } from '@/services/authService';
import config from '@/utils/config'; // 引入配置


// // 生成标签页唯一的标识符
// const getPageUniqueId = (): string => {
//   return `page_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
// };

// // 生成基于标签页的存储键名
// const getStorageKey = (key: string): string => {
//   const pageId = sessionStorage.getItem('page_unique_id') || getPageUniqueId();
//   sessionStorage.setItem('page_unique_id', pageId); // 确保页面刷新后ID保持一致
//   return `${key}_${pageId}`;
// };




export const login = createAsyncThunk(
  'auth/login',
  async (credentials: LoginCredentials): Promise<AuthResponse> => {
    // 统一使用一个登录接口
    return await AuthService.login(credentials);
  }
);

export const logout = createAsyncThunk('auth/logout', async () => {
  await AuthService.logout();
  return;
});


export const restoreAuthStateAsync = createAsyncThunk(
  'auth/restoreAuthState',
  async (_, { rejectWithValue }) => {
    // 根据认证方式决定如何恢复状态
    if (config.authMethod === 'localstorage') {
      // localStorage模式：从localStorage获取token
      const token = localStorage.getItem('access_token');
      if (token) {
        try {
          // 尝试获取当前用户信息来验证token有效性
          const userInfo = await AuthService.getCurrentUser();
          return userInfo;
        } catch (error) {
          // Token无效，清除它
          localStorage.removeItem('access_token');
          localStorage.removeItem('csrf_token');
          return rejectWithValue('Token无效');
        }
      }
      return rejectWithValue('没有找到Token');
    } else {
      // cookie模式：直接尝试获取用户信息
      try {
        const userInfo = await AuthService.getCurrentUser();
        return userInfo;
      } catch (error) {
        return rejectWithValue('未登录或会话已过期');
      }
    }
  }
);

const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  loading: false,
  error: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    // 从localStorage恢复认证状态（简单版本）
    restoreAuthState: (state) => {
      // 根据认证方式决定如何恢复状态
      if (config.authMethod === 'localstorage') {
        const token = localStorage.getItem('access_token');
        if (token) {
          state.isAuthenticated = true;
          // 注意：这里我们没有用户信息，需要通过异步方法获取
        }
      }
      // cookie模式下不从localStorage检查状态，需要通过异步方法验证
    },
  },
  extraReducers: (builder) => {
    builder
      // 登录处理
      .addCase(login.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.loading = false;
        state.isAuthenticated = true;
        state.user = {
          ...action.payload.user,
          is_admin: action.payload.is_admin,
          is_superuser: action.payload.user?.is_superuser || false
        };
        // 根据认证方式决定是否存储token到localStorage
        if (config.authMethod === 'localstorage') {
          // localStorage模式才存储token
          localStorage.setItem('access_token', action.payload.token);
        }
        // cookie模式下不需要存储token到localStorage
        
        // 清除登出标记
        sessionStorage.removeItem('userLoggedOut');
      })
      .addCase(login.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || '登录失败';
      })
      // 登出处理
      .addCase(logout.fulfilled, (state) => {
        state.user = null;
        state.isAuthenticated = false;
        // 设置登出标记
        sessionStorage.setItem('userLoggedOut', 'true');
      })
      // 异步恢复认证状态
      .addCase(restoreAuthStateAsync.fulfilled, (state, action) => {
        state.isAuthenticated = true;
        state.user = {
          ...action.payload.user,
          is_admin: action.payload.is_admin,
          is_superuser: action.payload.user?.is_superuser || false
        };
        // 清除登出标记
        sessionStorage.removeItem('userLoggedOut');
      })
      .addCase(restoreAuthStateAsync.rejected, (state) => {
        state.isAuthenticated = false;
        state.user = null;
      });
  },
});

export const { restoreAuthState } = authSlice.actions;
export default authSlice.reducer;
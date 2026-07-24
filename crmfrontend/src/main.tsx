// main.tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import AppRoutes from '@/routes/index';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux'; // 👈 导入 Provider
import store from './store'; // 👈 导入 store
import { restoreAuthStateAsync } from '@/store/slices/authSlice'; // 新增导入
import { loadAppConfig } from './utils/config'; // 导入配置加载函数
import { DataSyncProvider } from './hooks/useDataSync'; // 👈 导入数据同步 Provider
import './index.css'; // 新增导入

// 调试工具：通过环境变量 VITE_ENABLE_DEBUG=1 启用
if (import.meta.env.VITE_ENABLE_DEBUG === '1') {
  import('vconsole').then(({ default: VConsole }) => {
    new VConsole();
  });
}

// 启动应用的函数
const startApp = () => {
  // 检查当前路径，如果不是登录页面才恢复认证状态
  const currentPath = window.location.pathname;
  const noAuthPaths = ['/login', '/auth/forgot-password', '/auth/reset-password'];
  const shouldRestoreAuth = !noAuthPaths.some(path => currentPath.startsWith(path));
  
  // 只在非登录页面恢复认证状态
  if (shouldRestoreAuth) {
    store.dispatch(restoreAuthStateAsync());
  }

  const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);
  root.render(
    <React.StrictMode>
      <Provider store={store}> {/* 👈 添加 Provider 包裹 */}
        <DataSyncProvider> {/* 👈 数据同步 Provider */}
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </DataSyncProvider>
      </Provider>
    </React.StrictMode>
  );
};

// 异步加载应用配置
loadAppConfig().then(() => {
  // 配置加载成功后启动应用
  startApp();
}).catch(error => {
  console.error('加载配置失败:', error);
  // 即使配置加载失败，也要启动应用
  startApp();
});
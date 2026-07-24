import { BrowserRouter } from 'react-router-dom'
import AppRoutes from './routes'


function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}

export default App











// 确保 App.tsx 或路由配置文件中正确处理认证状态
// import React, { useEffect } from 'react';
// import { BrowserRouter, Routes, Route } from 'react-router-dom';
// import { useAppDispatch, useAppSelector } from './hooks/redux';
// import { restoreAuthState } from './store/slices/authSlice';
// import Login from './pages/auth/Login';
// import MainLayout from './components/layout/MainLayout';
// import PrivateRoute from './components/layout/PrivateRoute';

// const App: React.FC = () => {
//   const dispatch = useAppDispatch();
//   const { isAuthenticated, loading } = useAppSelector(state => state.auth);

//   useEffect(() => {
//     // 应用启动时恢复认证状态
//     dispatch(restoreAuthState());
//   }, [dispatch]);

//   // 如果还在加载认证状态，显示加载界面
//   if (loading) {
//     return (
//       <div className="flex items-center justify-center h-screen">
//         <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900"></div>
//       </div>
//     );
//   }

//   return (
//     <BrowserRouter>
//       <Routes>
//         <Route path="/login" element={<Login />} />
//         <Route path="/" element={
//           <PrivateRoute>
//             <MainLayout />
//           </PrivateRoute>
//         }>
//           {/* 其他受保护的路由 */}
//         </Route>
//       </Routes>
//     </BrowserRouter>
//   );
// };

// export default App;
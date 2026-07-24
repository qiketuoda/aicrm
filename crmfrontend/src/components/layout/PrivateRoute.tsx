import React, { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useAppSelector, useAppDispatch } from '@/hooks/redux';
import { restoreAuthStateAsync } from '@/store/slices/authSlice';

interface PrivateRouteProps {
  children: React.ReactNode;
  requiredRole?: 'admin' | 'user';
}

const PrivateRoute: React.FC<PrivateRouteProps> = ({ 
  children, 
  requiredRole 
}) => {
  const dispatch = useAppDispatch();
  const { isAuthenticated, user, loading } = useAppSelector(state => state.auth);

  // 如果认证状态未确定，尝试恢复认证状态
  // 但要避免在用户明确登出后还继续尝试恢复状态
  useEffect(() => {
    // 检查是否是用户主动登出的状态
    const isUserLoggedOut = sessionStorage.getItem('userLoggedOut') === 'true';
    
    if (!isAuthenticated && !loading && !isUserLoggedOut) {
      dispatch(restoreAuthStateAsync());
    }
    
    // 清除登出标记
    if (isAuthenticated && isUserLoggedOut) {
      sessionStorage.removeItem('userLoggedOut');
    }
  }, [isAuthenticated, loading, dispatch]);

  // 如果仍在加载中，显示加载状态
  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900"></div>
      </div>
    );
  }

  // 检查用户是否已认证
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // 检查角色权限
  if (requiredRole && user) {
    // 更安全的用户角色判断方式
    // 确保即使is_admin字段不存在或为null也能正确处理
    const isAdmin = user.is_admin === true;
    
    // 当要求为admin角色时，只有管理员可以访问
    if (requiredRole === 'admin' && !isAdmin) {
      return <Navigate to="/403" replace />;
    }
    // 当要求为user角色时，普通用户和管理员都可以访问
    // 所以不需要额外判断，任何已认证用户都可以访问
  }

  return <>{children}</>;
};

export default PrivateRoute;
















// // src/components/layout/PrivateRoute.tsx
// import React, { useEffect } from 'react';
// import { Navigate } from 'react-router-dom';
// import { useAppSelector, useAppDispatch } from '@/hooks/redux';
// import { restoreAuthStateAsync } from '@/store/slices/authSlice';

// interface PrivateRouteProps {
//   children: React.ReactNode;
//   requiredRole?: 'admin' | 'user';
// }

// const PrivateRoute: React.FC<PrivateRouteProps> = ({ 
//   children, 
//   requiredRole 
// }) => {
//   const dispatch = useAppDispatch();
//   const { isAuthenticated, user, loading } = useAppSelector(state => state.auth);

//   // 如果认证状态未确定，尝试恢复认证状态
//   useEffect(() => {
//     if (!isAuthenticated && !loading) {
//       dispatch(restoreAuthStateAsync());
//     }
//   }, [isAuthenticated, loading, dispatch]);

//   // 如果仍在加载中，显示加载状态
//   if (loading) {
//     return <div className="flex items-center justify-center h-screen">Loading...</div>;
//   }

//   // 检查用户是否已认证
//   if (!isAuthenticated) {
//     return <Navigate to="/login" replace />;
//   }

//   // 检查角色权限
//   if (requiredRole && user) {
//     const userRole = user.is_admin ? 'admin' : 'user';
//     if (userRole !== requiredRole) {
//       return <Navigate to="/403" replace />;
//     }
//   }

//   return <>{children}</>;
// };

// export default PrivateRoute;





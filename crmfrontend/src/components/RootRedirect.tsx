import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppSelector } from '@/hooks/redux';

const RootRedirect: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, user, loading } = useAppSelector(state => state.auth);

  useEffect(() => {
    if (loading) {
      // 等待认证状态加载完成
      return;
    }

    if (isAuthenticated && user) {
      // 用户已认证，根据角色重定向到对应仪表板
      if (user.is_admin) {
        navigate('/admin/dashboard');
      } else {
        navigate('/crm/dashboard');
      }
    } else {
      // 用户未认证，重定向到登录页
      navigate('/login');
    }
  }, [isAuthenticated, user, loading, navigate]);

  // 加载过程中显示一个简单的加载指示器而不是空白页面
  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900"></div>
      </div>
    );
  }
  
  return <div></div>;
};

export default RootRedirect;
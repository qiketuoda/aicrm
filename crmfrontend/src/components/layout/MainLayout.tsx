import React, { useState, useEffect } from 'react';
import { Layout, Breadcrumb, Spin } from 'antd';
import SidebarMenu from './SidebarMenu';
import Header from './Header';
import { Outlet, useLocation } from 'react-router-dom';
import { useAppSelector } from '@/hooks/redux';
import { useNavigate } from 'react-router-dom';
import usePageTransition from '@/hooks/usePageTransition';  // 新增导入
import AIAssistantPanel from '@/components/AIAssistant/AIAssistantPanel'; // 新增AI助手组件导入
import EnhancedAIAssistant from '@/components/AIAssistant/EnhancedAIAssistant'; // 导入增强版AI助手
// import useDynamicMenus from '@/hooks/useDynamicMenus'; // 新增导入


const { Content, Sider } = Layout;

const MainLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const { user: currentUser, isAuthenticated, loading } = useAppSelector(state => state.auth);
  const location = useLocation();
  const navigate = useNavigate();
  const [showEnhancedAI, setShowEnhancedAI] = useState(false); // 新增：控制增强版AI助手显示状态

  // 使用动态菜单Hook
  // useDynamicMenus();

  // 不需要布局的页面路径
  const noLayoutPaths = ['/login', '/auth/forgot-password', '/auth/reset-password'];
  const shouldShowLayout = !noLayoutPaths.includes(location.pathname);
  usePageTransition(); // 使用页面过渡动画Hook

  
  // 检查认证状态
  useEffect(() => {
    const protectedPaths = ['/admin', '/crm', '/profile'];
    const isProtectedPath = protectedPaths.some(path => location.pathname.startsWith(path));
    
    // 检查是否是用户主动登出的状态
    const isUserLoggedOut = sessionStorage.getItem('userLoggedOut') === 'true';

    if (!loading && isProtectedPath && !isAuthenticated&& !isUserLoggedOut) {
      navigate('/login');
    }
  }, [location, isAuthenticated, loading, navigate]);


  // 监听打开增强版AI助手的事件
  useEffect(() => {
    const handleOpenEnhancedAI = () => {
      setShowEnhancedAI(true);
    };

    window.addEventListener('open-enhanced-ai-assistant', handleOpenEnhancedAI);

    return () => {
      window.removeEventListener('open-enhanced-ai-assistant', handleOpenEnhancedAI);
    };
  }, []);

  if (!shouldShowLayout) {
    return <Outlet />;
  }

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center', 
        height: '100vh' 
      }}>
        <Spin size="large" />
      </div>
    );
  }


  // 如果未认证，不应该渲染主布局
  if (!isAuthenticated) {
    return <Outlet />;
  }

  return (
    <Layout style={{ minHeight: '100vh' }} hasSider>
      {/* 左侧菜单栏 */}
      <Sider
        collapsible
        collapsed={collapsed}
        width={200}
        style={{ 
          background: '#fff',
          borderRight: '1px solid #f0f0f0'
        }}
        onCollapse={(collapsed) => setCollapsed(collapsed)}
      >
        <SidebarMenu />
      </Sider>

      {/* 主要内容区域 */}
      <Layout style={{ display: 'flex', flexDirection: 'column' }}>
        {/* 顶部页头 */}
        <Header 
          className="bg-blue-900 text-white p-4" 
          collapsed={collapsed} 
          onCollapse={setCollapsed} 
        />

        {/* 主内容区 */}
        <Content style={{ 
          flex: 1,
          padding: '16px',
          overflow: 'auto'
        }}>
          <Breadcrumb 
            style={{ margin: '16px 0' }}
            items={[
            { title: '首页' },
            { title: currentUser?.username }
            ]}
          />

          <div style={{ 
            background: '#fff',
            borderRadius: '6px',
            boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.03), 0 1px 6px -1px rgba(0, 0, 0, 0.02), 0 2px 4px 0 rgba(0, 0, 0, 0.03)',
            padding: '24px',
            minHeight: '100%'
          }}>
            <Outlet />
          </div>
        </Content>
      </Layout>
      {/* AI助手组件 */}
      <AIAssistantPanel />
      {/* 增强版AI助手组件 */}
      <EnhancedAIAssistant 
        visible={showEnhancedAI} 
        onClose={() => setShowEnhancedAI(false)} 
      />
    </Layout>
  );
};

export default MainLayout;
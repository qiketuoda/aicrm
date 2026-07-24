import { useEffect } from 'react';
import { useAppSelector } from '@/hooks/redux';
import { bulkImportConfigService } from '@/services/bulkImportConfigService';
import { registerDynamicMenus } from '@/utils/dynamicMenuManager';
import { setDynamicRouteConfigs } from '@/components/layout/DynamicRoutes';
import { useLocation } from 'react-router-dom';

const useDynamicMenus = () => {
  const { user, isAuthenticated } = useAppSelector(state => state.auth);
  const location = useLocation();

  // 不需要动态菜单的路径
  const noMenuPaths = ['/login', '/auth/forgot-password', '/auth/reset-password'];
  const shouldLoadMenus = !noMenuPaths.some(path => location.pathname.startsWith(path));

  useEffect(() => {
    const initializeDynamicMenus = async () => {
      // 只有在需要加载菜单且用户已认证且是管理员时才初始化动态菜单
      if (!shouldLoadMenus || !isAuthenticated || !user || user.userType !== 'admin') {
        return;
      }

      try {
        // 获取模板元信息并注册动态菜单
        const metaInfo = await bulkImportConfigService.getTemplateMetaInfo();
        registerDynamicMenus(metaInfo);
        
        // 设置动态路由配置
        const routeConfigs = Object.values(metaInfo).map((template: any) => ({
          path: template.page_path,
          entity_type: template.entity_type,
          menu_label: template.menu_label
        }));
        setDynamicRouteConfigs(routeConfigs);
      } catch (error) {
        console.error('动态菜单初始化失败:', error);
      }
    };

    initializeDynamicMenus();
  }, [isAuthenticated, user, shouldLoadMenus]);
};

export default useDynamicMenus;
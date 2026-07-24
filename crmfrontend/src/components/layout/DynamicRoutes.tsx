import React, { Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { useAppSelector } from '@/hooks/redux';
import { PageTransitionStyles } from '@/components/common/PageTransition';
import GenericList from '@/pages/crm/generic/GenericList';

// 动态路由配置存储
interface DynamicRouteConfig {
  path: string;
  entity_type: string;
  menu_label: string;
}

// 存储动态路由配置
let dynamicRouteConfigs: DynamicRouteConfig[] = [];

// 设置动态路由配置
export const setDynamicRouteConfigs = (configs: DynamicRouteConfig[]) => {
  dynamicRouteConfigs = configs;
};

// 获取动态路由配置
export const getDynamicRouteConfigs = () => {
  return dynamicRouteConfigs;
};

const DynamicRoutes: React.FC = () => {
  const { user } = useAppSelector(state => state.auth);
  
  // 如果用户不是管理员或没有动态路由配置，则不渲染动态路由
  if (!user || user.userType !== 'admin' || dynamicRouteConfigs.length === 0) {
    return null;
  }

  return (
    <Suspense fallback={<PageTransitionStyles />}>
      <Routes>
        {dynamicRouteConfigs.map((config, index) => (
          <Route
            key={index}
            path={config.path}
            element={
              <GenericList 
                entityType={config.entity_type} 
                entityLabel={config.menu_label} 
              />
            }
          />
        ))}
      </Routes>
    </Suspense>
  );
};

export default DynamicRoutes;
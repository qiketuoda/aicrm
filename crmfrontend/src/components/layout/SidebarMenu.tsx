//菜单功能
import React, { useEffect, useState } from 'react';
import { Menu, Spin, Alert } from 'antd';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
  UserOutlined, 
  SettingOutlined, 
  DashboardOutlined, 
  UsergroupAddOutlined, 
  FileTextOutlined,
  DollarOutlined,
  TeamOutlined,
  ContactsOutlined,
  BarChartOutlined,
  CustomerServiceOutlined
} from '@ant-design/icons';
import menuRegister from '@/utils/menuRegister';
import { MenuItem } from '@/types';
import { useAppSelector } from '@/hooks/redux';
import config from '@/utils/config'; // 导入配置

const SidebarMenu: React.FC = () => {
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [openKeys, setOpenKeys] = useState<string[]>([]); // 控制菜单展开状态
  const navigate = useNavigate();
  const location = useLocation(); // 获取当前路径
  const { user: currentUser, isAuthenticated } = useAppSelector(state => state.auth);

  // 加载菜单
  useEffect(() => {
    console.log('currentUser:', currentUser);
    console.log('isAuthenticated:', isAuthenticated);
    console.log('currentUser?.is_admin:', currentUser?.is_admin);
    
    const loadMenus = async () => {
      try {
        // 等待用户信息加载完成
        if (!isAuthenticated || !currentUser) {
          console.log('用户未认证或用户信息未加载');
          return;
        }
        
        setLoading(true);
        setError(null);
        
        // 正确的用户类型判断方式
        const userType = currentUser?.userType === 'admin' ? 'admin' : 'user';
        
        console.log('userType:', userType);
        // 每次用户变化时都重新初始化菜单
        // menuRegister.clear();
        // await menuRegister.initialize(userType);
        
        // 如果菜单未初始化，则进行初始化
        if (!menuRegister.isInitialized()) {
          menuRegister.clear();
          await menuRegister.initialize(userType);
        }
        
        setMenus(menuRegister.getMenus());
      } catch (err) {
        console.error('加载菜单失败:', err);
        setError('菜单加载失败');
      } finally {
        setLoading(false);
      }
    };

    loadMenus();
  }, [currentUser, isAuthenticated]);

  // 处理菜单点击
  const handleMenuClick = (e: any) => {
    const { key } = e;
    // 如果是容器菜单（路径为#），则不进行导航
    if (key !== '#' && !key.startsWith('#')) {
      // 特殊处理客户菜单，确保正确传递参数
      if (key === '/crm/customers?type=individual' || key === '/crm/customers?type=company') {
        navigate(key);
      } else if (key !== '/crm/customers') {
        navigate(key);
      }
      // 注意：对于主客户菜单(/crm/customers)，我们可能不想导航，而是让它展开子菜单
    }
  };

  // 处理子菜单展开/收起
  const handleOpenChange = (keys: string[]) => {
    setOpenKeys(keys);
  };

  // 递归渲染菜单
  const renderMenuItems = (menuItems: MenuItem[], depth = 0): any[] => {
    // 防止过深的递归
    if (depth > 10) {
      console.warn('菜单层级过深，可能存在循环引用');
      return [];
    }
    
    return menuItems.map(item => {
      // 生成唯一的key，避免重复
      const generateUniqueKey = (item: MenuItem): string => {
        // 对于客户相关菜单项，如果有重复路径，使用code和id组合确保唯一性
        if (item.path?.includes('/crm/customers')) {
          return item.code ? `${item.code}-${item.id}` : `customer-${item.id}`;
        }
        // 对于路径为#的菜单项，使用code和id组合确保唯一性
        if (item.path === '#') {
          return item.code ? `${item.code}-${item.id}` : `hash-${item.id}`;
        }
        // 其他菜单使用code或path作为key
        return item.code || item.path || `item-${item.id}`;
      };
      
      const uniqueKey = generateUniqueKey(item);
      
      console.log('Processing menu item:', item);
      
      // 特别处理客户菜单，根据配置显示/隐藏子菜单
      if ((item.path === '/crm/customers' || item.code === 'customer_container') && item.children) {
        // 根据配置过滤客户子菜单
        let filteredChildren = [...item.children];
        
        // 根据配置过滤子菜单
        filteredChildren = filteredChildren.filter(child => {
          if (child.code === 'all_customers' || child.path === '/crm/customers') {
            return config.customerMenuConfig.showAllCustomersMenu;
          }
          if (child.code === 'individual_customers' || child.path === '/crm/customers?type=individual') {
            return config.customerMenuConfig.showIndividualCustomerMenu;
          }
          if (child.code === 'company_customers' || child.path === '/crm/customers?type=company') {
            return config.customerMenuConfig.showCompanyCustomerMenu;
          }
          return true; // 其他子菜单默认显示
        });
        
        // 如果没有子菜单需要显示，则将主菜单作为普通菜单项
        if (filteredChildren.length === 0) {
          return {
            key: item.path || uniqueKey,
            icon: item.icon && React.createElement(iconMap[item.icon] || DashboardOutlined),
            label: item.name,
            disabled: item.hidden || (item.userType === 'admin' && !currentUser?.isAdmin),
            onClick: () => handleMenuClick({ key: item.path })
          };
        }
        
        return {
          key: uniqueKey,
          icon: item.icon && React.createElement(iconMap[item.icon] || DashboardOutlined),
          label: item.name,
          children: renderMenuItems(filteredChildren, depth + 1)
        };
      } 
      // 如果是容器菜单（通过code识别），渲染为SubMenu
      else if (item.code?.endsWith('_container') || (item.path === '#' && item.children?.length)) {
        return {
          key: uniqueKey,
          icon: item.icon && React.createElement(iconMap[item.icon] || DashboardOutlined),
          label: item.name,
          children: item.children && item.children.length > 0 ? renderMenuItems(item.children, depth + 1) : []
        };
      } else if (item.children && item.children.length > 0) {
        // 处理其他有子菜单的菜单项
        return {
          key: uniqueKey,
          icon: item.icon && React.createElement(iconMap[item.icon] || DashboardOutlined),
          label: item.name,
          children: renderMenuItems(item.children, depth + 1)
        };
      } else {
        // 普通菜单项
        return {
          key: item.path || `item-${item.id}`,
          icon: item.icon && React.createElement(iconMap[item.icon] || DashboardOutlined),
          label: item.name,
          disabled: item.hidden || (item.userType === 'admin' && currentUser?.userType !== 'admin'),
          onClick: () => handleMenuClick({ key: item.path })
        };
      }
    });
  };

  // 图标映射
  const iconMap: Record<string, React.ComponentType> = {
    'DashboardOutlined': DashboardOutlined,
    'UserOutlined': UserOutlined,
    'SettingOutlined': SettingOutlined,
    'UsergroupAddOutlined': UsergroupAddOutlined,
    'FileTextOutlined': FileTextOutlined,
    'DollarOutlined': DollarOutlined,
    'TeamOutlined': TeamOutlined,
    'ContactsOutlined': ContactsOutlined,
    'BarChartOutlined': BarChartOutlined,
    'CustomerServiceOutlined': CustomerServiceOutlined
  };

  // 根据用户类型过滤菜单
  const filteredMenus = menus.filter(menu => {
    console.log('Filtering menu:', menu.name, 'userType:', menu.userType, 'currentUserType:', currentUser?.userType);
   // 如果菜单没有定义userType，默认允许所有用户查看
    if (!menu.userType) {
      return true;
    }
    // 如果菜单是管理员专属，则只有管理员能看
    if (menu.userType === 'admin') {
      return currentUser?.userType === 'admin';
    }
    // 如果菜单是普通用户可看，或两者都可，则允许所有非管理员用户查看
    if (menu.userType === 'user' || menu.userType === 'both') {
      return currentUser?.userType !== 'admin';
    }
    // 其他情况默认允许所有用户查看
    return true;
  });

  // 转换菜单项以适应新的Ant Design Menu API
  const menuItems = renderMenuItems(filteredMenus);

  return (
    <div style={{ height: '100%', backgroundColor: '#fff', borderRight: '1px solid #f0f0f0' }}>
      <div style={{ padding: 16 }}>
        <div style={{ textAlign: 'center', fontSize: '18px', fontWeight: 'bold', marginBottom: 24 }}>CRM 系统</div>
      </div>
      
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 256 }}>
          <Spin tip="加载菜单中..." spinning={true} fullscreen />
        </div>
      ) : error ? (
        <div style={{ padding: 16 }}>
          <Alert message="错误" description={error} type="error" showIcon />
        </div>
      ) : (
        <Menu 
          mode="inline" 
          theme="light"
          selectedKeys={[location.pathname + location.search]} // 添加location.search以支持查询参数高亮
          openKeys={openKeys}
          onOpenChange={handleOpenChange}
          onClick={handleMenuClick}
          items={menuItems} // 使用新的items属性而不是children
        />
      )}
    </div>
  );
};

export default SidebarMenu;
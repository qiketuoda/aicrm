import menuRegister from '@/utils/menuRegister';
import { MenuItem } from '@/types';

// 图标映射
const iconMap: Record<string, string> = {
  'customer': 'TeamOutlined',
  'contact': 'ContactsOutlined',
  'contract': 'FileTextOutlined',
  'product': 'ShopOutlined',
  'opportunity': 'DollarOutlined',
  'user': 'UserOutlined',
  'department': 'SettingOutlined',
};

// 根据模板元信息创建菜单项
export const createMenuFromTemplateMeta = (templateMeta: any): MenuItem => {
  return {
    id: Date.now(), // 临时ID
    name: templateMeta.menu_label || templateMeta.name,
    code: templateMeta.code,
    path: templateMeta.page_path || `/crm/${templateMeta.entity_type}`,
    icon: templateMeta.menu_icon || iconMap[templateMeta.entity_type] || 'DashboardOutlined',
    component: templateMeta.component || 'GenericListPage',
    userType: 'user', // 默认为用户类型
    hidden: false,
    sort: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    order: 0, 
    isActive: true, 
    source: 'system', 
    isEditable: true, 
    isDeletable: true,
  };
};

// 注册动态菜单项
export const registerDynamicMenus = (metaInfo: Record<string, any>) => {
  // 清空之前的动态菜单
  menuRegister.clearDynamicMenus();
  
  // 为每个模板创建并注册菜单项
  Object.values(metaInfo).forEach((template: any) => {
    const menuItem = createMenuFromTemplateMeta(template);
    menuRegister.addDynamicMenu(menuItem);
  });
};
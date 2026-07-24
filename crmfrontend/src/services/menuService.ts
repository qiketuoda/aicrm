import apiClient from './api';
import { MenuItem, MenuFormData } from '@/types';

class MenuService {
  /**
   * 获取菜单树结构
   * @param userType 用户类型 (admin 或 user)
   * @param includeHidden 是否包含隐藏的菜单
   */
  async getMenuTree(userType?: string, includeHidden: boolean = false): Promise<MenuItem[]> {
    try {
      const params: any = {};
      if (userType) params.user_type = userType;
      if (includeHidden) params.include_hidden = includeHidden;
      const response = await apiClient.get<MenuItem[]>('/admin/menus/tree', { params });
      return response.data;
    } catch (error) {
      console.error('获取菜单树失败:', error);
      throw new Error('获取菜单树失败');
    }
  }


  // 在现有代码基础上添加以下方法
  async initializeMenuTree(userType: string = 'admin', includeHidden: boolean = false): Promise<MenuItem[]> {
    try {
      const params: any = { user_type: userType };
      if (includeHidden) params.include_hidden = includeHidden;
      const response = await apiClient.get<MenuItem[]>('/admin/menus/tree', { params });
      return response.data;
    } catch (error) {
      console.error('初始化菜单树失败:', error);
      throw new Error('初始化菜单树失败');
    }
  }
  /**
   * 获取菜单列表
   * @param parentId 父级菜单ID
   * @param userType 用户类型
   * @param includeHidden 是否包含隐藏的菜单
   */
  async getMenus(parentId?: number, userType?: string, includeHidden: boolean = false): Promise<MenuItem[]> {
    try {
      const params: any = {};
      if (parentId !== undefined) params.parent_id = parentId;
      if (userType) params.user_type = userType;
      if (includeHidden) params.include_hidden = includeHidden;
      
      const response = await apiClient.get<MenuItem[]>('/admin/menus', { params });
      return response.data;
    } catch (error) {
      console.error('获取菜单列表失败:', error);
      throw new Error('获取菜单列表失败');
    }
  }

  /**
   * 获取菜单详情
   * @param menuId 菜单ID
   */
  async getMenu(menuId: number): Promise<MenuItem> {
    try {
      const response = await apiClient.get<MenuItem>(`/admin/menus/${menuId}`);
      return response.data;
    } catch (error) {
      console.error('获取菜单详情失败:', error);
      throw new Error('获取菜单详情失败');
    }
  }

  /**
   * 创建菜单
   * @param menuData 菜单数据
   */
  async createMenu(menuData: MenuFormData): Promise<MenuItem> {
    try {
      const response = await apiClient.post<MenuItem>('/admin/menus', menuData);
      return response.data;
    } catch (error) {
      console.error('创建菜单失败:', error);
      throw new Error('创建菜单失败');
    }
  }

  /**
   * 更新菜单
   * @param menuId 菜单ID
   * @param menuData 菜单数据
   */
  async updateMenu(menuId: number, menuData: Partial<MenuFormData>): Promise<MenuItem> {
    try {
      const response = await apiClient.put<MenuItem>(`/admin/menus/${menuId}`, menuData);
      return response.data;
    } catch (error) {
      console.error('更新菜单失败:', error);
      throw new Error('更新菜单失败');
    }
  }

  /**
   * 删除菜单
   * @param menuId 菜单ID
   */
  async deleteMenu(menuId: number): Promise<void> {
    try {
      await apiClient.delete(`/admin/menus/${menuId}`);
    } catch (error) {
      console.error('删除菜单失败:', error);
      throw new Error('删除菜单失败');
    }
  }
}

export default new MenuService();
import { MenuItem } from '@/types';
import menuService from '@/services/menuService';

// 全局菜单注册器
class MenuRegister {
  private static instance: MenuRegister;
  private menus: MenuItem[] = [];
  private dynamicMenus: MenuItem[] = []; // 动态菜单项
  private initialized: boolean = false;

  private constructor() {}

  static getInstance(): MenuRegister {
    if (!MenuRegister.instance) {
      MenuRegister.instance = new MenuRegister();
    }
    return MenuRegister.instance;
  }

  // 初始化菜单
  async initialize(userType: string = 'admin'): Promise<void> {
    if (this.initialized) {
      return;
    }

    try {
      this.menus = await menuService.getMenuTree(userType, false);
      this.initialized = true;
    } catch (error) {
      console.error('菜单初始化失败:', error);
      throw error;
    }
  }

  // 获取菜单树
  getMenus(): MenuItem[] {
    // 合并静态菜单和动态菜单
    return [...this.menus, ...this.dynamicMenus];
  }

  // 添加菜单项
  addMenu(menu: MenuItem): void {
    this.menus.push(menu);
  }

  // 添加动态菜单项
  addDynamicMenu(menu: MenuItem): void {
    // 检查是否已存在相同路径的动态菜单
    const existingIndex = this.dynamicMenus.findIndex(m => m.path === menu.path);
    
    if (existingIndex !== -1) {
      // 更新已存在的动态菜单
      this.dynamicMenus[existingIndex] = menu;
    } else {
      // 添加新的动态菜单
      this.dynamicMenus.push(menu);
    }
  }

  // 移除动态菜单项
  removeDynamicMenu(path: string): void {
    this.dynamicMenus = this.dynamicMenus.filter(m => m.path !== path);
  }

  // 清空动态菜单
  clearDynamicMenus(): void {
    this.dynamicMenus = [];
  }

  // 更新菜单项
  updateMenu(menu: MenuItem): void {
    const index = this.menus.findIndex(m => m.id === menu.id);
    if (index !== -1) {
      this.menus[index] = menu;
    }
  }

  // 删除菜单项
  deleteMenu(menuId: number): void {
    this.menus = this.menus.filter(m => m.id !== menuId);
  }

  // 清空菜单
  clear(): void {
    this.menus = [];
    this.dynamicMenus = [];
    this.initialized = false;
  }

  // 检查是否已初始化
  isInitialized(): boolean {
    return this.initialized;
  }
}

export default MenuRegister.getInstance();
















// import { MenuItem } from '@/types';
// import menuService from '@/services/menuService';

// // 全局菜单注册器
// class MenuRegister {
//   private static instance: MenuRegister;
//   private menus: MenuItem[] = [];
//   private initialized: boolean = false;

//   private constructor() {}

//   static getInstance(): MenuRegister {
//     if (!MenuRegister.instance) {
//       MenuRegister.instance = new MenuRegister();
//     }
//     return MenuRegister.instance;
//   }

//   // 初始化菜单
//   async initialize(userType: string = 'admin'): Promise<void> {
//     if (this.initialized) {
//       return;
//     }

//     try {
//       this.menus = await menuService.getMenuTree(userType);
//       this.initialized = true;
//     } catch (error) {
//       console.error('菜单初始化失败:', error);
//       throw error;
//     }
//   }

//   // 获取菜单树
//   getMenus(): MenuItem[] {
//     return this.menus;
//   }

//   // 添加菜单项
//   addMenu(menu: MenuItem): void {
//     this.menus.push(menu);
//   }

//   // 更新菜单项
//   updateMenu(menu: MenuItem): void {
//     const index = this.menus.findIndex(m => m.id === menu.id);
//     if (index !== -1) {
//       this.menus[index] = menu;
//     }
//   }

//   // 删除菜单项
//   deleteMenu(menuId: number): void {
//     this.menus = this.menus.filter(m => m.id !== menuId);
//   }

//   // 清空菜单
//   clear(): void {
//     this.menus = [];
//     this.initialized = false;
//   }

//   // 检查是否已初始化
//   isInitialized(): boolean {
//     return this.initialized;
//   }
// }

// export default MenuRegister.getInstance();
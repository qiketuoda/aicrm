import { useAppSelector } from './redux';

/**
 * 归属人字段钩子
 * 用于处理归属人/负责人字段的权限逻辑
 */
export const useOwnerField = () => {
  const { user } = useAppSelector(state => state.auth);

  // 判断当前用户是否为管理员
  const isAdmin = user?.isAdmin || false;
  
  // 判断当前用户是否为超级管理员
  const isSuperAdmin = user?.isSuperuser || false;
  
  // 判断当前用户是否为部门经理（预留扩展）
  const isDepartmentManager = user?.isDepartmentManager || false;

  // 管理员类型用户：超级管理员、普通管理员、部门经理
  const isManager = isSuperAdmin || isAdmin || isDepartmentManager;

  /**
   * 获取归属人字段的显示模式
   * @returns 'hidden' | 'readonly' | 'editable'
   */
  const getOwnerFieldMode = (): 'hidden' | 'readonly' | 'editable' => {
    if (!isManager) {
      return 'hidden'; // 普通用户隐藏字段
    }
    return 'editable'; // 管理员可编辑
  };

  /**
   * 获取默认归属人ID
   * @returns 当前用户ID
   */
  const getDefaultOwnerId = (): number | undefined => {
    return user?.id;
  };

  /**
   * 检查是否可以编辑归属人字段
   * @returns boolean
   */
  const canEditOwner = (): boolean => {
    return isManager;
  };

  /**
   * 检查是否可以看到归属人字段
   * @returns boolean
   */
  const canSeeOwner = (): boolean => {
    return isManager;
  };

  return {
    user,
    isAdmin,
    isSuperAdmin,
    isDepartmentManager,
    isManager,
    getOwnerFieldMode,
    getDefaultOwnerId,
    canEditOwner,
    canSeeOwner
  };
};
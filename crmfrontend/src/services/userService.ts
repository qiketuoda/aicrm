import apiClient from './api';
import { User } from '@/types';

export const userService = {
  // 获取用户列表
  getUsers: async (skip: number = 0, limit: number = 100, userType?: string): Promise<User[]> => {
    const params = new URLSearchParams();
    params.append('skip', skip.toString());
    params.append('limit', limit.toString());
    if (userType) {
      params.append('user_type', userType);
    }
    
    const response = await apiClient.get<User[]>(`/crm/users?${params.toString()}`);
    return response.data;
  },

  // 获取用户详情
  getUser: async (userId: string): Promise<User> => {
    const response = await apiClient.get<User>(`/crm/users/${userId}`);
    return response.data;
  }
};

export default userService;
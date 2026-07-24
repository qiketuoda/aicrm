import apiClient from './api';
import {PublicCustomer,PublicCustomerCreate,PublicCustomerUpdate } from '@/types';




export const publicCustomerService = {
  // 获取公海客户列表
  getPublicCustomers: async (params?: any): Promise<PublicCustomer[]> => {
    const processedParams = { ...params };
    if (params?.keyword) {
      processedParams.search = params.keyword;
      delete processedParams.keyword;
    }
    // 处理时间范围参数
    if (params?.startDate) {
      processedParams.start_date = params.startDate;
      delete processedParams.startDate;
    }
    if (params?.endDate) {
      processedParams.end_date = params.endDate;
      delete processedParams.endDate;
    }
    const response = await apiClient.get<PublicCustomer[]>('/crm/public-customers', { params: processedParams });
    return response.data;
  },

  // 获取公海客户详情
  getPublicCustomer: async (id: number): Promise<PublicCustomer> => {
    const response = await apiClient.get<PublicCustomer>(`/crm/public-customers/${id}`);
    return response.data;
  },

  // 创建公海客户
  createPublicCustomer: async (customer: PublicCustomerCreate): Promise<PublicCustomer> => {
    const response = await apiClient.post<PublicCustomer>('/crm/public-customers', customer);
    return response.data;
  },

  // 更新公海客户
  updatePublicCustomer: async (id: number, customer: PublicCustomerUpdate): Promise<PublicCustomer> => {
    const response = await apiClient.put<PublicCustomer>(`/crm/public-customers/${id}`, customer);
    return response.data;
  },

  // 删除公海客户
  deletePublicCustomer: async (id: number): Promise<void> => {
    await apiClient.delete(`/crm/public-customers/${id}`);
  },

  // 领取公海客户
  claimPublicCustomer: async (id: number): Promise<PublicCustomer> => {
    const response = await apiClient.post<PublicCustomer>(`/crm/public-customers/${id}/claim`);
    return response.data;
  },

  // 分配公海客户给指定用户
  assignCustomer: async (customerId: number, userId: number): Promise<PublicCustomer> => {
    const response = await apiClient.post<PublicCustomer>(`/crm/customers/${customerId}/assign`, { user_id: userId });
    return response.data;
  }
};
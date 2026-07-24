import apiClient from './api';
// import { Order } from './orderService';
// import { Product } from './productService';
import {Customer,Contact,FollowUp,Opportunity,Contract,Order,Product} from '@/types'





// 客户相关API
export const customerService = {
  // 获取客户列表
  getCustomers: async (params: any = {}): Promise<Customer[]> => {
    // 添加时间戳参数防止缓存
    const timestamp = new Date().getTime();
    const response = await apiClient.get(`/crm/customers`, {
      params: {
        _t: timestamp,
        ...params
      }
    });
    return response.data;
  },

  // 获取客户详情
  getCustomer: async (id: number): Promise<Customer> => {
    const response = await apiClient.get(`/crm/customers/${id}`);
    return response.data;
  },

  // 创建客户
  createCustomer: async (customer: any): Promise<Customer> => {
    const response = await apiClient.post('/crm/customers', customer);
    return response.data;
  },

  // 更新客户
  updateCustomer: async (id: number,  customer: any): Promise<Customer> => {
    const response = await apiClient.put(`/crm/customers/${id}`, customer);
    return response.data;
  },

  // 删除客户
  deleteCustomer: async (id: number): Promise<void> => {
    await apiClient.delete(`/crm/customers/${id}`);
  },

  // 获取客户联系人
  getCustomerContacts: async (customerId: number): Promise<Contact[]> => {
    const response = await apiClient.get(`/crm/customers/${customerId}/contacts`);
    return response.data;
  },

  // 创建客户联系人
  createCustomerContact: async (customerId: number, contact: Omit<Contact, 'id' | 'customer_id' | 'created_at' | 'updated_at'>): Promise<Contact> => {
    const response = await apiClient.post(`/crm/customers/${customerId}/contacts`, contact);
    return response.data;
  },

  // 更新客户联系人
  updateCustomerContact: async (customerId: number, contactId: number, contact: Partial<Omit<Contact, 'id' | 'customer_id' | 'created_at' | 'updated_at'>>): Promise<Contact> => {
    const response = await apiClient.put(`/crm/customers/${customerId}/contacts/${contactId}`, contact);
    return response.data;
  },

  // 删除客户联系人
  deleteCustomerContact: async (customerId: number, contactId: number): Promise<void> => {
    await apiClient.delete(`/crm/customers/${customerId}/contacts/${contactId}`);
  },

  // 获取客户跟进记录
  getCustomerFollowups: async (customerId: number): Promise<FollowUp[]> => {
    const response = await apiClient.get(`/crm/customers/${customerId}/followups`);
    return response.data;
  },

  // 创建客户跟进记录
  createCustomerFollowup: async (customerId: number, followup: Omit<FollowUp, 'id' | 'customer_id' | 'created_at' | 'updated_at'>): Promise<FollowUp> => {
    const response = await apiClient.post(`/crm/customers/${customerId}/followups`, followup);
    return response.data;
  },

  // 更新客户跟进记录
  updateCustomerFollowup: async (customerId: number, followupId: number, followup: Partial<FollowUp>): Promise<FollowUp> => {
    const response = await apiClient.put(`/crm/customers/${customerId}/followups/${followupId}`, followup);
    return response.data;
  },

  // 删除客户跟进记录
  deleteCustomerFollowup: async (customerId: number, followupId: number): Promise<void> => {
    await apiClient.delete(`/crm/customers/${customerId}/followups/${followupId}`);
  },

  // 获取客户商机
  getCustomerOpportunities: async (customerId: number): Promise<Opportunity[]> => {
    const response = await apiClient.get(`/crm/customers/${customerId}/opportunities`);
    return response.data;
  },

  // 检查客户名称是否已存在
  checkCustomerName: async (name: string, customerType: string = "company", excludeId?: number): Promise<{ exists: boolean; message: string }> => {
    const params: any = { name, customerType };
    if (excludeId) {
      params.excludeId = excludeId;
    }
    const response = await apiClient.get('/crm/customers/check-name', { params });
    return response.data;
  },

  // 创建客户商机
  createCustomerOpportunity: async (customerId: number, opportunity: Omit<Opportunity, 'id' | 'customer_id' | 'created_at' | 'updated_at'>): Promise<Opportunity> => {
    const response = await apiClient.post(`/crm/customers/${customerId}/opportunities`, opportunity);
    return response.data;
  },

  // 更新客户商机
  updateCustomerOpportunity: async (customerId: number, opportunityId: number, opportunity: Partial<Opportunity>): Promise<Opportunity> => {
    const response = await apiClient.put(`/crm/customers/${customerId}/opportunities/${opportunityId}`, opportunity);
    return response.data;
  },

  // 删除客户商机
  deleteCustomerOpportunity: async (customerId: number, opportunityId: number): Promise<void> => {
    await apiClient.delete(`/crm/customers/${customerId}/opportunities/${opportunityId}`);
  },

  // 获取客户合同
  getCustomerContracts: async (customerId: number): Promise<Contract[]> => {
    const response = await apiClient.get(`/crm/customers/${customerId}/contracts`);
    return response.data;
  },

  // 创建客户合同
  createCustomerContract: async (customerId: number, contract: Omit<Contract, 'id' | 'customer_id' | 'created_at' | 'updated_at'>): Promise<Contract> => {
    const response = await apiClient.post(`/crm/customers/${customerId}/contracts`, contract);
    return response.data;
  },

  // 更新客户合同
  updateCustomerContract: async (customerId: number, contractId: number, contract: Partial<Contract>): Promise<Contract> => {
    const response = await apiClient.put(`/crm/customers/${customerId}/contracts/${contractId}`, contract);
    return response.data;
  },

  // 删除客户合同
  deleteCustomerContract: async (customerId: number, contractId: number): Promise<void> => {
    await apiClient.delete(`/crm/customers/${customerId}/contracts/${contractId}`);
  },

  // 获取客户订单
  getCustomerOrders: async (customerId: number): Promise<Order[]> => {
    const response = await apiClient.get(`/crm/customers/${customerId}/orders`);
    return response.data;
  },

  // 创建客户订单
  createCustomerOrder: async (customerId: number, order: Omit<Order, 'id' | 'customer_id' | 'order_number' | 'created_at' | 'updated_at'>): Promise<Order> => {
    const response = await apiClient.post(`/crm/customers/${customerId}/orders`, order);
    return response.data;
  },

  // 更新客户订单
  updateCustomerOrder: async (customerId: number, orderId: number, order: Partial<Order>): Promise<Order> => {
    const response = await apiClient.put(`/crm/customers/${customerId}/orders/${orderId}`, order);
    return response.data;
  },

  // 删除客户订单
  deleteCustomerOrder: async (customerId: number, orderId: number): Promise<void> => {
    await apiClient.delete(`/crm/customers/${customerId}/orders/${orderId}`);
  },


  // 获取客户产品
  getCustomerProducts: async (customerId: number): Promise<Product[]> => {
    const response = await apiClient.get(`/crm/customers/${customerId}/products`);
    return response.data;
  },

  // 创建客户产品
  createCustomerProduct: async (customerId: number, product: any): Promise<Product> => {
    const response = await apiClient.post(`/crm/customers/${customerId}/products`, product);
    return response.data;
  },

  // 更新客户产品
  updateCustomerProduct: async (customerId: number, productId: number, product: any): Promise<Product> => {
    const response = await apiClient.put(`/crm/customers/${customerId}/products/${productId}`, product);
    return response.data;
  },

  // 删除客户产品
  deleteCustomerProduct: async (customerId: number, productId: number): Promise<void> => {
    await apiClient.delete(`/crm/customers/${customerId}/products/${productId}`);
  }

};



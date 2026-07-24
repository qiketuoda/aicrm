import apiClient from './api';
import {Order,OrderCreate,OrderUpdate} from '@/types';

export const orderService = {
  // 获取订单列表
  getOrders: async (params?: { 
    skip?: number; 
    limit?: number; 
    customerId?: number;
    keyword?: string;
    startDate?: string;
    endDate?: string;
    orderStatus?: string;
  }): Promise<Order[]> => {
    // 构建查询参数
    const queryParams = new URLSearchParams();
    
    if (params?.skip !== undefined) {
      queryParams.append('skip', params.skip.toString());
    }
    
    if (params?.limit !== undefined) {
      queryParams.append('limit', params.limit.toString());
    }
    
    if (params?.customerId) {
      queryParams.append('customer_id', params.customerId.toString());
    }
    
    if (params?.keyword) {
      queryParams.append('search', params.keyword);
    }
    
    if (params?.startDate) {
      queryParams.append('start_date', params.startDate);
    }
    
    if (params?.endDate) {
      queryParams.append('end_date', params.endDate);
    }
    
    if (params?.orderStatus) {
      queryParams.append('status', params.orderStatus);
    }
    
    const queryString = queryParams.toString();
    const url = queryString ? `/crm/orders?${queryString}` : '/crm/orders';
    
    const response = await apiClient.get(url);
    return response.data;
  },

  // 根据客户ID获取订单列表
  getOrdersByCustomer: async (customerId: number): Promise<Order[]> => {
    const response = await apiClient.get('/crm/orders', { params: { customerId } });
    return response.data;
  },

  // 获取订单详情
  getOrder: async (id: number): Promise<Order> => {
    const response = await apiClient.get(`/crm/orders/${id}`);
    return response.data;
  },

  // 创建订单
  createOrder: async (order: OrderCreate): Promise<Order> => {
    // 直接使用order对象，API拦截器会自动处理字段映射
    const response = await apiClient.post('/crm/orders', order);
    return response.data;
  },

  // 更新订单
  updateOrder: async (id: number, order: OrderUpdate): Promise<Order> => {
    // 直接使用order对象，确保所有字段都被包含
  // const orderData: any = {
  //   ...order
  // };
  
  // // 确保contract_id字段存在，即使是null
  // if (orderData.contractId !== undefined) {
  //   orderData.contract_id = orderData.contractId;
  //   delete orderData.contractId;
  // }
    
    const response = await apiClient.put(`/crm/orders/${id}`, order);
    return response.data;
  },

  // 删除订单
  deleteOrder: async (id: number): Promise<void> => {
    await apiClient.delete(`/crm/orders/${id}`);
  },

  // 获取订单关联的发票
  getOrderInvoices: async (orderId: number): Promise<any[]> => {
    const response = await apiClient.get(`/crm/orders/${orderId}/invoices`);
    return response.data;
  },

  // 更新订单关联的发票
  updateOrderInvoices: async (orderId: number, invoiceIds: number[]): Promise<any> => {
    const response = await apiClient.post(`/crm/orders/${orderId}/invoices`, {
      invoice_ids: invoiceIds
    });
    return response.data;
  },

  // 从订单移除发票
  removeInvoiceFromOrder: async (orderId: number, invoiceIds: number[]): Promise<any> => {
    const response = await apiClient.delete(`/crm/orders/${orderId}/invoices`, {
      data: { invoice_ids: invoiceIds }
    });
    return response.data;
  }
};
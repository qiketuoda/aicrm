import apiClient from './api';
import { Invoice, InvoiceCreate, InvoiceUpdate } from '../types';



export const invoiceService = {
  // 获取发票列表
  getInvoices: async (params?: any): Promise<Invoice[]> => {
    // 处理搜索参数，将keyword映射到search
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
    // 处理状态参数
    if (params?.status) {
      processedParams.status = params.status;
    }
    const response = await apiClient.get<Invoice[]>('/crm/invoices', { params: processedParams });
    return response.data;
  },

  // 根据客户ID获取发票列表
  getInvoicesByCustomer: async (customerId: number): Promise<Invoice[]> => {
    const response = await apiClient.get<Invoice[]>(`/crm/invoices?customerId=${customerId}`);
    return response.data;
  },

  // 获取发票详情
  getInvoice: async (id: number): Promise<Invoice> => {
    const response = await apiClient.get<Invoice>(`/crm/invoices/${id}`);
    return response.data;
  },

  // 创建发票
  createInvoice: async (invoice: InvoiceCreate): Promise<Invoice> => {
    const response = await apiClient.post<Invoice>('/crm/invoices', invoice);
    return response.data;
  },

  // 更新发票
  updateInvoice: async (id: number, invoice: InvoiceUpdate): Promise<Invoice> => {
    const response = await apiClient.put<Invoice>(`/crm/invoices/${id}`, invoice);
    return response.data;
  },

  // 删除发票
  deleteInvoice: async (id: number): Promise<void> => {
    await apiClient.delete(`/crm/invoices/${id}`);
  }
};
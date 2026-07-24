// d:\官网\CRM系统\crmfrontend\src\services\crudService.ts
import apiClient from './api';

export interface BaseEntity {
  id: number;
}

export class CrudService<T extends BaseEntity> {
  constructor(private baseUrl: string) {}

  async getAll(params?: any): Promise<T[]> {
    const response = await apiClient.get(this.baseUrl, { params });
    return response.data;
  }

  async getById(id: number): Promise<T> {
    const response = await apiClient.get(`${this.baseUrl}/${id}`);
    return response.data;
  }

  async create(data: Partial<T>): Promise<T> {
    const response = await apiClient.post(this.baseUrl, data);
    return response.data;
  }

  async update(id: number, data: Partial<T>): Promise<T> {
    const response = await apiClient.put(`${this.baseUrl}/${id}`, data);
    return response.data;
  }

  async delete(id: number): Promise<void> {
    await apiClient.delete(`${this.baseUrl}/${id}`);
  }

  async batchDelete(ids: number[]): Promise<any> {
    const promises = ids.map(id => this.delete(id));
    return Promise.all(promises);
  }
}

// 预定义的服务实例
export const orderService = new CrudService<any>('/crm/orders');
export const customerService = new CrudService<any>('/crm/customers');
export const productService = new CrudService<any>('/crm/products');
export const contractService = new CrudService<any>('/crm/contracts');
export const invoiceService = new CrudService<any>('/crm/invoices');
export const opportunityService = new CrudService<any>('/crm/opportunities');
export const leadService = new CrudService<any>('/crm/leads');
export const followUpService = new CrudService<any>('/crm/follow-ups');
export const contactService = new CrudService<any>('/crm/contacts');
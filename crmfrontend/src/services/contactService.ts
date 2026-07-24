import apiClient from './api';
import {Contact,ContactCreate,ContactUpdate} from '../types';




export const contactService = {
  // 获取联系人列表
  getContacts: async (params?: any): Promise<Contact[]> => {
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
    const response = await apiClient.get<Contact[]>('/crm/contacts', { params: processedParams });
    return response.data;
  },

  // 根据客户ID获取联系人列表
  getContactsByCustomer: async (customerId: number): Promise<Contact[]> => {
    const response = await apiClient.get<Contact[]>(`/crm/customers/${customerId}/contacts`);
    // 使用映射函数转换响应数据格式
    return response.data;
  },
  
  // 获取联系人详情
  getContact: async (id: number): Promise<Contact> => {
    const response = await apiClient.get<Contact>(`/crm/contacts/${id}`);
    // 使用映射函数转换响应数据格式
    return response.data;
  },

  // 创建联系人（直接创建，需要提供customer_id）
  createContact: async (contact: ContactCreate): Promise<Contact> => {
    const response = await apiClient.post<Contact>('/crm/contacts', contact);
    return response.data;
  },

  // 为客户创建联系人（推荐使用）
  createContactForCustomer: async (customerId: number, contact: ContactCreate): Promise<Contact> => {
    // 从联系人数据中移除customerId，因为customerId会通过URL路径传递
    const { customerId: _, ...contactWithoutCustomerId } = contact;
    const response = await apiClient.post<Contact>(`/crm/customers/${customerId}/contacts`, contactWithoutCustomerId);
    return response.data;
  },

  // 更新联系人
  updateContact: async (id: number, contact: ContactUpdate): Promise<Contact> => {
    const response = await apiClient.put<Contact>(`/crm/contacts/${id}`, contact);
    return response.data;
  },

  // 删除联系人
  deleteContact: async (id: number): Promise<void> => {
    await apiClient.delete(`/crm/contacts/${id}`);
  }
};









// import axios from 'axios';
// import {Contact,ContactCreate,ContactUpdate} from '../types';
// import config from '@/utils/config';
// import { mapFrontendToBackendContact, mapBackendToFrontendContact } from '../utils/mapping';

// // 创建一个不使用拦截器的axios实例
// const directApiClient = axios.create({
//   baseURL: config.apiBaseUrl,
//   timeout: 10000,
//   headers: {
//     'Content-Type': 'application/json',
//   },
//   withCredentials: true
// });

// export const contactService = {
//   // 获取联系人列表
//   getContacts: async (): Promise<Contact[]> => {
//     const response = await directApiClient.get<Contact[]>('/crm/contacts');
//     // 使用映射函数转换响应数据格式
//     return response.data.map(mapBackendToFrontendContact);
//   },

//   // 根据客户ID获取联系人列表
//   getContactsByCustomer: async (customerId: number): Promise<Contact[]> => {
//     const response = await directApiClient.get<Contact[]>(`/crm/customers/${customerId}/contacts`);
//     // 使用映射函数转换响应数据格式
//     return response.data.map(mapBackendToFrontendContact);
//   },
  
//   // 获取联系人详情
//   getContact: async (id: number): Promise<Contact> => {
//     const response = await directApiClient.get<Contact>(`/crm/contacts/${id}`);
//     // 使用映射函数转换响应数据格式
//     return mapBackendToFrontendContact(response.data);
//   },

//   // 创建联系人（直接创建，需要提供customer_id）
//   createContact: async (contact: ContactCreate): Promise<Contact> => {
//     const backendFormat = mapFrontendToBackendContact(contact);
//     const response = await directApiClient.post<Contact>('/crm/contacts', backendFormat);
//     // 使用映射函数转换响应数据格式
//     return mapBackendToFrontendContact(response.data);
//   },

//   // 为客户创建联系人（推荐使用）
//   createContactForCustomer: async (customerId: number, contact: ContactCreate): Promise<Contact> => {
//     // 将customerId合并到联系人数据中，并转换为后端格式
//     const contactWithCustomer = {
//       ...contact,
//       customerId: customerId
//     };
//     const backendFormat = mapFrontendToBackendContact(contactWithCustomer);
    
//     // 使用直接的API客户端，避免拦截器的自动映射
//     const response = await directApiClient.post<Contact>(`/crm/customers/${customerId}/contacts`, backendFormat);
//     // 使用映射函数转换响应数据格式
//     return mapBackendToFrontendContact(response.data);
//   },

//   // 更新联系人
//   updateContact: async (id: number, contact: ContactUpdate): Promise<Contact> => {
//     const backendFormat = mapFrontendToBackendContact(contact);
//     const response = await directApiClient.put<Contact>(`/crm/contacts/${id}`, backendFormat);
//     // 使用映射函数转换响应数据格式
//     return mapBackendToFrontendContact(response.data);
//   },

//   // 删除联系人
//   deleteContact: async (id: number): Promise<void> => {
//     await directApiClient.delete(`/crm/contacts/${id}`);
//   }
// };
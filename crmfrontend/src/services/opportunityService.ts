import apiClient from './api';
import {Opportunity,OpportunityCreate,OpportunityUpdate,Contact,Contract} from '@/types';




export const opportunityService = {
  // 获取商机列表
  getOpportunities: async (
  searchParams?: {
    keyword?: string;
    startDate?: string;
    endDate?: string;
    opportunityStage?: string;
    minAmount?: number;
    maxAmount?: number;
    expectedCloseDateStart?: string;
    expectedCloseDateEnd?: string;
    customerId?: number;
}): Promise<Opportunity[]> => {
  // 构建查询参数
  const params = new URLSearchParams();
  
  if (searchParams?.keyword) {
    params.append('search', searchParams.keyword);
  }
  
  if (searchParams?.startDate) {
    params.append('start_date', searchParams.startDate);
  }
  
  if (searchParams?.endDate) {
    params.append('end_date', searchParams.endDate);
  }
  
  if (searchParams?.opportunityStage) {
    params.append('opportunityStage', searchParams.opportunityStage);
  }
  
  if (searchParams?.minAmount !== undefined && searchParams.minAmount !== null) {
    params.append('minAmount', searchParams.minAmount.toString());
  }
  
  if (searchParams?.maxAmount !== undefined && searchParams.maxAmount !== null) {
    params.append('maxAmount', searchParams.maxAmount.toString());
  }
  
  if (searchParams?.expectedCloseDateStart) {
    params.append('expectedCloseDateStart', searchParams.expectedCloseDateStart);
  }
  
  if (searchParams?.expectedCloseDateEnd) {
    params.append('expectedCloseDateEnd', searchParams.expectedCloseDateEnd);
  }
  
  if (searchParams?.customerId) {
    params.append('customer_id', searchParams.customerId.toString());
  }
  
  const queryString = params.toString();
  const url = queryString ? `/crm/opportunities?${queryString}` : '/crm/opportunities';
  
  const response = await apiClient.get<Opportunity[]>(url);
  return response.data;
  },

  // 获取商机详情
  getOpportunity: async (id: number): Promise<Opportunity> => {
    const response = await apiClient.get<Opportunity>(`/crm/opportunities/${id}`);
    return response.data;
  },

  // 创建商机
  createOpportunity: async (opportunity: OpportunityCreate): Promise<Opportunity> => {
    const response = await apiClient.post<Opportunity>('/crm/opportunities', opportunity);
    return response.data;
  },

  // 更新商机
  updateOpportunity: async (id: number, opportunity: OpportunityUpdate): Promise<Opportunity> => {
    const response = await apiClient.put<Opportunity>(`/crm/opportunities/${id}`, opportunity);
    return response.data;
  },

  // 删除商机
  deleteOpportunity: async (id: number): Promise<void> => {
    await apiClient.delete(`/crm/opportunities/${id}`);
  },
  
  // 新增：关联联系人到商机
  associateContactsWithOpportunity: async (opportunityId: number, contactIds: number[]): Promise<any> => {
    const response = await apiClient.post(`/crm/opportunities/${opportunityId}/contacts`, { contact_ids: contactIds });
    return response.data; // { contact_ids: contactIds };
  },

  // 新增：从商机移除联系人
  removeContactFromOpportunity: async (opportunityId: number, contactIds: number[]): Promise<any> => {
    const response = await apiClient.delete(`/crm/opportunities/${opportunityId}/contacts`, {
      data: { contact_ids: contactIds }
    });
    return response.data;
  },

  // 新增：获取商机关联的联系人
  getOpportunityContacts: async (opportunityId: number): Promise<Contact[]> => {
    const response = await apiClient.get<Contact[]>(`/crm/opportunities/${opportunityId}/contacts`);
    return response.data;
  },

  getOpportunitiesByContact: async (contactId: number): Promise<Opportunity[]> => {
  const response = await apiClient.get<Opportunity[]>(`/crm/contacts/${contactId}/opportunities`);
  return response.data;
},

  // 新增：关联合同到商机
  associateContractsWithOpportunity: async (opportunityId: number, contractIds: number[]): Promise<any> => {
    const response = await apiClient.post(`/crm/opportunities/${opportunityId}/contracts`, { contract_ids: contractIds });
    return response.data;
  },

  // 新增：从商机移除合同
  removeContractFromOpportunity: async (opportunityId: number, contractIds: number[]): Promise<any> => {
    const response = await apiClient.delete(`/crm/opportunities/${opportunityId}/contracts`, {
      data: { contract_ids: contractIds }
    });
    return response.data;
  },

  // 新增：获取商机关联的合同
  getOpportunityContracts: async (opportunityId: number): Promise<Contract[]> => {
    const response = await apiClient.get<Contract[]>(`/crm/opportunities/${opportunityId}/contracts`);
    return response.data;
  },

};

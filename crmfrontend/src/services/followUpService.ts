import apiClient from './api';
import {FollowUp,FollowUpCreate,FollowUpUpdate,Contact} from '@/types'





export const followUpService = {
  // 获取跟进记录列表
  getFollowUps: async (params?: any): Promise<FollowUp[]> => {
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
    const response = await apiClient.get<FollowUp[]>('/crm/follow-ups', { params: processedParams });
    return response.data;
  },

  // 获取跟进记录详情
  getFollowUp: async (id: number): Promise<FollowUp> => {
    const response = await apiClient.get<FollowUp>(`/crm/follow-ups/${id}`);
    return response.data;
  },

  // 创建跟进记录
  createFollowUp: async (followUp: FollowUpCreate): Promise<FollowUp> => {
    const response = await apiClient.post<FollowUp>('/crm/follow-ups', followUp);
    return response.data;
  },

  // 更新跟进记录
  updateFollowUp: async (id: number, followUp: FollowUpUpdate): Promise<FollowUp> => {
    const response = await apiClient.put<FollowUp>(`/crm/follow-ups/${id}`, followUp);
    return response.data;
  },

  // 删除跟进记录
  deleteFollowUp: async (id: number): Promise<void> => {
    await apiClient.delete(`/crm/follow-ups/${id}`);
  },

  // 获取跟进记录关联的联系人
  getFollowupContacts: async (followupId: number): Promise<Contact[]> => {
    const response = await apiClient.get<Contact[]>(`/crm/follow-ups/${followupId}/contacts`);
    return response.data;
  },

  // 关联联系人到跟进记录
  associateContactsWithFollowup: async (followupId: number, contactIds: number[]): Promise<any> => {
    const response = await apiClient.post(`/crm/follow-ups/${followupId}/contacts`, { contact_ids: contactIds });
    return response.data;
  },

  // 从跟进记录中移除联系人
  removeContactFromFollowup: async (followupId: number, contactIds: number[]): Promise<any> => {
    const response = await apiClient.delete(`/crm/follow-ups/${followupId}/contacts`, {
      data: { contact_ids: contactIds }
    });
    return response.data;
  },

  // 手动推送跟进记录到企微
  pushFollowupToWechat: async (id: number): Promise<any> => {
    const response = await apiClient.post(`/crm/follow-ups/${id}/wechat-push`);
    return response.data;
  },

  // 切换跟进记录的企微同步开关
  toggleWechatSync: async (
    id: number, 
    syncEnabled: boolean, 
    pushStrategy?: string, 
    pushUserIds?: number[]
  ): Promise<any> => {
    const response = await apiClient.post(`/crm/follow-ups/${id}/wechat-sync-toggle`, {
      sync_enabled: syncEnabled,
      push_strategy: pushStrategy,
      push_user_ids: pushUserIds
    });
    return response.data;
  },

  // 重新同步跟进记录到企微
  resyncFollowupToWechat: async (id: number): Promise<any> => {
    const response = await apiClient.post(`/crm/follow-ups/${id}/wechat-resync`);
    return response.data;
  }
};
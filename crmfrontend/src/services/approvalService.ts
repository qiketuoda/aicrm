import apiClient from './api';

export const approvalService = {
  // 获取审批模式配置
  getApprovalMode: async (): Promise<{ data: { mode: string } }> => {
    try {
      const response = await apiClient.get('/crm/approval-mode');
      return response.data;
    } catch (error) {
      console.error('获取审批模式失败:', error);
      throw error;
    }
  }
};

export default approvalService;
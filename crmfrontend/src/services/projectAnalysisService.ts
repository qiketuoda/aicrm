import apiClient from './api';

// 项目分析相关的API服务
export interface ProjectAnalysisItem {
  project_category: string;
  customer_group: number[];
  contact_group: number[];
  project_created_time: string[];
  opportunity_count: number;
  customer_count: number;
  contact_count: number;
}

export interface ProjectCategoryConstant {
  categories: string[];
}

export const projectAnalysisService = {
  // 获取项目分析数据
  getProjectAnalysis: async (
    params?: {
      projectCategory?: string;
      startDate?: string;
      endDate?: string;
    }
  ): Promise<ProjectAnalysisItem[]> => {
    const response = await apiClient.get<ProjectAnalysisItem[]>('/crm/project-analysis', { params });
    return response.data;
  },

  // 获取项目类别常量
  getProjectCategoryConstants: async (): Promise<ProjectCategoryConstant> => {
    const response = await apiClient.get<ProjectCategoryConstant>('/crm/project-analysis/constants');
    return response.data;
  }
};
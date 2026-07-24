import apiClient  from './api';
import {
  SalesFunnelResult,
  SalesPerformanceResult,
  CustomerAnalysisResult,
  StatisticResult,
  CustomerTrendData,
  OpportunityFunnelData,
  PerformanceRankingData
} from '@/types';

export const statisticsService = {
  // 获取销售漏斗统计数据
  getSalesFunnelStats: async (days: number = 30): Promise<SalesFunnelResult> => {
    const response = await apiClient.get<SalesFunnelResult>(`/dashboard/stats/sales-funnel?days=${days}`);
    return response.data;
  },

  // 获取销售业绩统计数据
  getSalesPerformanceStats: async (days: number = 30): Promise<SalesPerformanceResult> => {
    const response = await apiClient.get<SalesPerformanceResult>(`/dashboard/stats/sales-performance?days=${days}`);
    return response.data;
  },

  // 获取客户分析统计数据
  getCustomerAnalysisStats: async (): Promise<CustomerAnalysisResult> => {
    const response = await apiClient.get<CustomerAnalysisResult>('/dashboard/stats/customer-analysis');
    return response.data;
  },

  // 获取销售活动统计数据
  getSalesActivityStats: async (days: number = 30): Promise<StatisticResult> => {
    const response = await apiClient.get<StatisticResult>(`/dashboard/stats/sales-activity?days=${days}`);
    return response.data;
  },

  // 获取销售员排行榜数据
  getTopSalespeopleStats: async (limit: number = 5): Promise<StatisticResult> => {
    const response = await apiClient.get<StatisticResult>(`/dashboard/stats/top-salespeople?limit=${limit}`);
    return response.data;
  },
  // 获取客户增长趋势数据
  getCustomerTrendData: async (): Promise<CustomerTrendData[]> => {
    const response = await apiClient.get<CustomerTrendData[]>('/dashboard/stats/customer-trend');
    return response.data;
  },

  // 获取商机漏斗数据
  getOpportunityFunnelData: async (): Promise<OpportunityFunnelData[]> => {
    const response = await apiClient.get<OpportunityFunnelData[]>('/dashboard/stats/opportunity-funnel');
    return response.data;
  },

  // 获取业绩排行数据
  getPerformanceRankingData: async (): Promise<PerformanceRankingData[]> => {
    const response = await apiClient.get<PerformanceRankingData[]>('/dashboard/stats/performance-ranking');
    return response.data;
  },
  
  // 获取客户行业分布数据
  getCustomerIndustryDistribution: async (): Promise<{name: string, 客户数: number}[]> => {
    const response = await apiClient.get<{name: string, 客户数: number}[]>('/dashboard/stats/customer-industry-distribution');
    return response.data;
  },
  
  // 获取客户来源分布数据
  getCustomerSourceDistribution: async (): Promise<{name: string, value: number}[]> => {
    const response = await apiClient.get<{name: string, value: number}[]>('/dashboard/stats/customer-source-distribution');
    return response.data;
  },
  
  // 获取客户留存率数据
  getCustomerRetentionRate: async (): Promise<{name: string, 客户留存率: number}[]> => {
    const response = await apiClient.get<{name: string, 客户留存率: number}[]>('/dashboard/stats/customer-retention-rate');
    return response.data;
  },
  
  // 获取商机价值分布数据
  getOpportunityValueDistribution: async (): Promise<{name: string, 商机数: number}[]> => {
    const response = await apiClient.get<{name: string, 商机数: number}[]>('/dashboard/stats/opportunity-value-distribution');
    return response.data;
  },
  
  // 获取销售业绩对比数据
  getSalesPerformanceComparison: async (): Promise<{name: string, 商机数: number, 成交数: number}[]> => {
    const response = await apiClient.get<{name: string, 商机数: number, 成交数: number}[]>('/dashboard/stats/sales-performance-comparison');
    return response.data;
  }
};
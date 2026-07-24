import apiClient from './api';
import {Contract,ContractCreate,ContractUpdate} from '@/types';

// 定义新类型
export interface TempFile {
  tempFileId: number;
  fileName: string;
  fileSize: number;
  fileType: string;
  description?: string;
}

export interface CreateContractWithAttachmentsRequest extends ContractCreate {
  tempAttachments: TempFile[];
  sessionId: string;
}

export const contractService = {
  // 获取合同列表（使用分页参数）
  getContracts: async (
    skipOrCustomerId?: number, // 可以是skip或customerId
    limit: number = 100,
    searchParams?: {
      keyword?: string;
      startDate?: string;
      endDate?: string;
      contractStatus?: string;
      minAmount?: number;
      maxAmount?: number;
      signingDateStart?: string;
      signingDateEnd?: string;
      customerId?: number; // 添加customerId参数
    }
  ): Promise<Contract[]> => {
    try {
      // 构建查询参数
      const params = new URLSearchParams();
      
      // 检查第一个参数是否为customerId（如果searchParams中没有customerId）
      if (skipOrCustomerId !== undefined && searchParams?.customerId === undefined) {
        // 假设如果limit是默认值100，且第一个参数不是0，那么它是customerId
        if (limit === 100 && skipOrCustomerId !== 0) {
          params.append('customer_id', skipOrCustomerId.toString());
          params.append('skip', '0');
          params.append('limit', '100');
        } else {
          // 否则，它是skip
          params.append('skip', skipOrCustomerId.toString());
          params.append('limit', limit.toString());
        }
      } else {
        params.append('skip', skipOrCustomerId?.toString() || '0');
        params.append('limit', limit.toString());
      }
      
      if (searchParams?.keyword) {
        params.append('search', searchParams.keyword);
      }
      
      if (searchParams?.startDate) {
        params.append('start_date', searchParams.startDate);
      }
      
      if (searchParams?.endDate) {
        params.append('end_date', searchParams.endDate);
      }
      
      if (searchParams?.contractStatus) {
        params.append('contractStatus', searchParams.contractStatus);
      }
      
      if (searchParams?.minAmount !== undefined && searchParams.minAmount !== null) {
        params.append('minAmount', searchParams.minAmount.toString());
      }
      
      if (searchParams?.maxAmount !== undefined && searchParams.maxAmount !== null) {
        params.append('maxAmount', searchParams.maxAmount.toString());
      }
      
      if (searchParams?.signingDateStart) {
        params.append('signingDateStart', searchParams.signingDateStart);
      }
      
      if (searchParams?.signingDateEnd) {
        params.append('signingDateEnd', searchParams.signingDateEnd);
      }
      
      if (searchParams?.customerId) {
        params.append('customer_id', searchParams.customerId.toString());
      }
      
      const queryString = params.toString();
      const url = queryString ? `/crm/contracts?${queryString}` : `/crm/contracts`;
      
      const response = await apiClient.get<Contract[]>(url);
      return response.data;
    } catch (error) {
      console.error('获取合同列表失败:', error);
      throw error;
    }
  },

  // 获取合同详情
  getContract: async (id: number): Promise<Contract> => {
    try {
      const response = await apiClient.get('/crm/contracts/' + id);
      
      if (response.data && typeof response.data === 'object') {
        if (response.data.code === 200 && response.data.data) {
          return response.data.data;
        } else if (response.data.id) {
          // 如果响应是纯合同对象格式
          return response.data;
        } else {
          const errorMessage = response.data.message || response.data.detail || '获取合同详情失败';
          throw new Error(errorMessage);
        }
      } else {
        throw new Error('无效的响应格式');
      }
    } catch (error) {
      console.error('获取合同详情失败:', error);
      if (error instanceof Error) {
        throw error;
      } else {
        throw new Error('获取合同详情失败');
      }
    }
  },

  // 创建合同
  createContract: async (contract: ContractCreate): Promise<Contract> => {
    try {
      const response = await apiClient.post('/crm/contracts', contract);
      
      if (response.data && typeof response.data === 'object') {
        if (response.data.code === 200 && response.data.data) {
          return response.data.data;
        } else if (response.data.id) {
          // 如果响应是纯合同对象格式
          return response.data;
        } else {
          const errorMessage = response.data.message || response.data.detail || '创建合同失败';
          throw new Error(errorMessage);
        }
      } else {
        throw new Error('无效的响应格式');
      }
    } catch (error) {
      console.error('创建合同失败:', error);
      if (error instanceof Error) {
        throw error;
      } else {
        throw new Error('创建合同失败');
      }
    }
  },


  // 创建带附件的合同
  createContractWithAttachments: async (data: CreateContractWithAttachmentsRequest): Promise<Contract> => {
    try {
      const response = await apiClient.post(
        '/crm/contracts/create-with-attachments', 
        data
      );
      
      // 检查响应格式并提取数据
      if (response.data && typeof response.data === 'object') {
        if (response.data.code === 200 && response.data.data) {
          // 标准API响应格式
          return response.data.data;
        } else if (response.data.id) {
          // 如果响应是纯合同对象格式（已经被映射过），直接返回
          return response.data;
        } else {
          const errorMessage = response.data.message || response.data.detail || '创建合同失败';
          throw new Error(errorMessage);
        }
      } else {
        throw new Error('无效的响应格式');
      }
    } catch (error) {
      console.error('创建带附件的合同失败:', error);
      if (error instanceof Error) {
        throw error;
      } else {
        throw new Error('创建带附件的合同失败');
      }
    }
  },
  
  // 更新合同
  updateContract: async (id: number, contract: ContractUpdate): Promise<Contract> => {
    try {
      const response = await apiClient.put('/crm/contracts/' + id, contract);
      
      if (response.data && typeof response.data === 'object') {
        if (response.data.code === 200 && response.data.data) {
          return response.data.data;
        } else if (response.data.id) {
          // 如果响应是纯合同对象格式
          return response.data;
        } else {
          const errorMessage = response.data.message || response.data.detail || '更新合同失败';
          throw new Error(errorMessage);
        }
      } else {
        throw new Error('无效的响应格式');
      }
    } catch (error) {
      console.error('更新合同失败:', error);
      if (error instanceof Error) {
        throw error;
      } else {
        throw new Error('更新合同失败');
      }
    }
  },

  // 删除合同
  deleteContract: async (id: number): Promise<void> => {
    try {
      const response = await apiClient.delete('/crm/contracts/' + id);
      
      // 检查响应是否包含预期的格式
      if (response.data && typeof response.data === 'object') {
        // 如果响应是标准API格式
        if (response.data.code !== undefined) {
          if (response.data.code !== 200) {
            throw new Error(response.data.message || '删除合同失败');
          }
        } else {
          // 如果响应不是标准格式，但请求成功，则认为删除成功
          // HTTP 200 状态码本身就意味着成功
        }
      }
      // 如果响应为空或没有数据，也认为成功（某些DELETE操作可能不返回内容）
    } catch (error) {
      console.error('删除合同失败:', error);
      // 如果是HTTP错误，尝试从中提取有用信息
      if (error instanceof Error) {
        throw error;
      } else {
        throw new Error('删除合同失败');
      }
    }
  },
  // 关联联系人到合同
  associateContactsWithContract: async (contractId: number, contactIds: number[]): Promise<any> => {
    const response = await apiClient.post(`/crm/contracts/${contractId}/contacts`, { contact_ids: contactIds });
    return response.data;
  },
  // 从合同移除联系人
  removeContactFromContract: async (contractId: number, contactIds: number[]): Promise<any> => {
    const response = await apiClient.delete(`/crm/contracts/${contractId}/contacts`, {
      data: { contact_ids: contactIds }
    });
    return response.data;
  },
  // 获取合同关联的联系人
  getContractContacts: async (contractId: number): Promise<any[]> => {
    const response = await apiClient.get(`/crm/contracts/${contractId}/contacts`);
    return response.data;
  },
  // 关联订单到合同
  associateOrdersWithContract: async (contractId: number, orderIds: number[]): Promise<any> => {
    const response = await apiClient.post(`/crm/contracts/${contractId}/orders`, { order_ids: orderIds });
    return response.data;
  },
  // 从合同移除订单
  removeOrderFromContract: async (contractId: number, orderIds: number[]): Promise<any> => {
    const response = await apiClient.delete(`/crm/contracts/${contractId}/orders`, {
      data: { order_ids: orderIds }
    });
    return response.data;
  },
  // 获取合同关联的订单
  getContractOrders: async (contractId: number): Promise<any[]> => {
    const response = await apiClient.get(`/crm/contracts/${contractId}/orders`);
    return response.data;
  },
  
  // 发起原生审批
  initiateNativeApproval: async (contractId: number): Promise<{ third_no: string; approval_url: string }> => {
    try {
      const response = await apiClient.post(`/crm/contracts/${contractId}/initiate-native-approval`);
      if (response.data && typeof response.data === 'object') {
        if (response.data.code === 200 && response.data.data) {
          return response.data.data;
        } else {
          const errorMessage = response.data.message || '发起审批失败';
          throw new Error(errorMessage);
        }
      } else {
        throw new Error('无效的响应格式');
      }
    } catch (error) {
      console.error('发起原生审批失败:', error);
      throw error;
    }
  }
};
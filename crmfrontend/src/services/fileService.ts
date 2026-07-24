// 文件服务 - 用于处理临时文件上传
import apiClient from './api';

export interface TempFileUploadResult {
  tempFileId: number;
  sessionId: string;
  storagePath: string;
  originalName: string;
  size: number;
  contentType: string;
  storageType: string;
}

export interface UploadTempFileParams {
  file: File;
  sessionId?: string;
  businessType?: string;
  businessId?: string;
  operationType?: string;
}

export const fileService = {
  // 上传临时文件
  uploadTempFile: async (params: UploadTempFileParams): Promise<TempFileUploadResult> => {
    try {
      const formData = new FormData();
      formData.append('file', params.file);
      
      if (params.sessionId) {
        formData.append('session_id', params.sessionId);
      }
      
      if (params.businessType) {
        formData.append('business_type', params.businessType);
      }
      
      if (params.businessId) {
        formData.append('business_id', params.businessId);
      }
      
      if (params.operationType) {
        formData.append('operation_type', params.operationType);
      }

      const response = await apiClient.post<{ code: number; message: string; data: TempFileUploadResult }>(
        '/crm/files/upload-temp',
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      
      return response.data.data;
    } catch (error) {
      console.error('上传临时文件失败:', error);
      throw error;
    }
  },
  
  // 删除临时文件
  deleteTempFile: async (tempFileId: number, sessionId: string): Promise<boolean> => {
    try {
      const response = await apiClient.delete<{ code: number; message: string }>(
        `/crm/files/temp/${tempFileId}`,
        {
          data: { session_id: sessionId }
        }
      );
      
      return response.data.code === 200;
    } catch (error) {
      console.error('删除临时文件失败:', error);
      throw error;
    }
  }
};
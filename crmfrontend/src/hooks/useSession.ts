// 会话管理Hook
import { useState } from 'react';

interface SessionInfo {
  sessionId: string | null;
  userId: string | null;
  businessType: string | null;
  businessId: string | null;
  operationType: string | null;
}

export const useSession = (initialBusinessType: string = 'contract') => {
  const [sessionInfo, setSessionInfo] = useState<SessionInfo>({
    sessionId: null,
    userId: null,
    businessType: initialBusinessType,
    businessId: null,
    operationType: 'create'
  });
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // 创建新会话
  const createSession = async (
    businessType: string = initialBusinessType,
    businessId: string | null = null,
    operationType: string = 'create'
  ) => {
    setIsLoading(true);
    setError(null);
    
    try {
      // 在实际实现中，这里可能需要调用后端API创建会话
      // 目前我们先用随机ID模拟
      const newSessionId = 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
      
      setSessionInfo({
        sessionId: newSessionId,
        userId: null, // 实际应用中应从认证信息获取
        businessType,
        businessId,
        operationType
      });
      
      return newSessionId;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '创建会话失败';
      setError(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };
  
  // 验证会话有效性
  const validateSession = async (_sessionId: string) => {
    // 在实际实现中，这里需要调用后端API验证会话
    // 目前我们假设会话始终有效
    return true;
  };
  
  // 清理会话
  const clearSession = () => {
    setSessionInfo({
      sessionId: null,
      userId: null,
      businessType: initialBusinessType,
      businessId: null,
      operationType: 'create'
    });
  };
  
  return {
    sessionInfo,
    isLoading,
    error,
    createSession,
    validateSession,
    clearSession
  };
};
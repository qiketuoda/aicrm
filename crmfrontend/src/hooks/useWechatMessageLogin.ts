// d:\官网\CRM系统\crmfrontend\src\hooks\useWechatMessageLogin.ts
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import apiClient from '@/services/api';

interface WechatMessageLoginResponse {
  access_token?: string;
  token_type?: string;
  followup_id?: number;
}

export function useWechatMessageLogin() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    const token = searchParams.get('token');
    
    if (token) {
      processToken(token);
    }
  }, [searchParams]);

  const processToken = async (token: string) => {
    setIsProcessing(true);
    
    try {
      const response = await apiClient.post<WechatMessageLoginResponse>('/auth/wechat-message-login', {
        token: token
      });
      
      const data = response.data;
      
      // 如果是 localStorage 方式，保存 token
      if (data.access_token && data.access_token !== '') {
        localStorage.setItem('access_token', data.access_token);
      }
      
      // 清除 URL 中的 token 参数
      const newUrl = new URL(window.location.href);
      newUrl.searchParams.delete('token');
      window.history.replaceState({}, '', newUrl.toString());
      
      // 如果有 followup_id，跳转到对应的跟进记录详情页
      if (data.followup_id) {
        navigate(`/crm/followups/${data.followup_id}`, { replace: true });
      } else {
        // 否则跳转到首页
        navigate('/', { replace: true });
      }
    } catch (error) {
      console.error('企微消息 Token 登录失败:', error);
      // 登录失败，清除 token 参数，跳转到登录页
      const newUrl = new URL(window.location.href);
      newUrl.searchParams.delete('token');
      window.history.replaceState({}, '', newUrl.toString());
      navigate('/login', { replace: true });
    } finally {
      setIsProcessing(false);
    }
  };

  return { isProcessing };
}
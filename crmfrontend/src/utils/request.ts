import axios, { AxiosInstance,  InternalAxiosRequestConfig } from 'axios';
import { message } from 'antd';

export const BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

// 创建axios实例
const service: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
  withCredentials: true,  // 启用cookies发送
});


// 请求拦截器
service.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // HttpOnly Cookie方式，浏览器会自动发送认证cookie
    return config;
  },
  (error) => {
    console.error('Request Error:', error);
    return Promise.reject(error);
  }
);

// 响应拦截器
service.interceptors.response.use(
  (response) => {
    const res = response.data;
    return res;
  },
  (error) => {
    console.error('Response Error:', error);
    
    if (error.response?.status === 401) {
      // 认证失败，跳转到登录页
      window.location.href = '/login';
    } else if (error.response?.data?.message) {
      message.error(error.response.data.message);
    } else {
      message.error('网络错误，请稍后再试');
    }
    
    return Promise.reject(error);
  }
);

// 通用请求方法
export const request = service;

// 专门用于SSE请求的方法
export const createSSEConnection = (url: string, token?: string) => {
  // 对于HttpOnly Cookie认证，直接使用URL，EventSource会自动发送cookies
  const fullUrl = `${BASE_URL}/api/v1/crm${url}`;
  return new EventSource(fullUrl, { withCredentials: true });
};
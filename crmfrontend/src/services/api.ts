import axios, { AxiosInstance, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import config from '@/utils/config';
import { 
  autoMapFrontendToBackend, 
  autoMapBackendToFrontend ,
  determineDataType ,
  mapStatusField,
  reverseMapStatusField
} from '@/utils/mapping';


// 扩展axios 请求配置类型以包含authMethod
export interface AuthAwareAxiosRequestConfig extends InternalAxiosRequestConfig {
  authMethod?: string;
}

// 创建axios实例
const apiClient: AxiosInstance = axios.create({
  baseURL: config.apiBaseUrl,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true // 允许携带cookie
});

// 添加静态属性来存储最近的总数
(apiClient as any).__lastTotalCount = 0;

// 添加获取最近总数的方法
(apiClient as any).getLastTotalCount = () => {
  return (apiClient as any).__lastTotalCount || 0;
};



// 请求拦截器
apiClient.interceptors.request.use(
  (config: AuthAwareAxiosRequestConfig) => {

    // console.log('=== 请求拦截器开始 ===');
    // console.log('Request URL:', config.url);
    // console.log('Request method:', config.method);
    // console.log('Request headers:', config.headers);
    // console.log('Request data before processing:', config.data);

    // 根据认证方式处理
    if (config.data && config.url) {
  // 跳过FormData类型的数据处理，因为它用于文件上传
  if (!(config.data instanceof FormData)) {
    const dataType = determineDataType(config.url, config.method || '');
    if (dataType) {
      // 特殊处理关联联系人和合同、订单的请求
      const isAssociateContactsUrl = /\/(opportunities|follow-ups|contracts)\/\d+\/contacts$/.test(config.url);
      const isAssociateContractsUrl = /\/opportunities\/\d+\/contracts$/.test(config.url);
      const isAssociateOrdersUrl = /\/contracts\/\d+\/orders$/.test(config.url);
      
      if (isAssociateContactsUrl || isAssociateContractsUrl || isAssociateOrdersUrl) {
        // 对于关联联系人和合同、订单的请求，不进行字段映射，直接使用原始数据
      } else {
        config.data = autoMapFrontendToBackend(config.data, dataType);
        
        // 处理多种状态字段
        ['status', 'isActive', 'isPublic'].forEach(fieldName => {
          if (config.data[fieldName] !== undefined) {
            config.data[fieldName] = mapStatusField(config.data[fieldName], dataType, fieldName);
          }
        });
      }
    }
  }
}

    // console.log('Final request config:', {
    //   url: config.url,
    //   method: config.method,
    //   headers: config.headers,
    //   data: config.data
    // });
    // console.log('=== 请求拦截器结束 ===');

    return config;
  },
  (error) => {
    // console.error('=== 请求拦截器错误 ===');
    // console.error('Error:', error);
    return Promise.reject(error);
  }
);

// 响应拦截器
apiClient.interceptors.response.use(
  (response: AxiosResponse) => {

    // console.log('=== 响应拦截器开始 ===');
    // console.log('Response URL:', response.config.url);
    // console.log('Response status:', response.status);
    // console.log('Response data before processing:', response.data);
    // console.log('Response config responseType:', response.config.responseType);

    // 从响应头中获取总数并存储
    const totalCount = response.headers['x-total-count'];
    if (totalCount) {
      (apiClient as any).__lastTotalCount = parseInt(totalCount);
    } else {
      (apiClient as any).__lastTotalCount = 0;
    }

    // 对于blob类型的响应，直接返回，不进行处理
    if (response.config.responseType === 'blob') {
      // console.log('Blob response detected, skipping processing');
      return response;
    }

    // 根据认证方式处理
    if (config.authMethod === 'localstorage') {
      // 检查是否有新的CSRF token
      const newCsrfToken = response.headers['x-csrf-token'];
      if (newCsrfToken) {
        localStorage.setItem('csrf_token', newCsrfToken);
      }
    }
    // cookie方式不需要特别处理CSRF token，由浏览器自动管理

    // 自动映射响应数据
    const url = response.config.url || '';
    const method = response.config.method || '';
    const dataType = determineDataType(url, method);

    // console.log('Response data type determined:', dataType);

    if (response.data && dataType) {
      // 检查是否是标准API响应格式
      const isStandardApiResponse = response.data.code !== undefined && response.data.data !== undefined;
      const dataToMap = isStandardApiResponse ? response.data.data : response.data;
      
      // console.log('Original response data before mapping:', response.data);
      const mappedData = autoMapBackendToFrontend(dataToMap, dataType);
      
      // 如果是标准API响应格式，保留原始结构，只映射data字段
      if (isStandardApiResponse) {
        response.data.data = mappedData;
      } else {
        response.data = mappedData;
      }
      
      // console.log('Response data after mapping:', response.data);

      // 处理多种状态字段
      const targetData = isStandardApiResponse ? response.data.data : response.data;
      ['status', 'isActive', 'isPublic'].forEach(fieldName => {
        if (targetData[fieldName] !== undefined) {
          // console.log(`Processing response status field ${fieldName}:`, targetData[fieldName]);
          targetData[fieldName] = reverseMapStatusField(targetData[fieldName], dataType, fieldName);
        }
      });

  // 处理列表数据
  if (response.data.results && Array.isArray(response.data.results)) {
    // 处理包含results字段的情况
    response.data.results = response.data.results.map((item: any) => {
      ['status', 'isActive', 'isPublic'].forEach(fieldName => {
        if (item[fieldName] !== undefined) {
          item[fieldName] = reverseMapStatusField(item[fieldName], dataType, fieldName);
        }
      });
      return item;
    });
  } 
  }

    // console.log('Final response data:', response.data);
    // console.log('=== 响应拦截器结束 ===');

    return response;
  },
  (error) => {

    // console.error('=== 响应拦截器错误 ===');
    // console.error('Error config:', error.config);
    // console.error('Error response:', error.response);
    console.error('Error message:', error.message);

    if (error.response?.status === 401) {
      // 认证失败处理
      if (config.authMethod === 'localstorage') {
        // localStorage方式清除本地存储
        localStorage.removeItem('access_token');
        localStorage.removeItem('csrf_token');
      }
      // cookie方式由服务端处理cookie清除
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default apiClient;
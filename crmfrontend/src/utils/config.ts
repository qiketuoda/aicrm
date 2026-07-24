// 应用配置管理
export interface AppConfig {
  authMethod: string,
  enableWechatWorkLogin: boolean;
  enableDingtalkLogin: boolean;
  appName: string;
  apiBaseUrl: string;
  // 企业微信登录方式：'iframe' 或 'js-sdk'
  wechatWorkLoginMode: 'iframe' | 'js-sdk';
  // 企微审批模板ID
  wechatWorkApprovalTemplateId: string;
  // 是否从后端获取配置（true: 从后端获取，false: 不从后端获取）
  fetchConfigFromBackend: boolean;
  // 是否使用演示数据（true: 使用演示数据，false: 使用真实接口）
  useDemoData: boolean;
  // 演示数据模式：'static' - 静态演示数据，'mock' - 模拟接口数据
  demoDataMode: 'static' | 'mock';
  // 客户菜单配置
  customerMenuConfig: {
    showAllCustomersMenu: boolean;
    showIndividualCustomerMenu: boolean;
    showCompanyCustomerMenu: boolean;
    autoExpandCustomerMenu: boolean;
  };
  // 批量导入字段映射
  batchImportFieldMap: Record<string, string>;
}

// 默认配置
let config: AppConfig = {
  authMethod: 'cookie',
  enableWechatWorkLogin: true,
  enableDingtalkLogin: false,
  appName: 'CRM系统',
  apiBaseUrl: 'http://localhost:8003/api/v1',
  wechatWorkLoginMode: 'iframe',
  // 企微审批模板ID
  wechatWorkApprovalTemplateId: '',
  // 是否从后端获取配置（true: 从后端获取，false: 不从后端获取）
  fetchConfigFromBackend: false,
  useDemoData: false,
  demoDataMode: 'mock',
  customerMenuConfig: {
    showAllCustomersMenu: false,
    showIndividualCustomerMenu: false,
    showCompanyCustomerMenu: true,
    autoExpandCustomerMenu: false
  },
  // 批量导入字段映射
  batchImportFieldMap: {
    '客户名称（官方全称）*': 'customerName',
    '客户类型*': 'customerType',
    '客户子类型': 'customerSubtype',
    '客情状态': 'relationshipStatus',
    '整体规模': 'totalSize',
    '高三人数规模': 'seniorStudentSize',
    '客户地址*': 'address',
    '业务负责人*': 'assignedTo',
    '备注': 'notes'
  }
};

// 配置来源跟踪
let configSource: 'default' | 'env' | 'runtime' = 'default';
// 添加获取配置来源的函数
export const getConfigSource = (): 'default' | 'env' | 'runtime' => {
  return configSource;
};

// 从环境变量获取配置（优先级低于运行时配置，高于默认配置）
const envConfig: AppConfig = {
  authMethod: import.meta.env.VITE_AUTH_METHOD || 'cookie',
  enableWechatWorkLogin: import.meta.env.VITE_ENABLE_WECHAT_WORK_LOGIN === 'true',
  enableDingtalkLogin: import.meta.env.VITE_ENABLE_DINGTALK_LOGIN === 'true',
  appName: import.meta.env.VITE_APP_NAME || 'CRM系统',
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8003/api/v1',
  wechatWorkLoginMode: (import.meta.env.VITE_WECHAT_WORK_LOGIN_MODE as 'iframe' | 'js-sdk') || 'iframe',
  // 企微审批模板ID
  wechatWorkApprovalTemplateId: import.meta.env.VITE_WECHAT_WORK_APPROVAL_TEMPLATE_ID || '',
  fetchConfigFromBackend: import.meta.env.VITE_FETCH_CONFIG_FROM_BACKEND === 'true',
  useDemoData: import.meta.env.VITE_USE_DEMO_DATA === 'true',
  demoDataMode: (import.meta.env.VITE_DEMO_DATA_MODE as 'static' | 'mock') || 'static',
  customerMenuConfig: {
    showAllCustomersMenu: import.meta.env.VITE_SHOW_ALL_CUSTOMERS_MENU === 'true',
    showIndividualCustomerMenu: import.meta.env.VITE_SHOW_INDIVIDUAL_CUSTOMER_MENU === 'true',
    showCompanyCustomerMenu: import.meta.env.VITE_SHOW_COMPANY_CUSTOMER_MENU === 'true',
    autoExpandCustomerMenu: import.meta.env.VITE_AUTO_EXPAND_CUSTOMER_MENU === 'true'
  },
   // 批量导入字段映射（从环境变量读取，如果不存在则使用默认配置）
  batchImportFieldMap: import.meta.env.VITE_BATCH_IMPORT_FIELD_MAP 
    ? JSON.parse(import.meta.env.VITE_BATCH_IMPORT_FIELD_MAP)
    : {
        '客户名称（官方全称）*': 'customerName',
        '客户类型*': 'customerType',
        '客户子类型': 'customerSubtype',
        '客情状态': 'relationshipStatus',
        '整体规模': 'totalSize',
        '高三人数规模': 'seniorStudentSize',
        '客户地址*': 'address',
        '业务负责人*': 'assignedTo',
        '备注': 'notes'
      }
};

// 应用环境变量配置
config = { ...config, ...envConfig };
configSource = 'env';

// 立即从运行时配置加载（如果存在）- 最高优先级
if (typeof window !== 'undefined' && (window as any).APP_CONFIG) {
  const runtimeConfig = (window as any).APP_CONFIG;
  config = {
    ...config,
    authMethod: runtimeConfig.VITE_AUTH_METHOD ?? config.authMethod,
    enableWechatWorkLogin: runtimeConfig.VITE_ENABLE_WECHAT_WORK_LOGIN ?? config.enableWechatWorkLogin,
    enableDingtalkLogin: runtimeConfig.VITE_ENABLE_DINGTALK_LOGIN ?? config.enableDingtalkLogin,
    appName: runtimeConfig.VITE_APP_NAME ?? config.appName,
    apiBaseUrl: runtimeConfig.VITE_API_BASE_URL ?? config.apiBaseUrl,
    wechatWorkLoginMode: runtimeConfig.VITE_WECHAT_WORK_LOGIN_MODE ?? config.wechatWorkLoginMode,
    // 企微审批模板ID
    wechatWorkApprovalTemplateId: runtimeConfig.VITE_WECHAT_WORK_APPROVAL_TEMPLATE_ID ?? config.wechatWorkApprovalTemplateId,
    useDemoData: runtimeConfig.VITE_USE_DEMO_DATA ?? config.useDemoData,
    fetchConfigFromBackend: runtimeConfig.VITE_FETCH_CONFIG_FROM_BACKEND ?? config.fetchConfigFromBackend,
    demoDataMode: runtimeConfig.VITE_DEMO_DATA_MODE ?? config.demoDataMode,
    customerMenuConfig: {
      showAllCustomersMenu: runtimeConfig.VITE_CUSTOMER_MENU_CONFIG?.showAllCustomersMenu ?? config.customerMenuConfig.showAllCustomersMenu,
      showIndividualCustomerMenu: runtimeConfig.VITE_CUSTOMER_MENU_CONFIG?.showIndividualCustomerMenu ?? config.customerMenuConfig.showIndividualCustomerMenu,
      showCompanyCustomerMenu: runtimeConfig.VITE_CUSTOMER_MENU_CONFIG?.showCompanyCustomerMenu ?? config.customerMenuConfig.showCompanyCustomerMenu,
      autoExpandCustomerMenu: runtimeConfig.VITE_CUSTOMER_MENU_CONFIG?.autoExpandCustomerMenu ?? config.customerMenuConfig.autoExpandCustomerMenu
    }
  };
  configSource = 'runtime';
}

// 存储公钥
let publicKey: string;

// 获取公钥
const fetchPublicKey = async (): Promise<string> => {
  if (publicKey) {
    return publicKey;
  }

  try {
    // 从环境变量获取公钥
    const envPublicKey = import.meta.env.VITE_FRONTEND_PUBLIC_KEY;
    if (envPublicKey) {
      publicKey = envPublicKey;
      return publicKey;
    }

    // 从后端获取公钥
    const response = await fetch(`${config.apiBaseUrl}/admin/frontend-config/public-key`);
    if (response.ok) {
      const result = await response.json();
      publicKey = result.public_key;
      return publicKey!;
    } else {
      throw new Error('Failed to fetch public key');
    }
  } catch (error) {
    console.error('获取公钥失败:', error);
    throw error;
  }
};

// 验证签名
const verifySignature = async (data: string, signature: string, publicKeyPem: string): Promise<boolean> => {
  try {
    // 将PEM格式的公钥转换为CryptoKey对象
    const binaryDerString = atob(publicKeyPem
      .replace('-----BEGIN PUBLIC KEY-----', '')
      .replace('-----END PUBLIC KEY-----', '')
      .replace(/\s/g, ''));
    
    const binaryDer = new Uint8Array(binaryDerString.length);
    for (let i = 0; i < binaryDerString.length; i++) {
      binaryDer[i] = binaryDerString.charCodeAt(i);
    }

    const cryptoKey = await crypto.subtle.importKey(
      'spki',
      binaryDer.buffer,
      {
        name: 'RSASSA-PKCS1-v1_5',
        hash: { name: 'SHA-256' }
      },
      false,
      ['verify']
    );

    // 验证签名
    const signatureBuffer = new Uint8Array(atob(signature).split('').map(c => c.charCodeAt(0)));
    const dataBuffer = new TextEncoder().encode(data);
    
    return await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      signatureBuffer,
      dataBuffer
    );
  } catch (error) {
    console.error('签名验证失败:', error);
    return false;
  }
};

// 从后端获取配置
export const loadAppConfig = async (): Promise<void> => {
  try {
    // 只有在启用了从后端获取配置并且不是演示模式下才尝试从后端获取配置
    // 注意：fetchConfigFromBackend 的值已经根据优先级设置好了
    if (config.fetchConfigFromBackend && !config.useDemoData) {
      // 获取公钥
      const publicKeyPem = await fetchPublicKey();
      
      // 准备请求数据
      const timestamp = Math.floor(Date.now() / 1000);
      
      // 发送请求获取签名的配置
      const response = await fetch(`${config.apiBaseUrl}/admin/frontend-config/signed`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ timestamp })
      });

      if (response.ok) {
        const result = await response.json();
        const serverConfig = result.config;
        const serverTimestamp = result.timestamp;
        const signature = result.signature;
        
        // 验证签名
        const configJson = JSON.stringify(serverConfig, Object.keys(serverConfig).sort());
        const dataToVerify = `${configJson}${serverTimestamp}`;
        const isValid = await verifySignature(dataToVerify, signature, publicKeyPem);
        
        if (isValid) {
          // 映射后端配置到前端配置
          const mappedConfig: Partial<AppConfig> = {};
          
          if (serverConfig.PROJECT_NAME !== undefined) {
            mappedConfig.appName = serverConfig.PROJECT_NAME;
          }
          
          if (serverConfig.ENABLE_WECHAT_WORK_LOGIN !== undefined) {
            mappedConfig.enableWechatWorkLogin = serverConfig.ENABLE_WECHAT_WORK_LOGIN === 'True' || 
                                                serverConfig.ENABLE_WECHAT_WORK_LOGIN === true;
          }
          
          if (serverConfig.ENABLE_DINGTALK_LOGIN !== undefined) {
            mappedConfig.enableDingtalkLogin = serverConfig.ENABLE_DINGTALK_LOGIN === 'True' || 
                                              serverConfig.ENABLE_DINGTALK_LOGIN === true;
          }
          
          // 合并配置（最低优先级）
          config = {
            ...config,
            ...mappedConfig
          };
        } else {
          console.warn('配置签名验证失败，使用已有配置');
        }
      } else {
        console.warn('获取签名配置失败，回退到公开配置');
        // 回退到公开接口
        const publicResponse = await fetch(`${config.apiBaseUrl}/admin/frontend-config/public`);
        if (publicResponse.ok) {
          const result = await publicResponse.json();
          const serverConfig = result.config;
          
          // 映射后端配置到前端配置
          const mappedConfig: Partial<AppConfig> = {};
          
          if (serverConfig.PROJECT_NAME !== undefined) {
            mappedConfig.appName = serverConfig.PROJECT_NAME;
          }
          
          if (serverConfig.ENABLE_WECHAT_WORK_LOGIN !== undefined) {
            mappedConfig.enableWechatWorkLogin = serverConfig.ENABLE_WECHAT_WORK_LOGIN === 'True' || 
                                                serverConfig.ENABLE_WECHAT_WORK_LOGIN === true;
          }
          
          if (serverConfig.ENABLE_DINGTALK_LOGIN !== undefined) {
            mappedConfig.enableDingtalkLogin = serverConfig.ENABLE_DINGTALK_LOGIN === 'True' || 
                                              serverConfig.ENABLE_DINGTALK_LOGIN === true;
          }
          
          // 合并配置（最低优先级）
          config = {
            ...config,
            ...mappedConfig
          };
        }
      }
    }
  } catch (error) {
    console.warn('Failed to load server config, using existing config', error);
  }
};

// 辅助函数：检查是否使用演示数据
export const isDemoMode = (): boolean => {
  return config.useDemoData;
};

// 辅助函数：获取演示数据模式
export const getDemoDataMode = (): 'static' | 'mock' => {
  return config.demoDataMode;
};

// 辅助函数：根据模式获取数据源类型
export const getDataSourceType = (): 'demo' | 'api' => {
  return config.useDemoData ? 'demo' : 'api';
};

// 辅助函数：动态获取 API 基础 URL（演示模式下返回空字符串）
export const getApiBaseUrl = (): string => {
  return config.useDemoData ? '' : config.apiBaseUrl;
};

export default config;
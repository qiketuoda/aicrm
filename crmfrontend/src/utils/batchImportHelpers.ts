// # 辅助函数
// 用于生成客户模板CSV文件的函数功能
// # 辅助函数
// 用于生成客户模板CSV文件的函数功能
import { bulkImportConfigService } from '@/services/bulkImportConfigService';

// 缓存配置以避免重复请求
let cachedConfig: Record<string, string[]> | null = null;
let lastFetchTime: number | null = null;
const CACHE_DURATION = 5 * 60 * 1000; // 5分钟缓存

const getTemplateFieldsConfig = async (): Promise<Record<string, string[]>> => {
  const now = Date.now();
  
  // 检查缓存是否有效
  if (cachedConfig && lastFetchTime && (now - lastFetchTime < CACHE_DURATION)) {
    return cachedConfig;
  }
  
  try {
    // 从后端获取最新配置
    const config = await bulkImportConfigService.getTemplateFieldsConfig();
    cachedConfig = config;
    lastFetchTime = now;
    return config;
  } catch (error) {
    console.warn('无法获取后端配置，使用默认配置:', error);
    // 如果无法获取后端配置，使用默认配置
    return {
      customer: [
        '客户名称（官方全称）',
        '客户类型',
        '客户子类型',
        '客情状态',
        '高三人数规模',
        '整体规模',
        '客户地址',
        '业务负责人'
      ],
      contact: [
        '姓名',
        '邮箱',
        '手机',
        '电话',
        '职位',
        '部门',
        '生日',
        '备注',
        '客户ID',
        '是否主要联系人'
      ],
      followUp: [
        '联系人ID',
        '联系人名称',
        '联系人邮箱',
        '联系人手机',
        '联系人职位',
        '联系人部门',
        '联系人生日',
        '联系人备注',
        '客户ID',
        '是否主要联系人'
      ],
      publicCustomer: [
        '客户名称（官方全称）',
        '客户类型',
        '客户子类型',
        '客情状态',
        '高三人数规模',
        '客户地址',
        '业务负责人'
      ],
      order: [
        '订单编号',
        '订单名称',
        '订单描述',
        '订单金额',
        '货币',
        '创建日期',
        '预计发货日期',
        '实际发货日期',
        '客户ID',
        '联系人ID',
        '负责人ID',
        '状态'
      ],
      contract: [
        '合同编号',
        '合同名称',
        '合同描述',
        '合同金额',
        '货币',
        '签约日期',
        '生效日期',
        '到期日期',
        '客户ID',
        '商机ID',
        '联系人ID',
        '负责人ID',
        '状态',
        '微信审批ID',
        '电子签名提供商',
        '电子签名合同ID'
      ],
      product: [
        '产品编码',
        '产品名称',
        '产品描述',
        '类别',
        '品牌',
        '型号',
        '单价',
        '货币',
        '库存数量',
        '最小库存量',
        '状态',
        '负责人ID'
      ],
      opportunity: [
        '商机名称',
        '商机描述',
        '金额',
        '货币',
        '创建日期',
        '预计关闭日期',
        '实际关闭日期',
        '客户ID',
        '联系人ID',
        '负责人ID',
        '状态'
      ],
      invoice: [
        '发票编号',
        '发票名称',
        '发票类型',
        '发票描述',
        '发票金额',
        '货币',
        '发票日期',
        '客户ID',
        '联系人ID',
        '负责人ID',
        '状态'
      ],
      user: [
        '用户名',
        '全名',
        '邮箱',
        '手机号',
        '是否激活',
        '用户类型',
        '是否超级管理员',
        '部门',
        '职位',
        '企业微信ID',
        '钉钉ID'
      ]
    };
  }
};

export const generateUserTemplate = async (): Promise<string> => {
  try {
    const config = await getTemplateFieldsConfig();
    const headers = config.user || [
      '用户名',
      '全名',
      '邮箱',
      '手机号',
      '是否激活',
      '用户类型',
      '是否超级管理员',
      '部门',
      '职位',
      '企业微信ID',
      '钉钉ID'
    ];
    
    // 生成CSV内容
    const csvContent = headers.join(',') + '\n';
    return csvContent;
  } catch (error) {
    console.warn('生成用户模板失败，使用默认模板:', error);
    // 默认模板
    const headers = [
      '用户名',
      '全名',
      '邮箱',
      '手机号',
      '是否激活',
      '用户类型',
      '是否超级管理员',
      '部门',
      '职位',
      '企业微信ID',
      '钉钉ID'
    ];
    
    return headers.join(',') + '\n';
  }
};

export const generateCustomerTemplate = (): string => {
  const headers = [
    '客户名称（官方全称）',
    '客户类型',
    '客户子类型',
    '客情状态',
    '高三人数规模',
    '整体规模',
    '客户地址',
    '业务负责人'
  ];

  // 构造 CSV 内容
  return headers.join(',') + '\n';
};

// 用于生成联系人模板CSV文件的函数功能
export const generateContactTemplate = (): string => {
  const headers = [
    '姓名',
    '邮箱',
    '手机',
    '电话',
    '职位',
    '部门',
    '生日',
    '备注',
    '客户ID',
    '是否主要联系人'
  ];

  // 构造 CSV 内容
  return headers.join(',') + '\n';
};

// 用于生成合同模板CSV文件的函数功能
export const generateContractTemplate = (): string => {
  const headers = [
    '合同编号',
    '合同名称',
    '合同描述',
    '合同金额',
    '货币',
    '签约日期',
    '生效日期',
    '到期日期',
    '客户ID',
    '商机ID',
    '联系人ID',
    '负责人ID',
    '状态',
    '微信审批ID',
    '电子签名提供商',
    '电子签名合同ID'
  ];

  // 构造 CSV 内容
  return headers.join(',') + '\n';
};

// 用于生成发票模板CSV文件的函数功能
export const generateInvoiceTemplate = (): string => {
  const headers = [
    '发票编号',
    '发票名称',
    '发票类型',
    '发票描述',
    '发票金额',
    '货币',
    '发票日期',
    '客户ID',
    '联系人ID',
    '负责人ID',
    '状态'
  ];

  // 构造 CSV 内容
  return headers.join(',') + '\n';
};

// 用于生成产品模板CSV文件的函数功能
export const generateProductTemplate = (): string => {
  const headers = [
    '产品编码',
    '产品名称',
    '产品描述',
    '类别',
    '品牌',
    '型号',
    '单价',
    '货币',
    '库存数量',
    '最小库存量',
    '状态',
    '负责人ID'
  ];

  // 构造 CSV 内容
  return headers.join(',') + '\n';
};

// 用于生成商机模板CSV文件的函数功能
export const generateOpportunityTemplate = (): string => {
    const headers = [
      '商机名称',
      '商机描述',
      '金额',
      '货币',
      '创建日期',
      '预计关闭日期',
      '实际关闭日期',
      '客户ID',
      '联系人ID',
      '负责人ID',
      '状态'
    ];
    return headers.join(',') + '\n';
    };


  //跟进记录的csv生成函数
  export const generateFollowUpTemplate = (): string => {
    const headers = [
      '联系人ID',
      '联系人名称',
      '联系人邮箱',
      '联系人手机',
      '联系人职位',
      '联系人部门',
      '联系人生日',
      '联系人备注',
      '客户ID',
      '是否主要联系人'
    ];

    // 构造 CSV 内容
    return headers.join(',') + '\n';
  };
  
  //公海客户的csv生成函数
  export const generatePublicCustomerTemplate = (): string => {
    const headers = [
      '客户名称（官方全称）',
      '客户类型',
      '客户子类型',
      '客情状态',
      '高三人数规模',
      '客户地址',
      '业务负责人'
    ];

    // 构造 CSV 内容
    return headers.join(',') + '\n';
  };


  //订单的csv生成函数
  export const generateOrderTemplate = (): string => {
    const headers = [
      '订单编号',
      '订单名称',
      '订单描述',
      '订单金额',
      '货币',
      '创建日期',
      '预计发货日期',
      '实际发货日期',
      '客户ID',
      '联系人ID',
      '负责人ID',
      '状态'
    ];

    // 构造 CSV 内容
    return headers.join(',') + '\n';
  };


  
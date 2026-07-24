// 更新文件：d:\官网\CRM系统\crmfrontend\src\utils\wechatApproval.ts
/**
 * 企微自建应用审批工具 - 使用新版 @wecom/jssdk
 * 参考文档：
 * - https://developer.work.weixin.qq.com/document/path/90514
 * - https://developer.work.weixin.qq.com/document/path/97202
 */

import * as ww from '@wecom/jssdk';
import { OAType, OaExtDataType } from '@wecom/jssdk';
import apiClient from '@/services/api';
import config from '@/utils/config';

// 企微JS-SDK是否已注册
let isSdkRegistered = false;

/**
 * 判断是否在企业微信环境中
 */
export const isInWechatWork = (): boolean => {
  if (typeof window === 'undefined') {
    return false;
  }
  
  const ua = navigator.userAgent.toLowerCase();
  
  // 多种检测方式，确保准确性
  const hasWwObject = !!(window as any).ww;
  const hasWeworkUa = ua.includes('wxwork') || ua.includes('wechatwork');
  
  return hasWwObject || hasWeworkUa;
};

/**
 * 注册企微JS-SDK（应用身份注册）
 * 参考文档：https://developer.work.weixin.qq.com/document/path/90514
 */
export const registerWechatSdk = async (): Promise<boolean> => {
  console.log('📱 开始注册企微JS-SDK...');
  
  if (!isInWechatWork()) {
    console.error('❌ 不在企微环境中');
    return false;
  }

  if (isSdkRegistered) {
    console.log('✅ SDK已注册，直接返回');
    return true;
  }

  try {
    // 获取当前页面URL
    const currentUrl = window.location.href.split('#')[0];
    console.log('📍 当前URL:', currentUrl);

    // 先获取一次配置，拿到 corpId 和 agentId
    console.log('🔑 获取基础配置...');
    const baseResponse = await apiClient.get(`${config.apiBaseUrl}/auth/wechat/js-sdk-config`, {
      params: {
        url: currentUrl,
        use_agent_ticket: false
      }
    });

    if (baseResponse.data.code !== 0) {
      throw new Error(baseResponse.data.message || '获取配置失败');
    }

    const baseConfig = baseResponse.data.data;
    console.log('🔧 基础配置:', {
      corpId: baseConfig.appId,
      agentId: baseConfig.agentId
    });

    // 应用身份注册
    // 参考文档：https://developer.work.weixin.qq.com/document/path/90514
    console.log('🔑 开始应用身份注册...');
    await ww.register({
      corpId: baseConfig.appId,
      agentId: baseConfig.agentId,
      jsApiList: ['thirdPartyOpenPage'],
      
      // 企业级签名回调
      getConfigSignature: async (url: string) => {
        console.log('📝 获取企业级签名，URL:', url);
        const res = await apiClient.get(`${config.apiBaseUrl}/auth/wechat/js-sdk-config`, {
          params: { url, use_agent_ticket: false }
        });
        if (res.data.code === 0) {
          console.log('✅ 企业级签名获取成功');
          return {
            timestamp: res.data.data.timestamp,
            nonceStr: res.data.data.nonceStr,
            signature: res.data.data.signature
          };
        }
        throw new Error('获取企业级签名失败');
      },
      
      // 应用级签名回调
      getAgentConfigSignature: async (url: string) => {
        console.log('📝 获取应用级签名，URL:', url);
        const res = await apiClient.get(`${config.apiBaseUrl}/auth/wechat/js-sdk-config`, {
          params: { url, use_agent_ticket: true }
        });
        if (res.data.code === 0) {
          console.log('✅ 应用级签名获取成功');
          return {
            timestamp: res.data.data.timestamp,
            nonceStr: res.data.data.nonceStr,
            signature: res.data.data.signature
          };
        }
        throw new Error('获取应用级签名失败');
      }
    });

    isSdkRegistered = true;
    console.log('🎉 企微JS-SDK注册成功！');
    return true;
  } catch (error) {
    console.error('❌ 企微JS-SDK注册失败:', error);
    isSdkRegistered = false;
    return false;
  }
};

/**
 * 重新初始化企微SDK
 */
export const reinitWechatSdk = async (): Promise<boolean> => {
  console.log('🔄 重新初始化企微SDK...');
  isSdkRegistered = false;
  return await registerWechatSdk();
};

/**
 * 审批数据字段类型
 */
export interface ApprovalField {
  title: string;
  type: OaExtDataType;
  value: string;
}

/**
 * 发起审批
 * 参考文档：https://developer.work.weixin.qq.com/document/path/97202
 * @param templateId 审批模板ID
 * @param thirdNo 审批单号
 * @param extData 扩展数据
 */
export const initiateApproval = async (
  templateId: string,
  thirdNo: string,
  extData: any
): Promise<boolean> => {
  console.log('🚀 发起审批...');
  console.log('📋 审批参数:', {
    templateId,
    thirdNo,
    extData
  });

  try {
    // 检查环境
    if (!isInWechatWork()) {
      console.error('❌ 不在企微环境中');
      return false;
    }

    // 确保SDK就绪
    if (!isSdkRegistered) {
      console.log('🔄 SDK未就绪，开始注册...');
      const registered = await registerWechatSdk();
      if (!registered) {
        console.error('❌ SDK注册失败');
        return false;
      }
    }

    // 调用审批接口
    // 参考文档：https://developer.work.weixin.qq.com/document/path/97202
    console.log('✅ 调用 thirdPartyOpenPage 接口...');
    const result = await ww.thirdPartyOpenPage({
      oaType: OAType.create_approval, // 发起审批
      templateId: templateId,
      thirdNo: thirdNo,
      extData: {
        fieldList: extData.fieldList || []
      }
    });

    console.log('🎉 审批发起成功:', result);
    return true;
  } catch (error) {
    console.error('❌ 发起审批失败:', error);
    return false;
  }
};

/**
 * 查看审批详情
 * 参考文档：https://developer.work.weixin.qq.com/document/path/97202
 * @param templateId 审批模板ID
 * @param thirdNo 审批单号
 */
export const viewApproval = async (
  templateId: string,
  thirdNo: string
): Promise<boolean> => {
  console.log('👁️  查看审批详情...');
  console.log('📋 审批参数:', {
    templateId,
    thirdNo
  });

  try {
    // 检查环境
    if (!isInWechatWork()) {
      console.error('❌ 不在企微环境中');
      return false;
    }

    // 确保SDK就绪
    if (!isSdkRegistered) {
      console.log('🔄 SDK未就绪，开始注册...');
      const registered = await registerWechatSdk();
      if (!registered) {
        console.error('❌ SDK注册失败');
        return false;
      }
    }

    // 调用审批详情接口
    console.log('✅ 调用 thirdPartyOpenPage 接口...');
    const result = await ww.thirdPartyOpenPage({
      oaType: OAType.view_approval, // 查看审批详情
      templateId: templateId,
      thirdNo: thirdNo,
      extData: {
        fieldList: []
      }
    });

    console.log('🎉 查看审批详情成功:', result);
    return true;
  } catch (error) {
    console.error('❌ 查看审批详情失败:', error);
    return false;
  }
};

/**
 * 发起合同审批
 * @param contractId 合同ID
 * @param contractData 合同数据
 * @param callback 回调函数
 */
export const initiateContractApproval = async (
  contractId: number,
  contractData: {
    contractNumber?: string;
    contractName?: string;
    amount?: number;
    currency?: string;
    customerName?: string;
    signingDate?: string;
  },
  callback?: (success: boolean, message?: string) => void
) => {
  console.log('🚀 发起合同审批...');
  console.log('📋 合同数据:', {
    contractId,
    contractData
  });

  if (!isInWechatWork()) {
    const message = '请在企业微信中打开';
    console.warn(message);
    callback?.(false, message);
    return;
  }

  // 确保SDK就绪
  if (!isSdkRegistered) {
    console.log('🔄 SDK未就绪，开始注册...');
    const registered = await registerWechatSdk();
    if (!registered) {
      callback?.(false, '企微SDK注册失败');
      return;
    }
  }

  // 生成唯一的审批单号，避免重复发起被阻拦
  const timestamp = Date.now();
  const thirdNo = `contract_${contractId}_${timestamp}`;
  
  // 构造审批数据
  const fieldList: ApprovalField[] = [];
  
  if (contractData.contractNumber) {
    fieldList.push({
      title: '合同编号',
      type: OaExtDataType.text,
      value: contractData.contractNumber
    });
  }
  
  if (contractData.contractName) {
    fieldList.push({
      title: '合同名称',
      type: OaExtDataType.text,
      value: contractData.contractName
    });
  }
  
  if (contractData.amount !== undefined) {
    const amountText = `${contractData.amount.toLocaleString()} ${contractData.currency || 'CNY'}`;
    fieldList.push({
      title: '合同金额',
      type: OaExtDataType.text,
      value: amountText
    });
  }
  
  if (contractData.customerName) {
    fieldList.push({
      title: '客户名称',
      type: OaExtDataType.text,
      value: contractData.customerName
    });
  }
  
  if (contractData.signingDate) {
    fieldList.push({
      title: '签约日期',
      type: OaExtDataType.text,
      value: contractData.signingDate
    });
  }
  
  // 添加CRM合同详情链接
  const contractDetailUrl = `${window.location.origin}/crm/contracts/${contractId}`;
  fieldList.push({
    title: '查看合同详情',
    type: OaExtDataType.link,
    value: contractDetailUrl
  });

  try {
    console.log('📋 审批数据:', {
      oaType: '10001',
      templateId: config.wechatWorkApprovalTemplateId,
      thirdNo,
      extData: { fieldList }
    });
    
    // 调用审批接口
    await ww.thirdPartyOpenPage({
      oaType: OAType.create_approval, // 发起审批
      templateId: config.wechatWorkApprovalTemplateId,
      thirdNo: thirdNo,
      extData: {
        fieldList: fieldList.map(item => ({
          title: item.title,
          type: item.type,
          value: item.value
        }))
      }
    });

    console.log('🎉 合同审批发起成功:', thirdNo);
    
    // 调用后端接口更新合同审批信息
    console.log('🔄 开始更新合同审批信息...');
    try {
      const updateResponse = await apiClient.post(`${config.apiBaseUrl}/crm/wechat/contracts/${contractId}/initiate-approval`, {
        approval_third_no: thirdNo,
        approval_template_id: config.wechatWorkApprovalTemplateId
      });
      
      if (updateResponse.data.code === 200) {
        console.log('✅ 合同审批信息更新成功');
      } else {
        console.warn('⚠️ 合同审批信息更新失败:', updateResponse.data.message);
      }
    } catch (updateError) {
      console.error('❌ 更新合同审批信息失败:', updateError);
      // 这里不阻塞用户体验，只记录日志
    }
    callback?.(true, thirdNo);
  } catch (error: any) {
    console.error('❌ 发起合同审批失败:', error);
    callback?.(false, error.message || '审批发起失败');
  }
};

/**
 * 查看合同审批详情
 * @param thirdNo 审批单号
 * @param callback 回调函数
 */
export const viewContractApproval = async (
  thirdNo: string,
  callback?: (success: boolean, message?: string) => void
) => {
  console.log('👁️  查看合同审批详情...');
  console.log('📋 审批单号:', thirdNo);

  if (!isInWechatWork()) {
    const message = '请在企业微信中打开';
    console.warn(message);
    callback?.(false, message);
    return;
  }

  // 确保SDK就绪
  if (!isSdkRegistered) {
    console.log('🔄 SDK未就绪，开始注册...');
    const registered = await registerWechatSdk();
    if (!registered) {
      callback?.(false, '企微SDK注册失败');
      return;
    }
  }

  try {
    // 调用审批详情接口
    await ww.thirdPartyOpenPage({
      oaType: OAType.view_approval, // 查看审批详情
      templateId: config.wechatWorkApprovalTemplateId,
      thirdNo: thirdNo,
      extData: {
        fieldList: []
      }
    });

    console.log('🎉 查看合同审批详情成功');
    callback?.(true);
  } catch (error: any) {
    console.error('❌ 查看合同审批详情失败:', error);
    callback?.(false, error.message || '查看审批详情失败');
  }
};

/**
 * 检测是否在企业微信环境中（用于组件中直接调用）
 */
export const isInWechatWorkEnv = (): boolean => {
  return isInWechatWork();
};
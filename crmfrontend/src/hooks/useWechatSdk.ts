// 新建文件：d:\官网\CRM系统\crmfrontend\src\hooks\useWechatSdk.ts
import { useEffect, useState } from 'react';
import { isInWechatWork, registerWechatSdk } from '@/utils/wechatApproval';

export const useWechatSdk = () => {
  const [sdkReady, setSdkReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isInWechatWorkEnv, setIsInWechatWorkEnv] = useState(false);

  useEffect(() => {
    // 检测是否在企微环境中
    const checkEnv = () => {
      const inWechat = isInWechatWork();
      setIsInWechatWorkEnv(inWechat);
      return inWechat;
    };

    const initSdk = async () => {
      if (!checkEnv()) {
        return;
      }

      try {
        const success = await registerWechatSdk();
        setSdkReady(success);
        if (!success) {
          setError('企微SDK注册失败');
        }
      } catch (err: any) {
        setError(err.message || '企微SDK初始化失败');
      }
    };

    initSdk();
  }, []);

  return {
    sdkReady,
    error,
    isInWechatWork,
    isInWechatWorkEnv
  };
};
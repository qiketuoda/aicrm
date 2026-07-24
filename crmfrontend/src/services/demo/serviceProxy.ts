// 接口代理服务
import { isDemoMode } from '@/utils/config';
// import { demoDataService } from './demoDataService';

// 服务代理工厂
export class ServiceProxyFactory {
  static createProxy<T>(realService: T, demoService: any): T {
    if (!isDemoMode()) {
      return realService; // 直接返回真实服务
    }

    // 创建代理对象
    const proxyHandler = {
      get(target: any, prop: string | symbol) {
        // 如果演示服务有对应方法，使用演示服务
        if (typeof demoService[prop] === 'function') {
          return (...args: any[]) => {
            return demoService[prop](...args);
          };
        }
        // 否则使用真实服务
        const targetProp = target[prop];
        if (typeof targetProp === 'function') {
          return (...args: any[]) => {
            return targetProp.apply(target, args);
          };
        }
        return targetProp;
      }
    };

    return new Proxy(realService, proxyHandler) as T;
  }
}

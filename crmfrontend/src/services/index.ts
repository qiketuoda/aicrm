// 接口聚合服务
import { ServiceProxyFactory } from './demo/serviceProxy';
import { demoDataService } from './demo/demoDataService';

// 导入所有真实服务
import { customerService as realCustomerService } from './customerService';
import { contactService as realContactService } from './contactService';
import { followUpService as realFollowUpService } from './followUpService';
import { publicCustomerService as realPublicCustomerService } from './publicCustomerService';
import { opportunityService as realOpportunityService } from './opportunityService';
import { contractService as realContractService } from './contractService';
import { orderService as realOrderService } from './orderService';
import { invoiceService as realInvoiceService } from './invoiceService';
import { productService as realProductService } from './productService';
import { statisticsService as realStatisticsService } from './statisticsService'; 
import { userService as realUserService } from './userService';
import { fileService } from './fileService';
import { leadService as realLeadService } from './leadService';
import { projectAnalysisService as realProjectAnalysisService } from './projectAnalysisService';
import { approvalService as realApprovalService } from './approvalService';


// 导入复合业务服务
import { compositeBusinessService as realCompositeBusinessService } from './compositeBusinessService';

// 在现有的服务聚合文件中添加批量导入服务
import { batchImportService } from './batchImportService';
export { batchImportService };
export { CustomerProcessor } from './entityProcessors/customerProcessor';
export { ContactProcessor } from './entityProcessors/contactProcessor';

// 注册处理器
import { CustomerProcessor } from './entityProcessors/customerProcessor';
import { ContactProcessor } from './entityProcessors/contactProcessor';

// 注册客户处理器
batchImportService.registerProcessor('customer', new CustomerProcessor());
batchImportService.registerProcessor('contact', new ContactProcessor());

// 创建代理服务
export const customerService = ServiceProxyFactory.createProxy(
  realCustomerService,
  demoDataService
);

export const opportunityService = ServiceProxyFactory.createProxy(
  realOpportunityService,
  demoDataService
);

export const contactService = ServiceProxyFactory.createProxy(
  realContactService,
  demoDataService
);

export const followUpService = ServiceProxyFactory.createProxy(
  realFollowUpService,
  demoDataService
);

export const contractService = ServiceProxyFactory.createProxy(
  realContractService,
  demoDataService
);

export const orderService = ServiceProxyFactory.createProxy(
  realOrderService,
  demoDataService
);

export const invoiceService = ServiceProxyFactory.createProxy(
  realInvoiceService,
  demoDataService
);

export const productService = ServiceProxyFactory.createProxy(
  realProductService,
  demoDataService
);

export const publicCustomerService = ServiceProxyFactory.createProxy(
  realPublicCustomerService,
  demoDataService
);

export const userService = ServiceProxyFactory.createProxy(
  realUserService,
  demoDataService
);

export const leadService = ServiceProxyFactory.createProxy(
  realLeadService,
  demoDataService
);


export const statisticsService = ServiceProxyFactory.createProxy(
  realStatisticsService,
  demoDataService
);

export const fileServices = ServiceProxyFactory.createProxy(
  fileService,
  demoDataService
);

// 复合业务服务代理
export const compositeBusinessService = ServiceProxyFactory.createProxy(
  realCompositeBusinessService,
  demoDataService
);

export const projectAnalysisService = ServiceProxyFactory.createProxy(
  realProjectAnalysisService,
  demoDataService
);

export const approvalService = ServiceProxyFactory.createProxy(
  realApprovalService,
  demoDataService
);
// 导出类型定义
export * from './customerService';
export * from './opportunityService';
export * from './contactService';
export * from './followUpService';
export * from './contractService';
export * from './orderService';
export * from './invoiceService';
export * from './productService';
export * from './publicCustomerService';
export * from './userService';
export * from './leadService';
export * from './statisticsService';
export * from './fileService';
export * from './compositeBusinessService';
// 导出AI助手服务
export { default as aiAssistantService } from './aiAssistantService';
export * from './projectAnalysisService';
export * from './approvalService';
// src/services/demo/demoDataService.ts
import { 
  Customer, Contact, FollowUp, PublicCustomer, Opportunity, Contract, 
  Order, Product, Invoice, Lead , SalesFunnelResult,
  SalesPerformanceResult,
  CustomerAnalysisResult,
  StatisticResult,
  CustomerTrendData, OpportunityFunnelData,
  PerformanceRankingData,
} from '@/types';

// 演示数据生成器
class DemoDataGenerator {
  // 生成客户演示数据
  static generateCustomers(): Customer[] {
    return [
      {
        id: 1,
        customerName: '腾讯科技',
        customerType: 'company',
        industry: '互联网',
        companySize: '1000人以上',
        annualRevenue: '100亿',
        website: 'https://www.tencent.com',
        address: '深圳市南山区科技园',
        city: '深圳',
        state: '广东',
        country: '中国',
        zipcode: '518000',
        phone: '13800138000',
        fax: '0755-12345678',
        notes: '国内领先的互联网公司',
        assignedTo: 1,
        assignedToType: 'crm',
        isActive: true,
        isPublic: false,
        enteredPublicAt: undefined,
        createdAt: '2024-01-15T10:00:00Z',
        updatedAt: '2024-01-15T10:00:00Z',
        extraData: {}
      },
      {
        id: 2,
        customerName: '阿里巴巴集团',
        customerType: 'company',
        industry: '电商',
        companySize: '5000人以上',
        annualRevenue: '200亿',
        website: 'https://www.alibaba.com',
        address: '杭州市西湖区',
        city: '杭州',
        state: '浙江',
        country: '中国',
        zipcode: '310000',
        phone: '13900139000',
        fax: '0571-87654321',
        notes: '全球领先的电商平台',
        assignedTo: 1,
        assignedToType: 'crm',
        isActive: true,
        isPublic: false,
        enteredPublicAt: undefined,
        createdAt: '2024-01-10T09:00:00Z',
        updatedAt: '2024-01-10T09:00:00Z',
        extraData: {}
      }
    ];
  }

  // 生成联系人演示数据
  static generateContacts(): Contact[] {
    return [
      {
        id: 1,
        name: '张三',
        email: 'zhangsan@tencent.com',
        phone: '13800138001',
        mobile: '13800138001',
        jobTitle: '技术总监',
        department: '技术部',
        birthday: '1985-05-15',
        notes: '技术负责人',
        customerId: 1,
        assignedTo: 1,
        isPrimary: true,
        createdAt: '2024-01-15T10:00:00Z',
        updatedAt: '2024-01-15T10:00:00Z',
        extraData: {}
      }
    ];
  }

  // 生成公海客户演示数据
static generatePublicCustomers(): PublicCustomer[] {
  return [
    {
      id: 101,
      customerName: '百度公司',
      customerType: 'company',
      industry: '互联网',
      companySize: 5000,
      annualRevenue: 800000000,
      website: 'https://www.baidu.com',
      phone: '13700137000',
      fax: '010-12345678',
      address: '北京市海淀区',
      city: '北京',
      state: '北京',
      country: '中国',
      zipcode: '100000',
      notes: '搜索引擎公司',
      isActive: true,
      isPublic: true,
      assignedTo: undefined,
      assignedToType: 'crm',
      createdAt: '2024-01-05T09:00:00Z',
      updatedAt: '2024-01-05T09:00:00Z',
      extraData: {}
    },
    {
      id: 102,
      customerName: '字节跳动',
      customerType: 'company',
      industry: '互联网',
      companySize: 10000,
      annualRevenue: 1500000000,
      website: 'https://www.bytedance.com',
      phone: '13600136000',
      fax: '010-87654321',
      address: '北京市朝阳区',
      city: '北京',
      state: '北京',
      country: '中国',
      zipcode: '100000',
      notes: '短视频和内容平台',
      isActive: true,
      isPublic: true,
      assignedTo: undefined,
      assignedToType: 'crm',
      createdAt: '2024-01-08T11:00:00Z',
      updatedAt: '2024-01-08T11:00:00Z',
      extraData: {}
    }
  ];
}
  // 生成商机演示数据
  static generateOpportunities(): Opportunity[] {
    return [
      {
        id: 1,
        opportunityName: 'CRM系统升级项目',
        description: '为客户提供CRM系统升级服务',
        opportunityStage: 'proposal',
        expectedCloseDate: '2024-03-15',
        probability: 0.8,
        amount: 500000,
        currency: 'CNY',
        customerId: 1,
        contactId: 1,
        assignedTo: 1,
        createdAt: '2024-01-20T14:00:00Z',
        updatedAt: '2024-01-20T14:00:00Z',
        extraData: {}
      }
    ];
  }

  // 生成合同演示数据
  static generateContracts(): Contract[] {
    return [
      {
        id: 1,
        contractNumber: 'CONTRACT-2024-001',
        contractName: 'CRM系统升级合同',
        description: 'CRM系统升级服务合同',
        amount: 500000,
        currency: 'CNY',
        signingDate: '2024-02-01',
        effectiveDate: '2024-02-01',
        expirationDate: '2025-02-01',
        customerId: 1,
        opportunityId: 1,
        contactId: 1,
        assignedTo: 1,
        status: 'signed',
        wechatApprovalId: undefined,
        eSignProvider: undefined,
        eSignContractId: undefined,
        createdAt: '2024-01-25T16:00:00Z',
        updatedAt: '2024-01-25T16:00:00Z',
        extraData: {}
      }
    ];
  }

  // 生成发票演示数据
static generateInvoices(): Invoice[] {
  return [
    {
      id: 1,
      invoiceNumber: 'INV-2024-001',
      amount: 500000,
      currency: 'CNY',
      issueDate: '2024-02-15',
      dueDate: '2024-03-15',
      customerId: 1,
      contractId: 1,
      orderId: 1,
      status: 'issued',
      notes: 'CRM系统升级服务发票',
      assignedTo: 1,
      createdAt: '2024-02-15T10:00:00Z',
      updatedAt: '2024-02-15T10:00:00Z'
    },
    {
      id: 2,
      invoiceNumber: 'INV-2024-002',
      amount: 250000,
      currency: 'CNY',
      issueDate: '2024-02-20',
      dueDate: '2024-03-20',
      customerId: 2,
      contractId: undefined,
      orderId: undefined,
      status: 'pending',
      notes: '咨询服务发票',
      assignedTo: 1,
      createdAt: '2024-02-20T14:00:00Z',
      updatedAt: '2024-02-20T14:00:00Z'
    }
  ];
}
  // 生成订单演示数据
  static generateOrders(): Order[] {
    const customers = DemoDataGenerator.generateCustomers();
    const contracts = DemoDataGenerator.generateContracts();
    return [
      {
        id: 1,
        orderNumber: 'ORDER-2024-001',
        description: 'CRM系统升级服务订单',
        amount: 500000,
        currency: 'CNY',
        orderDate: '2024-02-01',
        expectedDeliveryDate: '2024-03-01',
        actualDeliveryDate: undefined,
        customerId: 1,
        contactId: 1,
        assignedTo: 1,
        status: 'confirmed',
        createdAt: '2024-02-01T10:00:00Z',
        updatedAt: '2024-02-01T10:00:00Z',
        extraData: {},
        customer: customers.find(c => c.id === 1),
        contract: contracts.find(c => c.id === 1)
      }
    ];
  }

  // 生成产品演示数据
  static generateProducts(): Product[] {
    return [
      {
        id: 1,
        productCode: 'PROD-001',
        productName: 'CRM系统标准版',
        description: '标准版CRM系统',
        category: '软件',
        brand: '公司品牌',
        model: 'V2.0',
        unit: '套',
        unitPrice: 50000,
        currency: 'CNY',
        stockQuantity: 100,
        minStockLevel: 10,
        status: 'active',
        assignedTo: 1,
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z',
        extraData: {}
      }
    ];
  }

  // 生成跟进记录演示数据
  static generateFollowUps(): FollowUp[] {
    return [
      {
        id: 1,
        subject: '初次拜访',
        content: '与客户进行初次沟通，了解需求',
        followUpType: 'visit',
        followUpStatus: 'completed',
        scheduledTime: '2024-01-16T14:00:00Z',
        completedTime: '2024-01-16T15:30:00Z',
        customerId: 1,
        contactId: 1,
        opportunityId: 1,
        assignedTo: 1,
        createdAt: '2024-01-16T14:00:00Z',
        updatedAt: '2024-01-16T15:30:00Z',
        extraData: {}
      }
    ];
  }


  // 生成线索演示数据
static generateLeads(): Lead[] {
  return [
    {
      id: 1,
      company: '小米科技',
      contactName: '雷军',
      email: 'leijun@xiaomi.com',
      phone: '13500135000',
      website: 'https://www.mi.com',
      industry: '消费电子',
      leadSource: '展会',
      leadStatus: 'new',
      leadScore: 85,
      notes: '对智能家居产品感兴趣',
      assignedTo: 1,
      assignedToType: 'crm',
      isConverted: false,
      convertedCustomerId: undefined,
      createdAt: '2024-01-30T16:00:00Z',
      updatedAt: '2024-01-30T16:00:00Z',
      extraData: {}
    },
    {
      id: 2,
      company: '华为技术',
      contactName: '任正非',
      email: 'renzhengfei@huawei.com',
      phone: '13400134000',
      website: 'https://www.huawei.com',
      industry: '通信设备',
      leadSource: '推荐',
      leadStatus: 'contacted',
      leadScore: 90,
      notes: '需要企业级解决方案',
      assignedTo: 1,
      assignedToType: 'crm',
      isConverted: false,
      convertedCustomerId: undefined,
      createdAt: '2024-02-01T10:00:00Z',
      updatedAt: '2024-02-01T10:00:00Z',
      extraData: {}
    }
    ];
    }

    
    // 生成客户增长趋势演示数据
static generateCustomerTrendData(): CustomerTrendData[] {
  return [
    { name: '周一', 新增客户: 12, 成交客户: 5 },
    { name: '周二', 新增客户: 15, 成交客户: 8 },
    { name: '周三', 新增客户: 8, 成交客户: 3 },
    { name: '周四', 新增客户: 18, 成交客户: 12 },
    { name: '周五', 新增客户: 10, 成交客户: 7 },
    { name: '周六', 新增客户: 5, 成交客户: 2 },
    { name: '周日', 新增客户: 3, 成交客户: 1 },
  ];
}

// 生成销售漏斗演示数据
  static generateSalesFunnelData(): SalesFunnelResult {
    return {
      stages: ['线索', '初次接触', '需求确认', '方案报价', '谈判', '成交'],
      counts: [1000, 800, 600, 400, 200, 100],
      conversionRates: [80, 75, 66.7, 50, 50, 0]
    };
  }

  // 生成销售业绩演示数据
  static generateSalesPerformanceData(): SalesPerformanceResult {
    return {
      periods: ['1月', '2月', '3月', '4月', '5月', '6月'],
      actualSales: [120000, 150000, 180000, 200000, 220000, 250000],
      targetSales: [100000, 140000, 170000, 190000, 210000, 240000],
      completionRates: [120, 107, 106, 105, 105, 104]
    };
  }

  // 生成客户分析演示数据
  static generateCustomerAnalysisData(): CustomerAnalysisResult {
    return {
      categories: ['潜在客户', '意向客户', '成交客户', '流失客户'],
      counts: [300, 150, 120, 80],
      percentages: [54.5, 27.3, 21.8, 14.5]
    };
  }

  // 生成销售活动演示数据
  static generateSalesActivityData(): StatisticResult {
    return {
      labels: ['周一', '周二', '周三', '周四', '周五'],
      values: [12, 19, 3, 5, 2],
      extras: {}
    };
  }

  // 生成销售员排行榜演示数据
  static generateTopSalespeopleData(): StatisticResult {
    return {
      labels: ['张三', '李四', '王五', '赵六', '钱七'],
      values: [120000, 98000, 87000, 76000, 65000],
      extras: {}
    };
  }

// 生成商机漏斗演示数据  
static generateOpportunityFunnelData(): OpportunityFunnelData[] {
  return [
    { name: '初步接洽', value: 45 },
    { name: '需求确认', value: 32 },
    { name: '方案报价', value: 28 },
    { name: '谈判阶段', value: 15 },
    { name: '成交', value: 8 },
  ];
}

// 生成业绩排行榜演示数据
static generatePerformanceRankingData(): PerformanceRankingData[] {
  return [
    { name: '张三', 业绩: 120000 },
    { name: '李四', 业绩: 98000 },
    { name: '王五', 业绩: 87000 },
    { name: '赵六', 业绩: 76000 },
    { name: '钱七', 业绩: 65000 },
  ];
}

}



// 演示数据服务
export const demoDataService = {
  // 客户相关演示数据
  getCustomers: async (): Promise<Customer[]> => {
    return new Promise(resolve => {
      setTimeout(() => resolve(DemoDataGenerator.generateCustomers()), 500);
    });
  },

  getCustomer: async (id: number): Promise<Customer> => {
    const customers = DemoDataGenerator.generateCustomers();
    const customer = customers.find(c => c.id === id);
    if (!customer) throw new Error(`客户 ${id} 不存在`);
    return Promise.resolve(customer);
  },
  createCustomer: async (customer: any): Promise<Customer> => {
  const customers = DemoDataGenerator.generateCustomers();
  const newCustomer = {
    ...customer,
    id: Math.max(...customers.map(c => c.id)) + 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    extraData: {}
  };
  return Promise.resolve(newCustomer);
},

updateCustomer: async (id: number, customer: any): Promise<Customer> => {
  const customers = DemoDataGenerator.generateCustomers();
  const existingCustomer = customers.find(c => c.id === id);
  if (!existingCustomer) throw new Error(`客户 ${id} 不存在`);
  
  const updatedCustomer = {
    ...existingCustomer,
    ...customer,
    updatedAt: new Date().toISOString()
  };
  return Promise.resolve(updatedCustomer);
},

deleteCustomer: async (id: number): Promise<void> => {
  const customers = DemoDataGenerator.generateCustomers();
  const customer = customers.find(c => c.id === id);
  if (!customer) throw new Error(`客户 ${id} 不存在`);
  return Promise.resolve();
},

  // 联系人相关演示数据
  getContacts: async (): Promise<Contact[]> => {
    return new Promise(resolve => {
      setTimeout(() => resolve(DemoDataGenerator.generateContacts()), 300);
    });
  },

  getContact: async (id: number): Promise<Contact> => {
    const contacts = DemoDataGenerator.generateContacts();
    const contact = contacts.find(c => c.id === id);
    if (!contact) throw new Error(`联系人 ${id} 不存在`);
    return Promise.resolve(contact);
  },
  createContact: async (contact: any): Promise<Contact> => {
  const contacts = DemoDataGenerator.generateContacts();
  const newContact = {
    ...contact,
    id: Math.max(...contacts.map(c => c.id)) + 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    extraData: {}
  };
  return Promise.resolve(newContact);
},

updateContact: async (id: number, contact: any): Promise<Contact> => {
  const contacts = DemoDataGenerator.generateContacts();
  const existingContact = contacts.find(c => c.id === id);
  if (!existingContact) throw new Error(`联系人 ${id} 不存在`);
  
  const updatedContact = {
    ...existingContact,
    ...contact,
    updatedAt: new Date().toISOString()
  };
  return Promise.resolve(updatedContact);
},

deleteContact: async (id: number): Promise<void> => {
  const contacts = DemoDataGenerator.generateContacts();
  const contact = contacts.find(c => c.id === id);
  if (!contact) throw new Error(`联系人 ${id} 不存在`);
  return Promise.resolve();
},

  // 跟进记录相关演示数据
  getFollowUps: async (): Promise<FollowUp[]> => {
    return new Promise(resolve => {
      setTimeout(() => resolve(DemoDataGenerator.generateFollowUps()), 200);
    });
  },

  getFollowUp: async (id: number): Promise<FollowUp> => {
    const followUps = DemoDataGenerator.generateFollowUps();
    const followUp = followUps.find(f => f.id === id);
    if (!followUp) throw new Error(`跟进记录 ${id} 不存在`);
    return Promise.resolve(followUp);
  },
  createFollowUp: async (followUp: any): Promise<FollowUp> => {
  const followUps = DemoDataGenerator.generateFollowUps();
  const newFollowUp = {
    ...followUp,
    id: Math.max(...followUps.map(f => f.id)) + 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    extraData: {}
  };
  return Promise.resolve(newFollowUp);
},

updateFollowUp: async (id: number, followUp: any): Promise<FollowUp> => {
  const followUps = DemoDataGenerator.generateFollowUps();
  const existingFollowUp = followUps.find(f => f.id === id);
  if (!existingFollowUp) throw new Error(`跟进记录 ${id} 不存在`);
  
  const updatedFollowUp = {
    ...existingFollowUp,
    ...followUp,
    updatedAt: new Date().toISOString()
  };
  return Promise.resolve(updatedFollowUp);
},

deleteFollowUp: async (id: number): Promise<void> => {
  const followUps = DemoDataGenerator.generateFollowUps();
  const followUp = followUps.find(f => f.id === id);
  if (!followUp) throw new Error(`跟进记录 ${id} 不存在`);
  return Promise.resolve();
},


  // 公海客户相关演示数据
getPublicCustomers: async (): Promise<PublicCustomer[]> => {
  return new Promise(resolve => {
    setTimeout(() => resolve(DemoDataGenerator.generatePublicCustomers()), 400);
  });
},

getPublicCustomer: async (id: number): Promise<PublicCustomer> => {
  const customers = DemoDataGenerator.generatePublicCustomers();
  const customer = customers.find(c => c.id === id);
  if (!customer) throw new Error(`公海客户 ${id} 不存在`);
  return Promise.resolve(customer);
},

createPublicCustomer: async (customer: any): Promise<PublicCustomer> => {
  const customers = DemoDataGenerator.generatePublicCustomers();
  const newCustomer = {
    ...customer,
    id: Math.max(...customers.map(c => c.id)) + 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    extraData: {}
  };
  return Promise.resolve(newCustomer);
},

updatePublicCustomer: async (id: number, customer: any): Promise<PublicCustomer> => {
  const customers = DemoDataGenerator.generatePublicCustomers();
  const existingCustomer = customers.find(c => c.id === id);
  if (!existingCustomer) throw new Error(`公海客户 ${id} 不存在`);
  
  const updatedCustomer = {
    ...existingCustomer,
    ...customer,
    updatedAt: new Date().toISOString()
  };
  return Promise.resolve(updatedCustomer);
},

deletePublicCustomer: async (id: number): Promise<void> => {
  const customers = DemoDataGenerator.generatePublicCustomers();
  const customer = customers.find(c => c.id === id);
  if (!customer) throw new Error(`公海客户 ${id} 不存在`);
  return Promise.resolve();
},

claimPublicCustomer: async (id: number): Promise<PublicCustomer> => {
  const customers = DemoDataGenerator.generatePublicCustomers();
  const customer = customers.find(c => c.id === id);
  if (!customer) throw new Error(`公海客户 ${id} 不存在`);
  
  const claimedCustomer = {
    ...customer,
    isPublic: false,
    assignedTo: 1,
    updatedAt: new Date().toISOString()
  };
  return Promise.resolve(claimedCustomer);
},

  // 商机相关演示数据
  getOpportunities: async (): Promise<Opportunity[]> => {
    return new Promise(resolve => {
      setTimeout(() => resolve(DemoDataGenerator.generateOpportunities()), 400);
    });
  },

  getOpportunity: async (id: number): Promise<Opportunity> => {
    const opportunities = DemoDataGenerator.generateOpportunities();
    const opportunity = opportunities.find(o => o.id === id);
    if (!opportunity) throw new Error(`商机 ${id} 不存在`);
    return Promise.resolve(opportunity);
  },
  createOpportunity: async (opportunity: any): Promise<Opportunity> => {
  const opportunities = DemoDataGenerator.generateOpportunities();
  const newOpportunity = {
    ...opportunity,
    id: Math.max(...opportunities.map(o => o.id)) + 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    extraData: {}
  };
  return Promise.resolve(newOpportunity);
},

updateOpportunity: async (id: number, opportunity: any): Promise<Opportunity> => {
  const opportunities = DemoDataGenerator.generateOpportunities();
  const existingOpportunity = opportunities.find(o => o.id === id);
  if (!existingOpportunity) throw new Error(`商机 ${id} 不存在`);
  
  const updatedOpportunity = {
    ...existingOpportunity,
    ...opportunity,
    updatedAt: new Date().toISOString()
  };
  return Promise.resolve(updatedOpportunity);
},

deleteOpportunity: async (id: number): Promise<void> => {
  const opportunities = DemoDataGenerator.generateOpportunities();
  const opportunity = opportunities.find(o => o.id === id);
  if (!opportunity) throw new Error(`商机 ${id} 不存在`);
  return Promise.resolve();
},

  // 合同相关演示数据
  getContracts: async (): Promise<Contract[]> => {
    return new Promise(resolve => {
      setTimeout(() => resolve(DemoDataGenerator.generateContracts()), 350);
    });
  },

  getContract: async (id: number): Promise<Contract> => {
    const contracts = DemoDataGenerator.generateContracts();
    const contract = contracts.find(c => c.id === id);
    if (!contract) throw new Error(`合同 ${id} 不存在`);
    return Promise.resolve(contract);
  },
  createContract: async (contract: any): Promise<Contract> => {
  const contracts = DemoDataGenerator.generateContracts();
  const newContract = {
    ...contract,
    id: Math.max(...contracts.map(c => c.id)) + 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    extraData: {}
  };
  return Promise.resolve(newContract);
},

updateContract: async (id: number, contract: any): Promise<Contract> => {
  const contracts = DemoDataGenerator.generateContracts();
  const existingContract = contracts.find(c => c.id === id);
  if (!existingContract) throw new Error(`合同 ${id} 不存在`);
  
  const updatedContract = {
    ...existingContract,
    ...contract,
    updatedAt: new Date().toISOString()
  };
  return Promise.resolve(updatedContract);
},

deleteContract: async (id: number): Promise<void> => {
  const contracts = DemoDataGenerator.generateContracts();
  const contract = contracts.find(c => c.id === id);
  if (!contract) throw new Error(`合同 ${id} 不存在`);
  return Promise.resolve();
},

  // 订单相关演示数据
  getOrders: async (): Promise<Order[]> => {
    return new Promise(resolve => {
      setTimeout(() => resolve(DemoDataGenerator.generateOrders()), 300);
    });
  },

  getOrder: async (id: number): Promise<Order> => {
    const orders = DemoDataGenerator.generateOrders();
    const order = orders.find(o => o.id === id);
    if (!order) throw new Error(`订单 ${id} 不存在`);
    return Promise.resolve(order);
  },
  createOrder: async (order: any): Promise<Order> => {
  const orders = DemoDataGenerator.generateOrders();
  const newOrder = {
    ...order,
    id: Math.max(...orders.map(o => o.id)) + 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    extraData: {}
  };
  return Promise.resolve(newOrder);
},

updateOrder: async (id: number, order: any): Promise<Order> => {
  const orders = DemoDataGenerator.generateOrders();
  const existingOrder = orders.find(o => o.id === id);
  if (!existingOrder) throw new Error(`订单 ${id} 不存在`);
  
  const updatedOrder = {
    ...existingOrder,
    ...order,
    updatedAt: new Date().toISOString()
  };
  return Promise.resolve(updatedOrder);
},

deleteOrder: async (id: number): Promise<void> => {
  const orders = DemoDataGenerator.generateOrders();
  const order = orders.find(o => o.id === id);
  if (!order) throw new Error(`订单 ${id} 不存在`);
  return Promise.resolve();
},

  // 发票相关演示数据
getInvoices: async (): Promise<Invoice[]> => {
  return new Promise(resolve => {
    setTimeout(() => resolve(DemoDataGenerator.generateInvoices()), 350);
  });
},

getInvoice: async (id: number): Promise<Invoice> => {
  const invoices = DemoDataGenerator.generateInvoices();
  const invoice = invoices.find(i => i.id === id);
  if (!invoice) throw new Error(`发票 ${id} 不存在`);
  return Promise.resolve(invoice);
},

createInvoice: async (invoice: any): Promise<Invoice> => {
  const invoices = DemoDataGenerator.generateInvoices();
  const newInvoice = {
    ...invoice,
    id: Math.max(...invoices.map(i => i.id)) + 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  return Promise.resolve(newInvoice);
},

updateInvoice: async (id: number, invoice: any): Promise<Invoice> => {
  const invoices = DemoDataGenerator.generateInvoices();
  const existingInvoice = invoices.find(i => i.id === id);
  if (!existingInvoice) throw new Error(`发票 ${id} 不存在`);
  
  const updatedInvoice = {
    ...existingInvoice,
    ...invoice,
    updatedAt: new Date().toISOString()
  };
  return Promise.resolve(updatedInvoice);
},

deleteInvoice: async (id: number): Promise<void> => {
  const invoices = DemoDataGenerator.generateInvoices();
  const invoice = invoices.find(i => i.id === id);
  if (!invoice) throw new Error(`发票 ${id} 不存在`);
  return Promise.resolve();
},


  // 产品相关演示数据
  getProducts: async (): Promise<Product[]> => {
    return new Promise(resolve => {
      setTimeout(() => resolve(DemoDataGenerator.generateProducts()), 250);
    });
  },

  getProduct: async (id: number): Promise<Product> => {
    const products = DemoDataGenerator.generateProducts();
    const product = products.find(p => p.id === id);
    if (!product) throw new Error(`产品 ${id} 不存在`);
    return Promise.resolve(product);
  },
  createProduct: async (product: any): Promise<Product> => {
  const products = DemoDataGenerator.generateProducts();
  const newProduct = {
    ...product,
    id: Math.max(...products.map(p => p.id)) + 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    extraData: {}
  };
  return Promise.resolve(newProduct);
},

updateProduct: async (id: number, product: any): Promise<Product> => {
  const products = DemoDataGenerator.generateProducts();
  const existingProduct = products.find(p => p.id === id);
  if (!existingProduct) throw new Error(`产品 ${id} 不存在`);
  
  const updatedProduct = {
    ...existingProduct,
    ...product,
    updatedAt: new Date().toISOString()
  };
  return Promise.resolve(updatedProduct);
},

deleteProduct: async (id: number): Promise<void> => {
  const products = DemoDataGenerator.generateProducts();
  const product = products.find(p => p.id === id);
  if (!product) throw new Error(`产品 ${id} 不存在`);
  return Promise.resolve();
},

  // 线索相关演示数据
getLeads: async (): Promise<Lead[]> => {
  return new Promise(resolve => {
    setTimeout(() => resolve(DemoDataGenerator.generateLeads()), 300);
  });
},

getLead: async (id: number): Promise<Lead> => {
  const leads = DemoDataGenerator.generateLeads();
  const lead = leads.find(l => l.id === id);
  if (!lead) throw new Error(`线索 ${id} 不存在`);
  return Promise.resolve(lead);
},

createLead: async (lead: any): Promise<Lead> => {
  const leads = DemoDataGenerator.generateLeads();
  const newLead = {
    ...lead,
    id: Math.max(...leads.map(l => l.id)) + 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    extraData: {}
  };
  return Promise.resolve(newLead);
    },

updateLead: async (id: number, lead: any): Promise<Lead> => {
  const leads = DemoDataGenerator.generateLeads();
  const existingLead = leads.find(l => l.id === id);
  if (!existingLead) throw new Error(`线索 ${id} 不存在`);
  
  const updatedLead = {
    ...existingLead,
    ...lead,
    updatedAt: new Date().toISOString()
  };
  return Promise.resolve(updatedLead);
    },

deleteLead: async (id: number): Promise<void> => {
  const leads = DemoDataGenerator.generateLeads();
  const lead = leads.find(l => l.id === id);
  if (!lead) throw new Error(`线索 ${id} 不存在`);
  return Promise.resolve();
    },



// 统计分析相关演示数据
  getSalesFunnelStats: async (_days: number = 30): Promise<SalesFunnelResult> => {
    return new Promise(resolve => {
      setTimeout(() => resolve(DemoDataGenerator.generateSalesFunnelData()), 300);
    });
  },

  getSalesPerformanceStats: async (_days: number = 30): Promise<SalesPerformanceResult> => {
    return new Promise(resolve => {
      setTimeout(() => resolve(DemoDataGenerator.generateSalesPerformanceData()), 300);
    });
  },

  getCustomerAnalysisStats: async (): Promise<CustomerAnalysisResult> => {
    return new Promise(resolve => {
      setTimeout(() => resolve(DemoDataGenerator.generateCustomerAnalysisData()), 300);
    });
  },

  getSalesActivityStats: async (_days: number = 30): Promise<StatisticResult> => {
    return new Promise(resolve => {
      setTimeout(() => resolve(DemoDataGenerator.generateSalesActivityData()), 300);
    });
  },

  getTopSalespeopleStats: async (_limit: number = 5): Promise<StatisticResult> => {
    return new Promise(resolve => {
      setTimeout(() => resolve(DemoDataGenerator.generateTopSalespeopleData()), 300);
    });
  },


// 统计相关演示数据
getCustomerTrendData: async (): Promise<CustomerTrendData[]> => {
  return new Promise(resolve => {
    setTimeout(() => resolve(DemoDataGenerator.generateCustomerTrendData()), 300);
  });
},

getOpportunityFunnelData: async (): Promise<OpportunityFunnelData[]> => {
  return new Promise(resolve => {
    setTimeout(() => resolve(DemoDataGenerator.generateOpportunityFunnelData()), 300);
  });
},

getPerformanceRankingData: async (): Promise<PerformanceRankingData[]> => {
  return new Promise(resolve => {
    setTimeout(() => resolve(DemoDataGenerator.generatePerformanceRankingData()), 300);
  });
},


};

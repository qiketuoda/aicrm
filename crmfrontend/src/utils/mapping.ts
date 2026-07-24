/**
 * 相关工具函数
 * 处理前端和后端之间订单和产品字段的映射关系
 */

import {
  User, Customer, Contact, FollowUp, PublicCustomer, Opportunity, 
  Contract, Invoice, Order, Product, Lead
} from '@/types';




/**
 * 将前端User对象转换为后端期望的格式
 * @param frontendUser 前端User对象
 * @returns 后端期望的User对象
 */
export const mapFrontendToBackendUser = (frontendUser: Partial<User>): any => {
  const backendUser: any = {};

  // 字段映射
  if (frontendUser.user_id !== undefined) {
    backendUser.user_id = frontendUser.userId;
  }
  if (frontendUser.username !== undefined) {
    backendUser.username = frontendUser.username;
  }

  if (frontendUser.email !== undefined) {
    backendUser.email = frontendUser.email;
  }

  if (frontendUser.full_name !== undefined) {
    backendUser.full_name = frontendUser.fullName;
  }

  if (frontendUser.is_active !== undefined) {
    backendUser.is_active = frontendUser.isActive;
  }

  // 添加密码字段处理
  if (frontendUser.password !== undefined) {
    backendUser.password = frontendUser.password;
  }

  // is_admin 是计算属性，不直接处理
  // 如果需要设置管理员权限，应该通过 user_type 字段
  if (frontendUser.user_type !== undefined) {
    backendUser.user_type = frontendUser.userType;
  }
  if (frontendUser.isSuperuser !== undefined) {
    backendUser.is_superuser = frontendUser.isSuperuser;
  }

  if (frontendUser.phone !== undefined) {
    backendUser.phone = frontendUser.phone;
  }

  if (frontendUser.department !== undefined) {
    backendUser.department = frontendUser.department;
  }

  if (frontendUser.position !== undefined) {
    backendUser.position = frontendUser.position || "";
  }

  if (frontendUser.wechatWorkId !== undefined) {
    backendUser.wechat_work_id = frontendUser.wechatWorkId;
  }

  if (frontendUser.dingtalkId !== undefined) {
    backendUser.dingtalk_id = frontendUser.dingtalkId;
  }

  if (frontendUser.extraData !== undefined) {
    backendUser.extra_data = frontendUser.extraData;
  }

  return backendUser;
};

/**
 * 将后端User对象转换为前端期望的格式
 * @param backendUser 后端User对象
 * @returns 前端User对象
 */
export const mapBackendToFrontendUser = (backendUser: any): User => {
  return {
    id: backendUser.id,
    userId: backendUser.user_id,
    username: backendUser.username || '',
    email: backendUser.email || '',
    fullName: backendUser.full_name || '',
    isActive: backendUser.is_active !== undefined ? backendUser.is_active : true,
    isAdmin: backendUser.user_type === 'admin',
    userType: backendUser.user_type || (backendUser.is_admin ? 'admin' : 'crm'),
    isSuperuser: backendUser.is_superuser || false,
    createdAt: backendUser.created_at,
    phone: backendUser.phone || '',
    department: backendUser.department || '',
    position: backendUser.position || '',
    roles: backendUser.roles || [],
    wechatWorkId: backendUser.wechat_work_id || '',
    dingtalkId: backendUser.dingtalk_id || ''
  };
};

/**
 * 函数将前端使用的user_type和后端用户数据模型中的is_admin字段对应起来了，
 * 同时和菜单数据模型中的user_type也建立了联系
 * @param user 用户对象
 * @returns 用户类型 ('admin' | 'crm')
 */
export const getUserTypeFromIsAdmin = (user: { is_admin?: boolean; user_type?: string }): 'admin' | 'crm' => {
  // 如果有user_type字段，优先使用
  if (user.user_type) {
    return user.user_type === 'admin' ? 'admin' : 'crm';
  }
  // 否则使用is_admin字段（向后兼容）
  if (user.is_admin !== undefined) {
    return user.is_admin ? 'admin' : 'crm';
  }
  // 默认返回crm
  return 'crm';
};

/**
 * 根据用户类型获取is_admin值
 * @param user_type 用户类型
 * @returns 是否为管理员
 */
export const getIsAdminFromUserType = (user_type: 'admin' | 'crm'): boolean => {
  return user_type === 'admin';
};

/**
 * 标准化用户类型
 * @param user_type 用户类型
 * @returns 标准化的用户类型
 */
export const normalizeUserType = (user_type: string): 'admin' | 'crm' => {
  return user_type === 'admin' ? 'admin' : 'crm';
};

/**
 * 检查是否为管理员类型
 * @param user_type 用户类型
 * @returns 是否为管理员
 */
export const isUserAdminType = (user_type: string): boolean => {
  return user_type === 'admin';
};












/**
 * 将前端Customer对象转换为后端期望的格式
 * @param frontendCustomer 前端Customer对象
 * @returns 后端期望的Customer对象
 */
export const mapFrontendToBackendCustomer = (frontendCustomer: Partial<Customer>): any => {
  const backendCustomer: any = {};
  
  // 字段映射
  if (frontendCustomer.customerName !== undefined) {
    backendCustomer.customer_name = frontendCustomer.customerName;
  }
  
  if (frontendCustomer.customerType !== undefined) {
    backendCustomer.customer_type = frontendCustomer.customerType;
  }
  
  if (frontendCustomer.industry !== undefined) {
    backendCustomer.industry = frontendCustomer.industry;
  }
  
  if (frontendCustomer.companySize !== undefined) {
    backendCustomer.company_size = frontendCustomer.companySize;
  }
  
  if (frontendCustomer.totalSize !== undefined) {
    backendCustomer.total_size = frontendCustomer.totalSize;
  }
  
  if (frontendCustomer.seniorThreeSize !== undefined) {
    backendCustomer.senior_three_size = frontendCustomer.seniorThreeSize;
  }
  
  if (frontendCustomer.annualRevenue !== undefined) {
    backendCustomer.annual_revenue = frontendCustomer.annualRevenue;
  }
  
  if (frontendCustomer.website !== undefined) {
    backendCustomer.website = frontendCustomer.website;
  }
  
  if (frontendCustomer.phone !== undefined) {
    backendCustomer.phone = frontendCustomer.phone;
  }
  
  if (frontendCustomer.fax !== undefined) {
    backendCustomer.fax = frontendCustomer.fax;
  }
  
  if (frontendCustomer.address !== undefined) {
    backendCustomer.address = frontendCustomer.address;
  }
  
  if (frontendCustomer.city !== undefined) {
    backendCustomer.city = frontendCustomer.city;
  }
  
  if (frontendCustomer.state !== undefined) {
    backendCustomer.state = frontendCustomer.state;
  }
  
  if (frontendCustomer.country !== undefined) {
    backendCustomer.country = frontendCustomer.country;
  }
  
  if (frontendCustomer.zipcode !== undefined) {
    backendCustomer.zipcode = frontendCustomer.zipcode;
  }
  
  if (frontendCustomer.notes !== undefined) {
    backendCustomer.notes = frontendCustomer.notes;
  }
  
  if (frontendCustomer.isActive !== undefined) {
    backendCustomer.is_active = frontendCustomer.isActive;
  }
  
  if (frontendCustomer.isPublic !== undefined) {
    backendCustomer.is_public = frontendCustomer.isPublic;
  }
  
  if (frontendCustomer.enteredPublicAt !== undefined) {
    backendCustomer.entered_public_at = frontendCustomer.enteredPublicAt;
  }
  
  if (frontendCustomer.assignedTo !== undefined) {
    backendCustomer.assigned_to = frontendCustomer.assignedTo;
  }
  
  if (frontendCustomer.assignedToType !== undefined) {
    backendCustomer.assigned_to_type = frontendCustomer.assignedToType;
  }
  
  if (frontendCustomer.customerSubtype !== undefined) {
    backendCustomer.customer_subtype = frontendCustomer.customerSubtype;
  }
  
  if (frontendCustomer.relationshipStatus !== undefined) {
    backendCustomer.relationship_status = frontendCustomer.relationshipStatus;
  }
  
  if (frontendCustomer.extraData !== undefined) {
    backendCustomer.extra_data = frontendCustomer.extraData;
  }
  
  return backendCustomer;
};

/**
 * 将后端Customer对象转换为前端期望的格式
 * @param backendCustomer 后端Customer对象
 * @returns 前端Customer对象
 */
export const mapBackendToFrontendCustomer = (backendCustomer: any): Customer => {
  return {
    id: backendCustomer.id,
    customerName: backendCustomer.customer_name || '',
    customerType: backendCustomer.customer_type || 'company',
    industry: backendCustomer.industry || '',
    companySize: backendCustomer.company_size || '',
  totalSize: backendCustomer.total_size,
  seniorThreeSize: backendCustomer.senior_three_size,
  annualRevenue: backendCustomer.annual_revenue,
    website: backendCustomer.website || '',
    phone: backendCustomer.phone || '',
    fax: backendCustomer.fax || '',
    address: backendCustomer.address || '',
    city: backendCustomer.city || '',
    state: backendCustomer.state || '',
    country: backendCustomer.country || '',
    zipcode: backendCustomer.zipcode || '',
    notes: backendCustomer.notes || '',
    assignedTo: backendCustomer.assigned_to,
    assignedToType: backendCustomer.assigned_to_type || 'crm',
    isActive: backendCustomer.is_active !== undefined ? backendCustomer.is_active : true,
    isPublic: backendCustomer.is_public || false,
    enteredPublicAt: backendCustomer.entered_public_at,
    customerSubtype: backendCustomer.customer_subtype,
    relationshipStatus: backendCustomer.relationship_status,
    createdAt: backendCustomer.created_at,
    updatedAt: backendCustomer.updated_at,
    extraData: backendCustomer.extra_data
  };
};










/**
 * 将前端Contact对象转换为后端期望的格式
 * @param frontendContact 前端Contact对象
 * @returns 后端期望的Contact对象
 */
export const mapFrontendToBackendContact = (frontendContact: Partial<Contact>): any => {
  const backendContact: any = {};

  if (frontendContact.name !== undefined) {
    backendContact.name = frontendContact.name;
  }

  if (frontendContact.email !== undefined) {
    backendContact.email = frontendContact.email;
  }

  if (frontendContact.phone !== undefined) {
    backendContact.phone = frontendContact.phone;
  }

  if (frontendContact.mobile !== undefined) {
    backendContact.mobile = frontendContact.mobile;
  }

  if (frontendContact.jobTitle !== undefined) {
    backendContact.job_title = frontendContact.jobTitle;
  }

  if (frontendContact.department !== undefined) {
    backendContact.department = frontendContact.department;
  }

  if (frontendContact.birthday !== undefined) {
    backendContact.birthday = frontendContact.birthday;
  }

  if (frontendContact.notes !== undefined) {
    backendContact.notes = frontendContact.notes;
  }

  if (frontendContact.isPrimary !== undefined) {
    backendContact.is_primary = frontendContact.isPrimary;
  }

  if (frontendContact.customerId !== undefined) {
    backendContact.customer_id = frontendContact.customerId;
  }

  if (frontendContact.assignedTo !== undefined) {
    backendContact.assigned_to = frontendContact.assignedTo;
  }

  if (frontendContact.extraData !== undefined) {
    backendContact.extra_data = frontendContact.extraData;
  }

  return backendContact;
};

/**
 * 将后端Contact对象转换为前端期望的格式
 * @param backendContact 后端Contact对象
 * @returns 前端Contact对象
 */
export const mapBackendToFrontendContact = (backendContact: any): Contact => {
  return {
    id: backendContact.id,
    name: backendContact.name || '',
    email: backendContact.email || '',
    phone: backendContact.phone || '',
    mobile: backendContact.mobile || '',
    jobTitle: backendContact.job_title || '',
    department: backendContact.department || '',
    birthday: backendContact.birthday || '',
    notes: backendContact.notes || '',
    isPrimary: backendContact.is_primary || false,
    customerId: backendContact.customer_id || 0,
    assignedTo: backendContact.assigned_to,
    createdAt: backendContact.created_at,
    updatedAt: backendContact.updated_at,
    extraData: backendContact.extra_data
  };
};





/**
 * 将前端FollowUp对象转换为后端期望的格式
 * @param frontendFollowUp 前端FollowUp对象
 * @returns 后端期望的FollowUp对象
 */
export const mapFrontendToBackendFollowUp = (frontendFollowUp: Partial<FollowUp>): any => {
  const backendFollowUp: any = {};

  if (frontendFollowUp.subject !== undefined) {
    backendFollowUp.subject = frontendFollowUp.subject;
  }

  if (frontendFollowUp.content !== undefined) {
    backendFollowUp.content = frontendFollowUp.content;
  }

  if (frontendFollowUp.followUpType !== undefined) {
    backendFollowUp.follow_up_type = frontendFollowUp.followUpType;
  }

  if (frontendFollowUp.followUpStatus !== undefined) {
    backendFollowUp.follow_up_status = frontendFollowUp.followUpStatus;
  }

  if (frontendFollowUp.scheduledTime !== undefined) {
    backendFollowUp.scheduled_time = frontendFollowUp.scheduledTime;
  }

  if (frontendFollowUp.completedTime !== undefined) {
    backendFollowUp.completed_time = frontendFollowUp.completedTime;
  }

  if (frontendFollowUp.leadId !== undefined) {
    backendFollowUp.lead_id = frontendFollowUp.leadId;
  }

  if (frontendFollowUp.customerId !== undefined) {
    backendFollowUp.customer_id = frontendFollowUp.customerId;
  }

  if (frontendFollowUp.contactId !== undefined) {
    backendFollowUp.contact_id = frontendFollowUp.contactId;
  }

  if (frontendFollowUp.opportunityId !== undefined) {
    backendFollowUp.opportunity_id = frontendFollowUp.opportunityId;
  }

  if (frontendFollowUp.assignedTo !== undefined) {
    backendFollowUp.assigned_to = frontendFollowUp.assignedTo;
  }

  if (frontendFollowUp.extraData !== undefined) {
    backendFollowUp.extra_data = frontendFollowUp.extraData;
  }

  return backendFollowUp;
};

/**
 * 将后端FollowUp对象转换为前端期望的格式
 * @param backendFollowUp 后端FollowUp对象
 * @returns 前端FollowUp对象
 */
export const mapBackendToFrontendFollowUp = (backendFollowUp: any): FollowUp => {
  return {
    id: backendFollowUp.id,
    subject: backendFollowUp.subject || '',
    content: backendFollowUp.content || '',
    followUpType: backendFollowUp.follow_up_type || '',
    followUpStatus: backendFollowUp.follow_up_status || '',
    scheduledTime: backendFollowUp.scheduled_time || '',
    completedTime: backendFollowUp.completed_time || '',
    leadId: backendFollowUp.lead_id,
    customerId: backendFollowUp.customer_id,
    contactId: backendFollowUp.contact_id,
    opportunityId: backendFollowUp.opportunity_id,
    assignedTo: backendFollowUp.assigned_to,
    createdAt: backendFollowUp.created_at,
    updatedAt: backendFollowUp.updated_at,
    extraData: backendFollowUp.extra_data
  };
};






/**
 * 将前端PublicCustomer对象转换为后端期望的格式
 * @param frontendPublicCustomer 前端PublicCustomer对象
 * @returns 后端期望的PublicCustomer对象
 */
export const mapFrontendToBackendPublicCustomer = (frontendPublicCustomer: Partial<PublicCustomer>): any => {
  const backendPublicCustomer: any = {};

  if (frontendPublicCustomer.customerName !== undefined) {
    backendPublicCustomer.customer_name = frontendPublicCustomer.customerName;
  }

  if (frontendPublicCustomer.customerType !== undefined) {
    backendPublicCustomer.customer_type = frontendPublicCustomer.customerType;
  }

  if (frontendPublicCustomer.industry !== undefined) {
    backendPublicCustomer.industry = frontendPublicCustomer.industry;
  }

  if (frontendPublicCustomer.companySize !== undefined) {
    backendPublicCustomer.company_size = frontendPublicCustomer.companySize;
  }

  if (frontendPublicCustomer.annualRevenue !== undefined) {
    backendPublicCustomer.annual_revenue = frontendPublicCustomer.annualRevenue;
  }

  if (frontendPublicCustomer.website !== undefined) {
    backendPublicCustomer.website = frontendPublicCustomer.website;
  }

  if (frontendPublicCustomer.phone !== undefined) {
    backendPublicCustomer.phone = frontendPublicCustomer.phone;
  }

  if (frontendPublicCustomer.fax !== undefined) {
    backendPublicCustomer.fax = frontendPublicCustomer.fax;
  }

  if (frontendPublicCustomer.address !== undefined) {
    backendPublicCustomer.address = frontendPublicCustomer.address;
  }

  if (frontendPublicCustomer.city !== undefined) {
    backendPublicCustomer.city = frontendPublicCustomer.city;
  }

  if (frontendPublicCustomer.state !== undefined) {
    backendPublicCustomer.state = frontendPublicCustomer.state;
  }

  if (frontendPublicCustomer.country !== undefined) {
    backendPublicCustomer.country = frontendPublicCustomer.country;
  }

  if (frontendPublicCustomer.zipcode !== undefined) {
    backendPublicCustomer.zipcode = frontendPublicCustomer.zipcode;
  }

  if (frontendPublicCustomer.notes !== undefined) {
    backendPublicCustomer.notes = frontendPublicCustomer.notes;
  }

  if (frontendPublicCustomer.isActive !== undefined) {
    backendPublicCustomer.is_active = frontendPublicCustomer.isActive;
  }

  if (frontendPublicCustomer.isPublic !== undefined) {
    backendPublicCustomer.is_public = frontendPublicCustomer.isPublic;
  }

  if (frontendPublicCustomer.assignedTo !== undefined) {
    backendPublicCustomer.assigned_to = frontendPublicCustomer.assignedTo;
  }

  if (frontendPublicCustomer.assignedToType !== undefined) {
    backendPublicCustomer.assigned_to_type = frontendPublicCustomer.assignedToType;
  }

  if (frontendPublicCustomer.extraData !== undefined) {
    backendPublicCustomer.extra_data = frontendPublicCustomer.extraData;
  }

  return backendPublicCustomer;
};

/**
 * 将后端PublicCustomer对象转换为前端期望的格式
 * @param backendPublicCustomer 后端PublicCustomer对象
 * @returns 前端PublicCustomer对象
 */
export const mapBackendToFrontendPublicCustomer = (backendPublicCustomer: any): PublicCustomer => {
  return {
    id: backendPublicCustomer.id,
    customerName: backendPublicCustomer.customer_name || '',
    customerType: backendPublicCustomer.customer_type || 'company',
    industry: backendPublicCustomer.industry || '',
    companySize: backendPublicCustomer.company_size || 0,
    annualRevenue: backendPublicCustomer.annual_revenue,
    website: backendPublicCustomer.website || '',
    phone: backendPublicCustomer.phone || '',
    fax: backendPublicCustomer.fax || '',
    address: backendPublicCustomer.address || '',
    city: backendPublicCustomer.city || '',
    state: backendPublicCustomer.state || '',
    country: backendPublicCustomer.country || '',
    zipcode: backendPublicCustomer.zipcode || '',
    notes: backendPublicCustomer.notes || '',
    isActive: backendPublicCustomer.is_active !== undefined ? backendPublicCustomer.is_active : true,
    isPublic: backendPublicCustomer.is_public || false,
    assignedTo: backendPublicCustomer.assigned_to,
    assignedToType: backendPublicCustomer.assigned_to_type || 'crm',
    createdAt: backendPublicCustomer.created_at,
    updatedAt: backendPublicCustomer.updated_at,
    extraData: backendPublicCustomer.extra_data
  };
};







/**
 * 将前端Opportunity对象转换为后端期望的格式
 * @param frontendOpportunity 前端Opportunity对象
 * @returns 后端期望的Opportunity对象
 */
export const mapFrontendToBackendOpportunity = (frontendOpportunity: Partial<Opportunity>): any => {
  const backendOpportunity: any = {};

  if (frontendOpportunity.opportunityName !== undefined) {
    backendOpportunity.name = frontendOpportunity.opportunityName;
  }

  if (frontendOpportunity.description !== undefined) {
    backendOpportunity.description = frontendOpportunity.description;
  }

  if (frontendOpportunity.opportunityStage !== undefined) {
    backendOpportunity.opportunity_stage = frontendOpportunity.opportunityStage;
  }

  if (frontendOpportunity.expectedCloseDate !== undefined) {
    backendOpportunity.expected_close_date = frontendOpportunity.expectedCloseDate;
  }

  // if (frontendOpportunity.probability !== undefined) {
  //   backendOpportunity.probability = frontendOpportunity.probability;
  // }
  // 处理概率字段：前端小数（如0.2）转换为后端整数（如20）
  if (frontendOpportunity.probability !== undefined) {
    if (typeof frontendOpportunity.probability === 'number') {
      backendOpportunity.probability = Math.round(frontendOpportunity.probability * 100); // 转换为整数存储
    } else {
      backendOpportunity.probability = frontendOpportunity.probability;
    }
  }

  if (frontendOpportunity.amount !== undefined) {
    backendOpportunity.amount = frontendOpportunity.amount;
  }

  if (frontendOpportunity.currency !== undefined) {
    backendOpportunity.currency = frontendOpportunity.currency;
  }

  if (frontendOpportunity.customerId !== undefined) {
    backendOpportunity.customer_id = frontendOpportunity.customerId;
  }

  if (frontendOpportunity.contactId !== undefined) {
    backendOpportunity.contact_id = frontendOpportunity.contactId;
  }

  if (frontendOpportunity.assignedTo !== undefined) {
    backendOpportunity.assigned_to = frontendOpportunity.assignedTo;
  }

  if (frontendOpportunity.extraData !== undefined) {
    backendOpportunity.extra_data = frontendOpportunity.extraData;
  }
  // 添加项目类别字段映射
  if (frontendOpportunity.projectCategory !== undefined) {
    backendOpportunity.project_category = frontendOpportunity.projectCategory;
  }

  return backendOpportunity;
};

/**
 * 将后端Opportunity对象转换为前端期望的格式
 * @param backendOpportunity 后端Opportunity对象
 * @returns 前端Opportunity对象
 */
export const mapBackendToFrontendOpportunity = (backendOpportunity: any): Opportunity => {
  // 处理嵌套的联系人数组
  let mappedContacts: any[] = [];
  if (backendOpportunity.contacts && Array.isArray(backendOpportunity.contacts)) {
    mappedContacts = backendOpportunity.contacts.map((contact: any) => mapBackendToFrontendContact(contact));
  }
  
  // 处理嵌套的合同数组
  let mappedContracts: any[] = [];
  if (backendOpportunity.contracts && Array.isArray(backendOpportunity.contracts)) {
    mappedContracts = backendOpportunity.contracts.map((contract: any) => mapBackendToFrontendContract(contract));
  }
  
  return {
    id: backendOpportunity.id,
    opportunityName: backendOpportunity.name || '',
    description: backendOpportunity.description || '',
    opportunityStage: backendOpportunity.opportunity_stage || '',
    expectedCloseDate: backendOpportunity.expected_close_date || '',
    // 处理概率字段：后端整数（如20）转换为前端小数（如0.2）
    probability: backendOpportunity.probability !== undefined && typeof backendOpportunity.probability === 'number' 
      ? backendOpportunity.probability / 100 
      : backendOpportunity.probability || 0,
    amount: backendOpportunity.amount || 0,
    currency: backendOpportunity.currency || 'CNY',
    customerId: backendOpportunity.customer_id || 0,
    contactId: backendOpportunity.contact_id,
    assignedTo: backendOpportunity.assigned_to,
    createdAt: backendOpportunity.created_at,
    updatedAt: backendOpportunity.updated_at,
    extraData: backendOpportunity.extra_data,
    // 添加项目类别字段映射
    projectCategory: backendOpportunity.project_category || '',
    // 添加嵌套的联系人和合同
    contacts: mappedContacts,
    contracts: mappedContracts
  };
};





/**
 * 将前端Contract对象转换为后端期望的格式
 * @param frontendContract 前端Contract对象
 * @returns 后端期望的Contract对象
 */
export const mapFrontendToBackendContract = (frontendContract: Partial<Contract>): any => {
  // 首先复制所有字段，保留tempAttachments、sessionId等特殊字段
  const backendContract: any = { ...frontendContract };

  if (frontendContract.contractNumber !== undefined) {
    backendContract.contract_number = frontendContract.contractNumber;
    delete backendContract.contractNumber;
  }

  if (frontendContract.name !== undefined) {
    backendContract.name = frontendContract.name;
  } else if (frontendContract.contractName !== undefined) {
    backendContract.name = frontendContract.contractName;
    delete backendContract.contractName;
  }

  if (frontendContract.description !== undefined) {
    backendContract.description = frontendContract.description;
  }

  if (frontendContract.amount !== undefined) {
    backendContract.amount = frontendContract.amount;
  }

  if (frontendContract.currency !== undefined) {
    backendContract.currency = frontendContract.currency;
  }

  if (frontendContract.signingDate !== undefined) {
    if (typeof frontendContract.signingDate === 'string') {
      // 如果已经是字符串，直接使用
      backendContract.signing_date = frontendContract.signingDate;
    } else if (typeof frontendContract.signingDate === 'object' && 'format' in frontendContract.signingDate) {
      // 如果是moment对象，格式化为YYYY-MM-DD
      backendContract.signing_date = (frontendContract.signingDate as any).format('YYYY-MM-DD');
    }
    delete backendContract.signingDate;
  }

  if (frontendContract.effectiveDate !== undefined) {
    backendContract.effective_date = frontendContract.effectiveDate;
    delete backendContract.effectiveDate;
  }

  if (frontendContract.expirationDate !== undefined) {
    backendContract.expiration_date = frontendContract.expirationDate;
    delete backendContract.expirationDate;
  }

  if (frontendContract.customerId !== undefined) {
    backendContract.customer_id = frontendContract.customerId;
    delete backendContract.customerId;
  }

  if (frontendContract.opportunityId !== undefined) {
    backendContract.opportunity_id = frontendContract.opportunityId;
    delete backendContract.opportunityId;
  }

  if (frontendContract.contactId !== undefined) {
    backendContract.contact_id = frontendContract.contactId;
    delete backendContract.contactId;
  }

  if (frontendContract.assignedTo !== undefined) {
    backendContract.assigned_to = frontendContract.assignedTo;
    delete backendContract.assignedTo;
  }

  if (frontendContract.status !== undefined) {
    backendContract.status = frontendContract.status;
  }

  if (frontendContract.wechatApprovalId !== undefined) {
    backendContract.wechat_approval_id = frontendContract.wechatApprovalId;
    delete backendContract.wechatApprovalId;
  }

  if (frontendContract.eSignProvider !== undefined) {
    backendContract.e_sign_provider = frontendContract.eSignProvider;
    delete backendContract.eSignProvider;
  }

  if (frontendContract.eSignContractId !== undefined) {
    backendContract.e_sign_contract_id = frontendContract.eSignContractId;
    delete backendContract.eSignContractId;
  }

  if (frontendContract.approvalThirdNo !== undefined) {
    backendContract.approval_third_no = frontendContract.approvalThirdNo;
    delete backendContract.approvalThirdNo;
  }

  if (frontendContract.approvalTemplateId !== undefined) {
    backendContract.approval_template_id = frontendContract.approvalTemplateId;
    delete backendContract.approvalTemplateId;
  }

  if (frontendContract.approvalInitiatedAt !== undefined) {
    backendContract.approval_initiated_at = frontendContract.approvalInitiatedAt;
    delete backendContract.approvalInitiatedAt;
  }

  if (frontendContract.extraData !== undefined) {
    backendContract.extra_data = frontendContract.extraData;
    delete backendContract.extraData;
  }

  return backendContract;
};

/**
 * 将后端Contract对象转换为前端期望的格式
 * @param backendContract 后端Contract对象
 * @returns 前端Contract对象
 */
export const mapBackendToFrontendContract = (backendContract: any): Contract => {
  return {
    id: backendContract.id,
    name: backendContract.name || '',
    contractNumber: backendContract.contract_number || '',
    contractName: backendContract.name || '',
    description: backendContract.description || '',
    amount: backendContract.amount || 0,
    currency: backendContract.currency || 'CNY',
    signingDate: backendContract.signing_date || '',
    effectiveDate: backendContract.effective_date || '',
    expirationDate: backendContract.expiration_date || '',
    customerId: backendContract.customer_id || 0,
    opportunityId: backendContract.opportunity_id,
    contactId: backendContract.contact_id,
    assignedTo: backendContract.assigned_to,
    status: backendContract.status || '',
    wechatApprovalId: backendContract.wechat_approval_id || '',
    eSignProvider: backendContract.e_sign_provider || '',
    eSignContractId: backendContract.e_sign_contract_id || '',
    // 企微审批相关字段
    approvalThirdNo: backendContract.approval_third_no || '',
    approvalTemplateId: backendContract.approval_template_id || '',
    approvalInitiatedAt: backendContract.approval_initiated_at || '',
    createdAt: backendContract.created_at,
    updatedAt: backendContract.updated_at,
    extraData: backendContract.extra_data
  };
};






/**
 * 将前端Invoice对象转换为后端期望的格式
 * @param frontendInvoice 前端Invoice对象
 * @returns 后端期望的Invoice对象
 */
export const mapFrontendToBackendInvoice = (frontendInvoice: Partial<Invoice>): any => {
  const backendInvoice: any = {};

  if (frontendInvoice.invoiceNumber !== undefined) {
    backendInvoice.invoice_number = frontendInvoice.invoiceNumber;
  }

  if (frontendInvoice.amount !== undefined) {
    backendInvoice.amount = frontendInvoice.amount;
  }

  if (frontendInvoice.currency !== undefined) {
    backendInvoice.currency = frontendInvoice.currency;
  }

  if (frontendInvoice.issueDate !== undefined) {
    backendInvoice.issue_date = frontendInvoice.issueDate;
  }

  if (frontendInvoice.dueDate !== undefined) {
    backendInvoice.due_date = frontendInvoice.dueDate;
  }

  if (frontendInvoice.customerId !== undefined) {
    backendInvoice.customer_id = frontendInvoice.customerId;
  }

  if (frontendInvoice.contractId !== undefined) {
    backendInvoice.contract_id = frontendInvoice.contractId;
  }

  if (frontendInvoice.orderId !== undefined) {
    backendInvoice.order_id = frontendInvoice.orderId;
  }

  if (frontendInvoice.status !== undefined) {
    backendInvoice.status = frontendInvoice.status;
  }

  if (frontendInvoice.notes !== undefined) {
    backendInvoice.notes = frontendInvoice.notes;
  }

  if (frontendInvoice.assignedTo !== undefined) {
    backendInvoice.assigned_to = frontendInvoice.assignedTo;
  }

  if (frontendInvoice.invoiceType !== undefined) {
    backendInvoice.invoice_type = frontendInvoice.invoiceType;
  }

  return backendInvoice;
};

/**
 * 将后端Invoice对象转换为前端期望的格式
 * @param backendInvoice 后端Invoice对象
 * @returns 前端Invoice对象
 */
export const mapBackendToFrontendInvoice = (backendInvoice: any): Invoice => {
  return {
    id: backendInvoice.id,
    invoiceNumber: backendInvoice.invoice_number || '',
    amount: backendInvoice.amount || 0,
    currency: backendInvoice.currency || 'CNY',
    issueDate: backendInvoice.issue_date || '',
    dueDate: backendInvoice.due_date || '',
    customerId: backendInvoice.customer_id || 0,
    contractId: backendInvoice.contract_id,
    orderId: backendInvoice.order_id,
    status: backendInvoice.status || '',
    notes: backendInvoice.notes || '',
    assignedTo: backendInvoice.assigned_to,
    invoiceType: backendInvoice.invoice_type || 'normal',
    createdAt: backendInvoice.created_at,
    updatedAt: backendInvoice.updated_at
  };
};












/**
 * 将前端Order对象转换为后端期望的格式
 * @param frontendOrder 前端Order对象
 * @returns 后端期望的Order对象
 */
export const mapFrontendToBackendOrder = (frontendOrder: Partial<Order>): any => {
  const backendOrder: any = {};

  // 字段映射
  if (frontendOrder.orderNumber !== undefined) {
    backendOrder.order_number = frontendOrder.orderNumber;
  }

  if (frontendOrder.description !== undefined) {
    backendOrder.description = frontendOrder.description;
  }

  if (frontendOrder.amount !== undefined) {
    backendOrder.amount = frontendOrder.amount;
  }

  if (frontendOrder.currency !== undefined) {
    backendOrder.currency = frontendOrder.currency;
  }

  if (frontendOrder.orderDate !== undefined) {
    backendOrder.order_date = frontendOrder.orderDate;
  }

  if (frontendOrder.expectedDeliveryDate !== undefined) {
    backendOrder.expected_delivery_date = frontendOrder.expectedDeliveryDate;
  }

  if (frontendOrder.actualDeliveryDate !== undefined) {
    backendOrder.actual_delivery_date = frontendOrder.actualDeliveryDate;
  }

  if (frontendOrder.customerId !== undefined) {
    backendOrder.customer_id = frontendOrder.customerId;
  }

  if (frontendOrder.contactId !== undefined) {
    backendOrder.contact_id = frontendOrder.contactId;
  }

  if (frontendOrder.contractId !== undefined) {
    backendOrder.contract_id = frontendOrder.contractId;
  }

  if (frontendOrder.assignedTo !== undefined) {
    backendOrder.assigned_to = frontendOrder.assignedTo;
  }

  if (frontendOrder.status !== undefined) {
    backendOrder.status = frontendOrder.status;
  }

  if (frontendOrder.extraData !== undefined) {
    backendOrder.extra_data = frontendOrder.extraData;
  }

  return backendOrder;
};

/**
 * 将后端Order对象转换为前端期望的格式
 * @param backendOrder 后端Order对象
 * @returns 前端Order对象
 */
export const mapBackendToFrontendOrder = (backendOrder: any): Order => {
  return {
    id: backendOrder.id,
    orderNumber: backendOrder.order_number || '',
    description: backendOrder.description || '',
    amount: backendOrder.amount || 0,
    currency: backendOrder.currency || 'CNY',
    orderDate: backendOrder.order_date || '',
    expectedDeliveryDate: backendOrder.expected_delivery_date || '',
    actualDeliveryDate: backendOrder.actual_delivery_date || '',
    customerName: backendOrder.customer_name || backendOrder.customerName || '',
    contractName: backendOrder.contract_name || backendOrder.contractName || '',
    ownerUsername: backendOrder.owner_username || backendOrder.ownerUsername || '',
    customerId: backendOrder.customer_id || 0,
    contactId: backendOrder.contact_id,
    contractId: backendOrder.contract_id,
    assignedTo: backendOrder.assigned_to,
    status: backendOrder.status || 'pending',
    createdAt: backendOrder.created_at,
    updatedAt: backendOrder.updated_at,
    extraData: backendOrder.extra_data,
    customer: backendOrder.customer ? mapBackendToFrontendCustomer(backendOrder.customer) : undefined,
    contract: backendOrder.contract ? mapBackendToFrontendContract(backendOrder.contract) : undefined
  };
};

/**
 * 将前端Product对象转换为后端期望的格式
 * @param frontendProduct 前端Product对象
 * @returns 后端期望的Product对象
 */
export const mapFrontendToBackendProduct = (frontendProduct: Partial<Product>): any => {
  const backendProduct: any = {};

  // 字段映射
  if (frontendProduct.productCode !== undefined) {
    backendProduct.product_code = frontendProduct.productCode;
  }

  if (frontendProduct.productName !== undefined) {
    backendProduct.name = frontendProduct.productName;
  }

  if (frontendProduct.description !== undefined) {
    backendProduct.description = frontendProduct.description;
  }

  if (frontendProduct.category !== undefined) {
    backendProduct.category = frontendProduct.category;
  }

  if (frontendProduct.brand !== undefined) {
    backendProduct.brand = frontendProduct.brand;
  }

  if (frontendProduct.model !== undefined) {
    backendProduct.model = frontendProduct.model;
  }

  if (frontendProduct.unit !== undefined) {
    backendProduct.unit = frontendProduct.unit;
  }

  if (frontendProduct.unitPrice !== undefined) {
    backendProduct.unit_price = frontendProduct.unitPrice;
  }

  if (frontendProduct.currency !== undefined) {
    backendProduct.currency = frontendProduct.currency;
  }

  if (frontendProduct.stockQuantity !== undefined) {
    backendProduct.stock_quantity = frontendProduct.stockQuantity;
  }

  if (frontendProduct.minStockLevel !== undefined) {
    backendProduct.min_stock_level = frontendProduct.minStockLevel;
  }

  if (frontendProduct.status !== undefined) {
    backendProduct.status = frontendProduct.status;
  }

  if (frontendProduct.assignedTo !== undefined) {
    backendProduct.assigned_to = frontendProduct.assignedTo;
  }

  if (frontendProduct.extraData !== undefined) {
    backendProduct.extra_data = frontendProduct.extraData;
  }

  return backendProduct;
};

/**
 * 将后端Product对象转换为前端期望的格式
 * @param backendProduct 后端Product对象
 * @returns 前端Product对象
 */
export const mapBackendToFrontendProduct = (backendProduct: any): Product => {
  return {
    id: backendProduct.id,
    productCode: backendProduct.product_code || '',
    productName: backendProduct.name || '',
    description: backendProduct.description || '',
    category: backendProduct.category || '',
    brand: backendProduct.brand || '',
    model: backendProduct.model || '',
    unit: backendProduct.unit || '',
    unitPrice: backendProduct.unit_price || 0,
    currency: backendProduct.currency || 'CNY',
    stockQuantity: backendProduct.stock_quantity || 0,
    minStockLevel: backendProduct.min_stock_level || 0,
    status: backendProduct.status || 'active',
    createdAt: backendProduct.created_at,
    updatedAt: backendProduct.updated_at,
    assignedTo: backendProduct.assigned_to,
    extraData: backendProduct.extra_data
  };
};

/**
 * 将前端Lead对象转换为后端期望的格式
 * @param frontendLead 前端Lead对象
 * @returns 后端期望的Lead对象
 */
export const mapFrontendToBackendLead = (frontendLead: Partial<Lead>): any => {
  const backendLead: any = {};

  if (frontendLead.company !== undefined) {
    backendLead.company = frontendLead.company;
  }

  if (frontendLead.contactName !== undefined) {
    backendLead.contact_name = frontendLead.contactName;
  }

  if (frontendLead.email !== undefined) {
    backendLead.email = frontendLead.email;
  }

  if (frontendLead.phone !== undefined) {
    backendLead.phone = frontendLead.phone;
  }

  if (frontendLead.website !== undefined) {
    backendLead.website = frontendLead.website;
  }

  if (frontendLead.industry !== undefined) {
    backendLead.industry = frontendLead.industry;
  }

  if (frontendLead.leadSource !== undefined) {
    backendLead.lead_source = frontendLead.leadSource;
  }

  if (frontendLead.leadStatus !== undefined) {
    backendLead.lead_status = frontendLead.leadStatus;
  }

  if (frontendLead.leadScore !== undefined) {
    backendLead.lead_score = frontendLead.leadScore;
  }

  if (frontendLead.notes !== undefined) {
    backendLead.notes = frontendLead.notes;
  }

  if (frontendLead.assignedTo !== undefined) {
    backendLead.assigned_to = frontendLead.assignedTo;
  }

  if (frontendLead.assignedToType !== undefined) {
    backendLead.assigned_to_type = frontendLead.assignedToType;
  }

  if (frontendLead.isConverted !== undefined) {
    backendLead.is_converted = frontendLead.isConverted;
  }

  if (frontendLead.convertedCustomerId !== undefined) {
    backendLead.converted_customer_id = frontendLead.convertedCustomerId;
  }

  if (frontendLead.extraData !== undefined) {
    backendLead.extra_data = frontendLead.extraData;
  }

  return backendLead;
};

/**
 * 将后端Lead对象转换为前端期望的格式
 * @param backendLead 后端Lead对象
 * @returns 前端Lead对象
 */
export const mapBackendToFrontendLead = (backendLead: any): Lead => {
  return {
    id: backendLead.id,
    company: backendLead.company || '',
    contactName: backendLead.contact_name || '',
    email: backendLead.email || '',
    phone: backendLead.phone || '',
    website: backendLead.website || '',
    industry: backendLead.industry || '',
    leadSource: backendLead.lead_source || '',
    leadStatus: backendLead.lead_status || 'new',
    leadScore: backendLead.lead_score || 0,
    notes: backendLead.notes || '',
    assignedTo: backendLead.assigned_to,
    assignedToType: backendLead.assigned_to_type || 'crm',
    isConverted: backendLead.is_converted || false,
    convertedCustomerId: backendLead.converted_customer_id,
    createdAt: backendLead.created_at,
    updatedAt: backendLead.updated_at,
    extraData: backendLead.extra_data
  };
};




/**
 * 临时文件上传结果映射函数
 * @param frontendData 前端临时文件数据
 * @returns 后端期望的临时文件数据
 */
export const mapFrontendToBackendTempFile = (frontendData: any): any => {
  const backendData: any = {};

  // 基本字段映射
  if (frontendData.tempFileId !== undefined) {
    backendData.temp_file_id = frontendData.tempFileId;
  }
  if (frontendData.fileName !== undefined) {
    backendData.file_name = frontendData.fileName;
  }
  if (frontendData.fileSize !== undefined) {
    backendData.file_size = frontendData.fileSize;
  }
  if (frontendData.fileType !== undefined) {
    backendData.file_type = frontendData.fileType;
  }
  if (frontendData.description !== undefined) {
    backendData.description = frontendData.description;
  }

  return backendData;
};


/**
 * 将后端返回的临时文件数据转换为前端期望的格式
 * @param backendData 后端返回的临时文件数据
 * @returns 前端期望的临时文件数据
 */
export const mapBackendToFrontendTempFile = (backendData: any): any => {
  const frontendData: any = {};

  // 基本字段映射
  if (backendData.temp_file_id !== undefined) {
    frontendData.tempFileId = backendData.temp_file_id;
  }
  if (backendData.file_name !== undefined) {
    frontendData.fileName = backendData.file_name;
  }
  if (backendData.file_size !== undefined) {
    frontendData.fileSize = backendData.file_size;
  }
  if (backendData.file_type !== undefined) {
    frontendData.fileType = backendData.file_type;
  }
  if (backendData.description !== undefined) {
    frontendData.description = backendData.description;
  }
  if (backendData.original_name !== undefined) {
    frontendData.originalName = backendData.original_name;
  }
  if (backendData.storage_path !== undefined) {
    frontendData.storagePath = backendData.storage_path;
  }
  if (backendData.content_type !== undefined) {
    frontendData.contentType = backendData.content_type;
  }
  if (backendData.storage_type !== undefined) {
    frontendData.storageType = backendData.storage_type;
  }

  return frontendData;
};



/**
 * 会话数据映射函数
 * @param frontendData 前端会话数据
 * @returns 后端期望的会话数据
 */
export const mapFrontendToBackendSession = (frontendData: any): any => {
  const backendData: any = {};

  // 基本字段映射
  if (frontendData.sessionId !== undefined) {
    backendData.session_id = frontendData.sessionId;
  }
  if (frontendData.userId !== undefined) {
    backendData.user_id = frontendData.userId;
  }
  if (frontendData.businessType !== undefined) {
    backendData.business_type = frontendData.businessType;
  }
  if (frontendData.businessId !== undefined) {
    backendData.business_id = frontendData.businessId;
  }
  if (frontendData.operationType !== undefined) {
    backendData.operation_type = frontendData.operationType;
  }
  if (frontendData.createdAt !== undefined) {
    backendData.created_at = frontendData.createdAt;
  }
  if (frontendData.expiresAt !== undefined) {
    backendData.expires_at = frontendData.expiresAt;
  }

  return backendData;
};



/**
 * 将后端返回的会话数据转换为前端期望的格式
 * @param backendData 后端返回的会话数据
 * @returns 前端期望的会话数据
 */
export const mapBackendToFrontendSession = (backendData: any): any => {
  const frontendData: any = {};

  // 基本字段映射
  if (backendData.session_id !== undefined) {
    frontendData.sessionId = backendData.session_id;
  }
  if (backendData.user_id !== undefined) {
    frontendData.userId = backendData.user_id;
  }
  if (backendData.business_type !== undefined) {
    frontendData.businessType = backendData.business_type;
  }
  if (backendData.business_id !== undefined) {
    frontendData.businessId = backendData.business_id;
  }
  if (backendData.operation_type !== undefined) {
    frontendData.operationType = backendData.operation_type;
  }
  if (backendData.created_at !== undefined) {
    frontendData.createdAt = backendData.created_at;
  }
  if (backendData.expires_at !== undefined) {
    frontendData.expiresAt = backendData.expires_at;
  }

  return frontendData;
};





/**
 * 批量映射函数，处理数组数据
 * @param dataArray 数据数组
 * @param mapper 映射函数
 * @returns 映射后的数组
 */
const mapArrayData = (dataArray: any[], mapper: (item: any) => any): any[] => {
  try {
    return dataArray.map(item => mapper(item));
  } catch (error) {
    console.error('Error mapping array data:', error);
    return dataArray;
  }
};

/**
 * 判断是否为数组
 * @param data 数据
 * @returns 是否为数组
 */
const isArray = (data: any): boolean => {
  return Array.isArray(data);
};

/**
 * 判断是否为对象（非数组，非null）
 * @param data 数据
 * @returns 是否为对象
 */
const isObject = (data: any): boolean => {
  return typeof data === 'object' && data !== null && !Array.isArray(data);
};

/**
 * 自动映射前端到后端数据（增强版）
 * @param data 需要映射的数据
 * @param dataType 数据类型
 * @returns 映射后的数据
 */
export const autoMapFrontendToBackend = (data: any, dataType: string): any => {
  if (!data) return data;
  
  try {
    // 处理批量导入的特殊格式：{ data: [...] }
    if (isObject(data) && data.data && isArray(data.data)) {
      switch (dataType) {
        case 'user':
          data.data = mapArrayData(data.data, mapFrontendToBackendUser);
          break;
        case 'customer':
          data.data = mapArrayData(data.data, mapFrontendToBackendCustomer);
          break;
        case 'contact':
          data.data = mapArrayData(data.data, mapFrontendToBackendContact);
          break;
        case 'lead':
          data.data = mapArrayData(data.data, mapFrontendToBackendLead);
          break;
        case 'opportunity':
          data.data = mapArrayData(data.data, mapFrontendToBackendOpportunity);
          break;
        case 'contract':
          data.data = mapArrayData(data.data, mapFrontendToBackendContract);
          break;
        case 'invoice':
          data.data = mapArrayData(data.data, mapFrontendToBackendInvoice);
          break;
        case 'order':
          data.data = mapArrayData(data.data, mapFrontendToBackendOrder);
          break;
        case 'product':
          data.data = mapArrayData(data.data, mapFrontendToBackendProduct);
          break;
        case 'followup':
          data.data = mapArrayData(data.data, mapFrontendToBackendFollowUp);
          break;
        case 'publiccustomer':
          data.data = mapArrayData(data.data, mapFrontendToBackendPublicCustomer);
          break;
        case 'tempfile':
          data.data = mapArrayData(data.data, mapFrontendToBackendTempFile);
          break;
        case 'session':
          data.data = mapArrayData(data.data, mapFrontendToBackendSession);
          break;
        default:
          break;
      }
      return data;
    } else if (isArray(data)) {
      // 处理数组数据
      switch (dataType) {
        case 'user':
          return mapArrayData(data, mapFrontendToBackendUser);
        case 'customer':
          return mapArrayData(data, mapFrontendToBackendCustomer);
        case 'contact':
           return mapArrayData(data, mapFrontendToBackendContact);
         case 'lead':
           return mapArrayData(data, mapFrontendToBackendLead);
         case 'opportunity':
           return mapArrayData(data, mapFrontendToBackendOpportunity);
         case 'contract':
           return mapArrayData(data, mapFrontendToBackendContract);
         case 'invoice':
           return mapArrayData(data, mapFrontendToBackendInvoice);
         case 'order':
           return mapArrayData(data, mapFrontendToBackendOrder);
         case 'product':
           return mapArrayData(data, mapFrontendToBackendProduct);
         case 'followup':
           return mapArrayData(data, mapFrontendToBackendFollowUp);
         case 'publiccustomer':
           return mapArrayData(data, mapFrontendToBackendPublicCustomer);
         case 'tempfile':
           return mapArrayData(data, mapFrontendToBackendTempFile);
         case 'session':
            return mapArrayData(data, mapFrontendToBackendSession);
        default:
          return data;
      }
    } else if (isObject(data)) {
      // 处理对象数据
      switch (dataType) {
        case 'user':
          return mapFrontendToBackendUser(data);
        case 'customer':
          return mapFrontendToBackendCustomer(data);
         case 'contact':
           return mapFrontendToBackendContact(data);
         case 'lead':
           return mapFrontendToBackendLead(data);
         case 'opportunity':
           return mapFrontendToBackendOpportunity(data);
         case 'contract':
           return mapFrontendToBackendContract(data);
         case 'invoice':
           return mapFrontendToBackendInvoice(data);
         case 'order':
           return mapFrontendToBackendOrder(data);
         case 'product':
           return mapFrontendToBackendProduct(data);
         case 'followup':
           return mapFrontendToBackendFollowUp(data);
         case 'publiccustomer':
           return mapFrontendToBackendPublicCustomer(data);
        default:
          return data;
      }
    } else {
      // 处理基本数据类型
      return data;
    }
  } catch (error) {
    console.error(`Error mapping frontend to backend for type ${dataType}:`, error);
    return data; // 发生错误时返回原始数据
  }
};

/**
 * 自动映射后端到前端数据（增强版）
 * @param data 需要映射的数据
 * @param dataType 数据类型
 * @returns 映射后的数据
 */
export const autoMapBackendToFrontend = (data: any, dataType: string): any => {
  if (!data) return data;
  
  try {
    // 处理包含results字段的列表数据
    if (isObject(data) && data.results && Array.isArray(data.results)) {
      const mappedResults = data.results.map((item: any) => {
        switch (dataType) {
          case 'user':
            return mapBackendToFrontendUser(item);
          case 'customer':
            return mapBackendToFrontendCustomer(item);
          case 'contact':
            return mapBackendToFrontendContact(item);
          case 'lead':
            return mapBackendToFrontendLead(item);
          case 'opportunity':
            return mapBackendToFrontendOpportunity(item);
          case 'contract':
            return mapBackendToFrontendContract(item);
          case 'invoice':
            return mapBackendToFrontendInvoice(item);
          case 'order':
            return mapBackendToFrontendOrder(item);
          case 'product':
            return mapBackendToFrontendProduct(item);
          case 'followup':
            return mapBackendToFrontendFollowUp(item);
          case 'publiccustomer':
            return mapBackendToFrontendPublicCustomer(item);
          default:
            return item;
        }
      });
      
      return {
        ...data,
        results: mappedResults
      };
    }
    
    // 原有的数组处理逻辑
    if (isArray(data)) {
      // 处理数组数据
      switch (dataType) {
        case 'user':
          return mapArrayData(data, mapBackendToFrontendUser);
        case 'customer':
          return mapArrayData(data, mapBackendToFrontendCustomer);
        case 'contact':
          return mapArrayData(data, mapBackendToFrontendContact);
        case 'lead':
          return mapArrayData(data, mapBackendToFrontendLead);
        case 'opportunity':
          return mapArrayData(data, mapBackendToFrontendOpportunity);
        case 'contract':
          return mapArrayData(data, mapBackendToFrontendContract);
        case 'invoice':
          return mapArrayData(data, mapBackendToFrontendInvoice);
        case 'order':
          return mapArrayData(data, mapBackendToFrontendOrder);
        case 'product':
          return mapArrayData(data, mapBackendToFrontendProduct);
        case 'followup':
          return mapArrayData(data, mapBackendToFrontendFollowUp);
        case 'publiccustomer':
          return mapArrayData(data, mapBackendToFrontendPublicCustomer);
        default:
          return data;
      }
    } else if (isObject(data)) {
      // 处理对象数据
      switch (dataType) {
        case 'user':
          return mapBackendToFrontendUser(data);
        case 'customer':
          return mapBackendToFrontendCustomer(data);
        case 'contact':
          return mapBackendToFrontendContact(data);
        case 'lead':
          return mapBackendToFrontendLead(data);
        case 'opportunity':
          return mapBackendToFrontendOpportunity(data);
        case 'contract':
          return mapBackendToFrontendContract(data);
        case 'invoice':
          return mapBackendToFrontendInvoice(data);
        case 'order':
          return mapBackendToFrontendOrder(data);
        case 'product':
          return mapBackendToFrontendProduct(data);
        case 'followup':
          return mapBackendToFrontendFollowUp(data);
        case 'publiccustomer':
          return mapBackendToFrontendPublicCustomer(data);
        default:
          return data;
      }
    } else {
      // 处理基本数据类型
      return data;
    }
  } catch (error) {
    console.error(`Error mapping backend to frontend for type ${dataType}:`, error);
    return data; // 发生错误时返回原始数据
  }
};

/**
 * 根据URL和HTTP方法确定数据类型
 * @param url 请求URL
 * @param _method HTTP方法
 * @returns 数据类型字符串
 */
// 修改 determineDataType 函数，添加对 /follow-ups 的支持
export const determineDataType = (url: string, _method: string): string | null => {
  // 检查是否包含特定路径，这些路径不应该被处理
  if (url.includes('/attachments') || url.includes('/create-with-attachments')) {
    return null;
  }
  
  // 检查批量导入接口
  if (url.includes('/bulk-import/validate-json/')) {
    // 从URL中提取实体类型
    const match = url.match(/\/bulk-import\/validate-json\/(\w+)/);
    if (match && match[1]) {
      const entityType = match[1];
      if (entityType === 'customer' || entityType === 'customers') {
        return 'customer';
      } else if (entityType === 'contact' || entityType === 'contacts') {
        return 'contact';
      } else if (entityType === 'lead' || entityType === 'leads') {
        return 'lead';
      } else if (entityType === 'opportunity' || entityType === 'opportunities') {
        return 'opportunity';
      } else if (entityType === 'contract' || entityType === 'contracts') {
        return 'contract';
      } else if (entityType === 'order' || entityType === 'orders') {
        return 'order';
      } else if (entityType === 'product' || entityType === 'products') {
        return 'product';
      } else if (entityType === 'invoice' || entityType === 'invoices') {
        return 'invoice';
      } else if (entityType === 'followup' || entityType === 'followups') {
        return 'followup';
      }
    }
  } else if (url.includes('/bulk-import/import-json/')) {
    // 从URL中提取实体类型
    const match = url.match(/\/bulk-import\/import-json\/(\w+)/);
    if (match && match[1]) {
      const entityType = match[1];
      if (entityType === 'customer' || entityType === 'customers') {
        return 'customer';
      } else if (entityType === 'contact' || entityType === 'contacts') {
        return 'contact';
      } else if (entityType === 'lead' || entityType === 'leads') {
        return 'lead';
      } else if (entityType === 'opportunity' || entityType === 'opportunities') {
        return 'opportunity';
      } else if (entityType === 'contract' || entityType === 'contracts') {
        return 'contract';
      } else if (entityType === 'order' || entityType === 'orders') {
        return 'order';
      } else if (entityType === 'product' || entityType === 'products') {
        return 'product';
      } else if (entityType === 'invoice' || entityType === 'invoices') {
        return 'invoice';
      } else if (entityType === 'followup' || entityType === 'followups') {
        return 'followup';
      }
    }
  }
  
  // 检查复合业务API端点
  if (url.includes('/crm/contacts/for-customer')) {
    return 'contact';
  } else if (url.includes('/crm/contacts/') && url.includes('/opportunities')) {
    return 'opportunity';
  } else if (url.includes('/crm/opportunities/for-customer-contact')) {
    return 'opportunity';
  } else if (url.includes('/crm/followups/for-entities')) {
    return 'followup';
  } else if (url.includes('/crm/contracts/for-entities')) {
    return 'contract';
  } else if (url.includes('/crm/orders/for-entities')) {
    return 'order';
  } else if (url.includes('/crm/invoices/for-entities')) {
    return 'invoice';
  } else if (url.includes('/crm/customers/from-lead')) {
    return 'customer';
  } else if (url.includes('/crm/customers/with-primary-contact')) {
    return 'customer';
  } else if (url.includes('/crm/customers') && url.includes('/with-all-relations')) {
    return 'customer';
  // 检查是否为特定的客户联系人API - 这种情况应该视为contact类型
  } else if (url.includes('/customers/') && url.includes('/contacts')) {
    return 'contact';
  // 检查是否为商机下的关联合同或联系人接口
  } else if (url.includes('/opportunities/') && url.includes('/contracts')) {
    return 'contract';
  } else if (url.includes('/opportunities/') && url.includes('/contacts')) {
    return 'contact';
  // 检查是否为合同下的关联联系人或订单接口
  } else if (url.includes('/contracts/') && url.includes('/contacts')) {
    return 'contact';
  } else if (url.includes('/contracts/') && url.includes('/orders')) {
    return 'order';
  // 检查是否为订单下的关联发票接口
  } else if (url.includes('/orders/') && url.includes('/invoices')) {
    return 'invoice';
  } else if (url.includes('/users')) {
    return 'user';
  } else if (url.includes('/contacts')) {
    return 'contact';
  } else if (url.includes('/customers')) {
    return 'customer';
  } else if (url.includes('/leads')) {
    return 'lead';
  } else if (url.includes('/opportunities')) {
    return 'opportunity';
  } else if (url.includes('/contracts')) {
    return 'contract';
  } else if (url.includes('/orders')) {
    return 'order';
  } else if (url.includes('/products')) {
    return 'product';
  } else if (url.includes('/invoices')) {
    return 'invoice';
  } else if (url.includes('/followups')) {
    return 'followup';
  } else if (url.includes('/public-customers') || url.includes('/publiccustomers')) {
    return 'publiccustomer';
  }
  
  return null; // 未匹配到特定类型
};





// 状态字段映射配置
export const STATUS_MAPPINGS = {
  customer: {
    status: {
      'active': '活跃',
      'inactive': '非活跃', 
      'public': '公开'
    },
    // 布尔值字段映射
    isActive: {
      'true': '活跃',
      'false': '非活跃'
    },
    isPublic: {
      'true': '公开',
      'false': '非公海'
    },
    customerSubtype: {
      '学校': '学校',
      '教研单位': '教研单位',
      '教育机构': '教育机构'
    },
    relationshipStatus: {
      '优秀': '优秀',
      '良好': '良好',
      '一般': '一般',
      '未建联': '未建联'
    }
  },
  order: {
    status: {
      'pending': '待处理',
      'processing': '处理中',
      'completed': '已完成',
      'cancelled': '已取消'
    }
  },
  product: {
    status: {
      'active': '活跃',
      'inactive': '非活跃',
      'discontinued': '已停产'
    }
  }
};

// 状态字段转换函数 - 修复类型错误
export const mapStatusField = (value: any, dataType: string, fieldName: string): string => {
  const dataTypeMapping = STATUS_MAPPINGS[dataType as keyof typeof STATUS_MAPPINGS];
  if (!dataTypeMapping) return String(value);
  
  const fieldMapping = (dataTypeMapping as any)[fieldName];
  if (!fieldMapping) return String(value);
  
  // 处理布尔值转换
  const stringValue = typeof value === 'boolean' ? String(value) : String(value);
  return (fieldMapping as Record<string, string>)[stringValue] || String(value);
};

export const reverseMapStatusField = (value: string, dataType: string, fieldName: string): any => {
  const dataTypeMapping = STATUS_MAPPINGS[dataType as keyof typeof STATUS_MAPPINGS];
  if (!dataTypeMapping) return value;
  
  const fieldMapping = (dataTypeMapping as any)[fieldName];
  if (!fieldMapping) return value;
  
  const mappingObj = fieldMapping as Record<string, string>;
  const reverseMapping = Object.entries(mappingObj).find(([_, displayValue]) => displayValue === value);
  
  if (reverseMapping) {
    const [originalValue] = reverseMapping;
    // 根据字段名判断是否需要返回布尔值
    if (fieldName.startsWith('is')) {
      return originalValue === 'true';
    }
    return originalValue;
  }
  return value;
};



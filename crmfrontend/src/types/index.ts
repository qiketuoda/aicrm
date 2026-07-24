// src/types/index.ts
export interface User {
  id: number;
  userId: string;
  username: string;
  email?: string;
  isAdmin: boolean;
  fullName?: string;
  phone?: string;
  isActive: boolean;
  isSuperuser: boolean;
  userType: string;
  createdAt: string;
  roles?: { id: number; name: string }[];
  department?: string;
  position?: string;
  wechatWorkId?: string;
  dingtalkId?: string;
  traeEnterpriseId?: string;
  traeEnterpriseEmail?: string;
  codebuddyEnterpriseId?: string;
  codebuddyEnterpriseEmail?: string;
  [key: string]: any;
}



export interface UsersState {
  id: number;
  username: string;
  email: string;
  fullName: string;
  isActive: boolean;
  isSuperuser: boolean;
  isAdmin: boolean;
  accessToken: string;
  users: User[];
  loading: boolean;
  error: string | null;
}

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  loading: boolean;
  error: string | null;
}

export interface MenuItem {
  id: number;
  name: string;
  code: string;
  
  path?: string;
  component?: string;
  icon?: string;
  parentId?: number;
  order: number;
  isActive: boolean;
  userType: string;
  source: string;
  isEditable: boolean;
  isDeletable: boolean;
  redirect?: string;
  hidden: boolean;
  sort: number;
  titleEn?: string;
  titleZh?: string;
  createdBy?: number;
  updatedBy?: number;
  createdAt: string;
  updatedAt: string;
  children?: MenuItem[];
}

export interface MenuFormData {
  name: string;
  code: string;
  path: string;
  component?: string;
  icon?: string;
  parentId?: number;
  order: number;
  isActive: boolean;
  userType: string;
  source: string;
  isEditable: boolean;
  isDeletable: boolean;
  redirect?: string;
  hidden: boolean;
  titleEn?: string;
  titleZh?: string;
}

export interface MenuState {
  items: MenuItem[];
  loading: boolean;
  error: string | null;
}


export interface Role {
  id: number;
  name: string;
  code: string;
  description?: string;
  isActive: boolean;
  createdAt: string;
  permissions?: Permission[];
}

export interface Permission {
  id: number;
  name: string;
  code: string;
  resource: string;
  action: string;
  description?: string;
  isActive: boolean;
  createdAt: string;
}

export interface ConfigItem {
  key: string;
  value: string | null;
  defaultValue: string | null;
  description: string | null;
  isSensitive: boolean;
  category: string | null;
}


export interface OperationLog {
  id: number;
  userId: number;
  username: string;
  operation: string;
  module: string;
  description: string;
  requestMethod: string;
  requestUrl: string;
  requestParams?: string;
  ipAddress?: string;
  userAgent?: string;
  statusCode: number;
  duration?: number;
  createdAt: string;
}

export interface SidebarMenuProps {
  collapsed?: boolean;
}


export interface Department {
  id: number;
  name: string;
  code: string;
  description: string | null;
  parentId: number | null;
  order: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  children: Department[];
}

export interface DepartmentCreate {
  name: string;
  code: string;
  description?: string;
  parentId?: number;
  order?: number;
  isActive?: boolean;
}

export interface DepartmentUpdate {
  name?: string;
  code?: string;
  description?: string;
  parentId?: number;
  order?: number;
  isActive?: boolean;
}

export interface TreeDataNode {
  title: string;
  key: string;
  children?: TreeDataNode[];
}




/**
 * CRM业务数据模型定义
 * 统一定义前端使用的业务数据接口
 */

// 客户模型
export interface Customer {
  id: number;
  customerName: string;                    // 对应后端 customer_name
  customerType: 'company' | 'individual';  // 对应后端 customer_type
  industry?: string;                // 对应后端 industry
  companySize?: string;                    // 对应后端 company_size (规模等级)
  totalSize?: number;                      // 对应后端 total_size (整体规模)
  seniorThreeSize?: number;                // 对应后端 senior_three_size (高三人数规模)
  annualRevenue?: string;          // 对应后端 annual_revenue (前端展示格式化)
  website?: string;                // 对应后端 website
  address?: string;                // 对应后端 address
  city?: string;                   // 对应后端 city
  state?: string;                  // 对应后端 state
  country?: string;                // 对应后端 country
  zipcode?: string;                // 对应后端 zipcode
  phone?: string;                  // 对应后端 phone
  fax?: string;                    // 对应后端 fax
  description?: string;
  notes?: string;                  // 对应后端 notes
  customerSubtype?: string;        // 对应后端 customer_subtype
  relationshipStatus?: string;     // 对应后端 relationship_status
  assignedTo?: number;             // 对应后端 assigned_to
  assignedToType: 'crm' | 'admin'; // 对应后端 assigned_to_type
  isActive: boolean;               // 对应后端 is_active
  isPublic: boolean;               // 对应后端 is_public
  enteredPublicAt?: string;
  createdAt: string;               // 对应后端 created_at
  updatedAt: string;               // 对应后端 updated_at
  extraData?: Record<string, any>;
}

export interface CustomerUpdate {
  customerName?: string;
  customerType?: 'company' | 'individual';
  industry?: string;
  companySize?: string;
  totalSize?: number;
  seniorThreeSize?: number;
  annualRevenue?: string;
  website?: string;
  phone?: string;
  fax?: string;
  address?: string;
  description?: string;
  notes?: string;
  customerSubtype?: string;
  relationshipStatus?: string;
  assignedTo?: number;
  isActive?: boolean;
  isPublic?: boolean;
}

export interface CustomerDetailModalProps {
  visible: boolean;
  customerId?: number;
  onCancel: () => void;
}
export interface CustomerInfoCardProps {
  customer: Customer;
}
export interface CustomerModalProps {
  visible: boolean;
  onCancel: () => void;
  onOk: () => void;
  type: 'create' | 'edit';
  customerId?: number;
  title: string;
}

export interface CustomerDetailProps {
  customerId?: number;
  mode?: 'view' | 'edit' | 'create'; // 修改 mode 属性，添加 create 模式
  onClose?: () => void; // 关闭回调
  onSuccess?: () => void;
  onEdit?: () => void;
}

export interface CustomerFormValues {
  customerName: string;
  customerType: 'company' | 'individual'; // 添加客户类型字段
  industry?: string;
  companySize?: string;
  totalSize?: number;
  seniorThreeSize?: number;
  annualRevenue?: string;
  website?: string;
  phone?: string;
  fax?: string;
  address?: string;
  description?: string;
  customerSubtype?: string;
  relationshipStatus?: string;
  assignedTo?: number; // 添加负责人字段
  status?: 'active' | 'inactive' | 'public'; // 可选的 status 字段
}

export interface CustomerFormProps {
  type?: 'create' | 'edit';
  onSuccess?: () => void; // 添加成功回调
  onCancel?: () => void;  // 添加取消回调
}
export interface CustomerCreate
{
  customerName: string;
  customerType: 'company' | 'individual';
  industry?: string;
  companySize?: string;
  totalSize?: number;
  seniorThreeSize?: number;
  annualRevenue?: string;
  website?: string;
  phone?: string;
  fax?: string;
  address?: string;
  description?: string;
  customerSubtype?: string;
  relationshipStatus?: string;
  assignedTo?: number;
}


// 联系人模型
export interface Contact {
  id: number;
  name: string;
  email?: string;
  phone?: string;
  mobile?: string;
  jobTitle?: string;
  department?: string;
  birthday?: string;
  notes?: string;
  customerId: number;
  assignedTo?: number;
  isPrimary: boolean;
  createdAt: string;
  updatedAt: string;
  extraData?: Record<string, any>;
}
export interface ContactCreate {
  name: string;
  email?: string;
  phone?: string;
  mobile?: string;
  jobTitle?: string;
  department?: string;
  birthday?: string;
  notes?: string;
  isPrimary: boolean;
  customerId: number;
}

export interface ContactUpdate {
  name?: string;
  email?: string;
  phone?: string;
  mobile?: string;
  jobTitle?: string;
  department?: string;
  birthday?: string;
  notes?: string;
  isPrimary?: boolean;
  customerId?: number;
}
export interface ContactDetailProps {
  contactId?: number;
  mode?: 'view' | 'edit' | 'create';
  onClose?: () => void;
  onSuccess?: () => void;
  onEdit?: () => void;
}


// 公海客户模型
export interface PublicCustomer {
  id: number;
  customerName: string;
  customerType: 'company' | 'individual';
  industry: string;
  companySize: number;
  annualRevenue?: number;
  website?: string;
  phone?: string;
  fax?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  zipcode?: string;
  notes?: string;
  isActive: boolean;
  isPublic: boolean;
  assignedTo?: number;
  assignedToType: 'crm' | 'admin';
  createdAt: string;
  updatedAt: string;
  extraData?: Record<string, any>;
}
export interface PublicCustomerCreate {
  customerName: string;
  customerType: 'company' | 'individual';
  industry: string;
  companySize: number;
  annualRevenue?: number;
  website?: string;
  phone?: string;
  fax?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  zipcode?: string;
  notes?: string;
  isActive: boolean;
  isPublic: boolean;
  assignedTo?: number;
  assignedToType: 'crm' | 'admin';
}

export interface PublicCustomerUpdate {
  customerName?: string;
  customerType?: 'company' | 'individual';
  industry?: string;
  companySize?: number;
  annualRevenue?: number;
  website?: string;
  phone?: string;
  fax?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  zipcode?: string;
  notes?: string;
  isActive?: boolean;
  isPublic?: boolean;
  assignedTo?: number;
  assignedToType?: 'crm' | 'admin';
}


// 商机模型
export interface Opportunity {
  id: number;
  opportunityName: string;
  description?: string;
  opportunityStage: string;
  expectedCloseDate?: string;
  probability: number;
  amount: number;
  currency: string;
  customerId: number;
  contactId?: number;
  contractId?: number;
  contractIds?: number[];
  assignedTo: number;
  createdAt: string;
  updatedAt: string;
  projectCategory?: string; // 新增：项目类型字段
  extraData?: Record<string, any>;
  contacts?: any[];
  contracts?: any[];
}


export interface OpportunityCreate {
  opportunityName: string;
  description?: string;
  opportunityStage: string;
  expectedCloseDate: string;
  probability: number;
  amount: number;
  currency: string;
  customerId: number;
  contactId?: number;
  contractId?: number;
  contractIds?: number[];
  assignedTo: number;
}

export interface OpportunityUpdate {
  opportunityName?: string;
  description?: string;
  opportunityStage?: string;
  expectedCloseDate?: string;
  probability?: number;
  amount?: number;
  currency?: string;
  customerId?: number;
  contactId?: number;
  contractId?: number;
  contractIds?: number[];
  assignedTo?: number;
}




// 合同模型
export interface Contract {
  id: number;
  name: string;
  contractNumber: string;
  contractName: string;
  description?: string;
  amount: number;
  currency: string;
  signingDate?: string;
  effectiveDate?: string;
  expirationDate?: string;
  customerId: number;
  opportunityId?: number;
  contactId?: number;
  assignedTo: number;
  status: string;
  wechatApprovalId?: string;
  eSignProvider?: string;
  eSignContractId?: string;
  // 企微审批相关字段
  approvalThirdNo?: string;          // 对应后端 approval_third_no
  approvalTemplateId?: string;         // 对应后端 approval_template_id
  approvalInitiatedAt?: string;        // 对应后端 approval_initiated_at
  createdAt: string;
  updatedAt: string;
  extraData?: Record<string, any>;
}
export interface ContractCreate {
  contractNumber: string;
  contractName: string;
  description?: string;
  amount: number;
  currency: string;
  signingDate?: string;
  effectiveDate?: string;
  expirationDate?: string;
  customerId: number;
  opportunityId?: number;
  contactId?: number;
  assignedTo: number;
  status: string;
  wechatApprovalId?: string;
  eSignProvider?: string;
  eSignContractId?: string;
  // 企微审批相关字段
  approvalThirdNo?: string;
  approvalTemplateId?: string;
  approvalInitiatedAt?: string;
}

export interface ContractUpdate {
  id?: number;
  contractNumber?: string;
  contractName?: string;
  description?: string;
  amount?: number;
  currency?: string;
  signingDate?: string;
  effectiveDate?: string;
  expirationDate?: string;
  customerId?: number;
  opportunityId?: number;
  contactId?: number;
  assignedTo?: number;
  status?: string;
  wechatApprovalId?: string;
  eSignProvider?: string;
  eSignContractId?: string;
  // 企微审批相关字段
  approvalThirdNo?: string;
  approvalTemplateId?: string;
  approvalInitiatedAt?: string;
}
// 临时文件模型
export interface TempFile {
  tempFileId: number;
  fileName: string;
  fileSize: number;
  fileType: string;
  description?: string;
}

// 带附件的合同创建模型
export interface ContractCreateWithAttachments extends ContractCreate {
  tempAttachments: TempFile[];
  sessionId: string;
}

// 线索模型
export interface Lead {
  id: number;
  company: string;
  contactName: string;
  email?: string;
  phone?: string;
  website?: string;
  industry: string;
  leadSource: string;
  leadStatus: string;
  leadScore: number;
  notes?: string;
  assignedTo?: number;
  assignedToType: 'crm' | 'admin';
  isConverted: boolean;
  convertedCustomerId?: number;
  createdAt: string;
  updatedAt: string;
  extraData?: Record<string, any>;
}
export interface LeadCreate {
  company: string;
  contactName: string;
  email?: string;
  phone?: string;
  website?: string;
  industry: string;
  leadSource: string;
  leadStatus: string;
  leadScore: number;
  notes?: string;
  assignedTo?: number;
  assignedToType: 'crm' | 'admin';
}

export interface LeadUpdate {
  company?: string;
  contactName?: string;
  email?: string;
  phone?: string;
  website?: string;
  industry?: string;
  leadSource?: string;
  leadStatus?: string;
  leadScore?: number;
  notes?: string;
  assignedTo?: number;
  assignedToType?: 'crm' | 'admin';
}


// 跟进记录模型
export interface FollowUp {
  id: number;
  subject: string;
  content: string;
  followUpType: string;
  followUpStatus: string;
  scheduledTime?: string;
  completedTime?: string;
  leadId?: number;
  customerId?: number;
  contactId?: number;
  opportunityId?: number;
  assignedTo: number;
  createdAt: string;
  updatedAt: string;
  extraData?: Record<string, any>;
  // 企微同步相关字段
  syncToWechatWork?: boolean;
  pushStrategy?: 'self_only' | 'self_and_leader' | 'self_leader_team' | 'custom';
  pushUserIds?: number[];
  lastSyncedAt?: string;
  syncStatus?: 'pending' | 'syncing' | 'success' | 'failed';
  syncErrorMessage?: string;
  wechatMessageIds?: string[];
  pushedUserIds?: number[];
  // 添加关联对象
  // lead?: Lead;
  // customer?: Customer;
  // contact?: Contact;
  // opportunity?: Opportunity;
  // owner?: User;
}
export interface FollowUpCreate {
  subject: string;
  content: string;
  followUpType: string;
  followUpStatus: string;
  scheduledTime?: string;
  completedTime?: string;
  leadId?: number;
  customerId?: number;
  contactId?: number;
  opportunityId?: number;
  assignedTo: number;
  // 企微同步相关字段
  syncToWechatWork?: boolean;
  pushStrategy?: 'self_only' | 'self_and_leader' | 'self_leader_team' | 'custom';
  pushUserIds?: number[];
}

export interface FollowUpUpdate {
  subject?: string;
  content?: string;
  followUpType?: string;
  followUpStatus?: string;
  scheduledTime?: string;
  completedTime?: string;
  leadId?: number;
  customerId?: number;
  contactId?: number;
  opportunityId?: number;
  assignedTo?: number;
  // 企微同步相关字段
  syncToWechatWork?: boolean;
  pushStrategy?: 'self_only' | 'self_and_leader' | 'self_leader_team' | 'custom';
  pushUserIds?: number[];
}


export interface Order {
  id: number;
  orderNumber: string;
  description?: string;
  amount: number;
  currency: string;
  orderDate: string;
  expectedDeliveryDate?: string;
  actualDeliveryDate?: string;
  customerId?: number;
  contactId?: number;
  contractId?: number;
  assignedTo?: number;
  status: 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  createdAt: string;
  updatedAt: string;
  extraData?: Record<string, any>;
  customer?: Customer;
  contract?: Contract;
  customerName?: string;
  contractName?: string;
  ownerUsername?: string;
}

// 订单项模型
export interface OrderItem {
  id: number;
  orderId: number;
  productId: number;
  productName?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  createdAt: string;
  updatedAt: string;
}
export interface OrderCreate {
  orderNumber: string;
  description?: string;
  amount: number;
  currency: string;
  orderDate: string;
  expectedDeliveryDate?: string;
  actualDeliveryDate?: string;
  customerId: number;
  contactId?: number;
  contractId?: number;
  assignedTo?: number;
  status: string;
}

export interface OrderUpdate {
  orderNumber?: string;
  description?: string;
  amount?: number;
  currency?: string;
  orderDate?: string;
  expectedDeliveryDate?: string;
  actualDeliveryDate?: string;
  customerId?: number;
  contactId?: number;
  contractId?: number;
  assignedTo?: number;
  status?: string;
}




export interface Product {
  id: number;
  productCode: string;
  productName: string;
  description?: string;
  category?: string;
  brand?: string;
  model?: string;
  unit?: string;
  unitPrice: number;
  currency: string;
  stockQuantity?: number;
  minStockLevel?: number;
  status: string;
  createdAt: string;
  updatedAt: string;
  assignedTo?: number;
  extraData?: Record<string, any>;
}
export interface ProductCreate {
  productCode: string;
  productName: string;
  description?: string;
  category?: string;
  brand?: string;
  model?: string;
  unit?: string;
  unitPrice: number;
  currency: string;
  stockQuantity?: number;
  minStockLevel?: number;
  status?: string;
  assignedTo?: number;
}

export interface ProductUpdate {
  productCode?: string;
  productName?: string;
  description?: string;
  category?: string;
  brand?: string;
  model?: string;
  unit?: string;
  unitPrice?: number;
  currency?: string;
  stockQuantity?: number;
  minStockLevel?: number;
  status?: string;
  assignedTo?: number;
}



// 发票模型
export interface Invoice {
  id: number;
  invoiceNumber: string;
  amount: number;
  currency: string;
  issueDate: string;
  dueDate?: string;
  customerId: number;
  contractId?: number;
  orderId?: number;
  invoiceType: string;  // 发票类型
  status: string;
  notes?: string;
  assignedTo?: number;
  createdAt: string;
  updatedAt: string;
  customer?: Customer;
  contract?: Contract;
  order?: Order;
  owner?: User;
  ownerUsername?: string;
  contractName?: string;
  customerName?: string;
}

export interface InvoiceCreate {
  invoiceNumber: string;
  amount: number;
  currency: string;
  issueDate: string;
  dueDate?: string;
  customerId: number;
  contractId?: number;
  orderId?: number;
  invoiceType: string;
  status: string;
  notes?: string;
  assignedTo?: number;
}

export interface InvoiceUpdate {
  invoiceNumber?: string;
  amount?: number;
  currency?: string;
  issueDate?: string;
  dueDate?: string;
  customerId?: number;
  contractId?: number;
  orderId?: number;
  invoiceType?: string;
  status?: string;
  notes?: string;
  assignedTo?: number;
}



/**
 * 统计分析数据模型
 */
export interface SalesFunnelResult {
  stages: string[];
  counts: number[];
  conversionRates: number[];
}

export interface SalesPerformanceResult {
  periods: string[];
  actualSales: number[];
  targetSales: number[];
  completionRates: number[];
}

export interface CustomerAnalysisResult {
  categories: string[];
  counts: number[];
  percentages: number[];
}

export interface StatisticResult {
  labels: string[];
  values: number[];
  extras?: Record<string, any>;
}


// 定义表格数据类型
export interface TableDataItem {
  rank: number;
  name: string;
  department: string;
  performance: number;
  deals: number;
  target: number;
  completion: string;
}



// 客户增长趋势数据
export interface CustomerTrendData {
  name: string;           // 时间维度（如：周一、周二）
  新增客户: number;        // 新增客户数量
  成交客户: number;        // 成交客户数量
}

// 商机漏斗数据
export interface OpportunityFunnelData {
  name: string;           // 商机阶段名称
  value: number;          // 该阶段的商机数量
}

// 业绩排行榜数据
export interface PerformanceRankingData {
  name: string;           // 销售人员姓名
  业绩: number;           // 业绩金额
}
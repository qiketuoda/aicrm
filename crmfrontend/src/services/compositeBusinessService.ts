
import apiClient from './api';
import { 
  Contact, ContactCreate, Opportunity, OpportunityCreate, 
  FollowUp, FollowUpCreate, Contract, ContractCreate, 
  Order, OrderCreate, Invoice, InvoiceCreate, CustomerCreate
} from '../types';

/**
 * 复合业务服务 - 提供多实体关联操作的API接口
 * 与现有服务保持向后兼容，不修改原有功能
 */
export const compositeBusinessService = {
  // 联系人相关复合操作
  createContactForCustomer: async (
    customer_id: number,
    contact_data: Omit<ContactCreate, 'customerId'>
  ): Promise<Contact> => {
    const payload = {
      customer_id,
      contact_data
    };
    const response = await apiClient.post<Contact>('/crm/contacts/for-customer', payload);
    return response.data;
  },

  // 商机相关复合操作
  createOpportunityForCustomerAndContact: async (
    payload: {
      customer_id: number;
      contact_id: number;
      opportunity_data: OpportunityCreate;
    }
  ): Promise<Opportunity> => {
    const response = await apiClient.post<Opportunity>('/crm/opportunities/for-customer-contact', payload);
    return response.data;
  },

  // 跟进记录相关复合操作
  createFollowUpForMultipleEntities: async (
    follow_up_data: Omit<FollowUpCreate, 'customerId' | 'contactId' | 'opportunityId' | 'leadId'>,
    customer_id?: number,
    contact_id?: number,
    opportunity_id?: number,
    lead_id?: number
  ): Promise<FollowUp> => {
    const payload = {
      follow_up_data,
      customer_id,
      contact_id,
      opportunity_id,
      lead_id
    };
    const response = await apiClient.post<FollowUp>('/crm/followups/for-entities', payload);
    return response.data;
  },

  // 合同相关复合操作
  createContractForEntities: async (
    contract_data: Omit<ContractCreate, 'customerId' | 'contactId' | 'opportunityId'>,
    customer_id: number,
    contact_id?: number,
    opportunity_id?: number
  ): Promise<Contract> => {
    const payload = {
      contract_data,
      customer_id,
      contact_id,
      opportunity_id
    };
    const response = await apiClient.post<Contract>('/crm/contracts/for-entities', payload);
    return response.data;
  },

  // 订单相关复合操作
  createOrderForEntities: async (
    order_data: Omit<OrderCreate, 'customerId' | 'contactId' | 'contractId'>,
    customer_id: number,
    contact_id?: number,
    contract_id?: number
  ): Promise<Order> => {
    const payload = {
      order_data,
      customer_id,
      contact_id,
      contract_id
    };
    const response = await apiClient.post<Order>('/crm/orders/for-entities', payload);
    return response.data;
  },

  // 发票相关复合操作
  createInvoiceForEntities: async (
    invoice_data: Omit<InvoiceCreate, 'customerId' | 'contractId' | 'orderId'>,
    customer_id: number,
    contract_id?: number,
    order_id?: number
  ): Promise<Invoice> => {
    const payload = {
      invoice_data,
      customer_id,
      contract_id,
      order_id
    };
    const response = await apiClient.post<Invoice>('/crm/invoices/for-entities', payload);
    return response.data;
  },

  // 客户相关复合操作
  convertLeadToCustomer: async (
    lead_id: number,
    customer_data: Omit<CustomerCreate, 'assignedTo' | 'assignedToType' | 'isActive' | 'isPublic'>
  ): Promise<any> => {
    const payload = {
      lead_id,
      customer_data
    };
    const response = await apiClient.post<any>('/crm/customers/from-lead', payload);
    return response.data;
  },

  createCustomerWithPrimaryContact: async (
    customer_data: Omit<CustomerCreate, 'assignedTo' | 'assignedToType' | 'isActive' | 'isPublic'>,
    contact_data: Omit<ContactCreate, 'customerId' | 'isPrimary'>
  ): Promise<any> => {
    const payload = {
      customer_data,
      contact_data
    };
    const response = await apiClient.post<any>('/crm/customers/with-primary-contact', payload);
    return response.data;
  },

  getCustomerWithAllRelations: async (customer_id: number): Promise<any> => {
    const response = await apiClient.get<any>(`/crm/customers/${customer_id}/with-all-relations`);
    return response.data;
  }
};
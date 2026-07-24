// 合同创建弹窗组件
import React, { useState, useEffect, useRef } from 'react';
import { Drawer, Form, Input, DatePicker, InputNumber, Select, message, Button, Space } from 'antd';
import { contractService, orderService, contactService } from '@/services';
import { FileUploader } from '@/components/FileUploader';
import { useSession } from '@/hooks/useSession';
import { useOwnerField } from '@/hooks/useOwnerField';
import OwnerField from '@/components/common/OwnerField';

interface CreateContractModalProps {
  visible: boolean;
  onCancel: () => void;
  onCreated: (contract: any) => void;
  customers: any[]; // 客户列表数据
  opportunities?: any[]; // 商机列表数据（可选）
}

export const CreateContractModal: React.FC<CreateContractModalProps> = ({
  visible,
  onCancel,
  onCreated,
  customers,
  opportunities = []
}) => {
  const [form] = Form.useForm();
  const [uploadedFiles, setUploadedFiles] = useState<any[]>([]);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | undefined>(undefined);
  const [filteredOpportunities, setFilteredOpportunities] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [contacts, setContacts] = useState<any[]>([]);
  const [contactsLoading, setContactsLoading] = useState(false);
  // 审批模式状态
  const [approvalMode, setApprovalMode] = useState<string>('js-sdk');
  const [showApprovalButton, setShowApprovalButton] = useState<boolean>(false);
  
  const { sessionInfo, clearSession, createSession } = useSession('contract');
  const { canSeeOwner } = useOwnerField();
  
  // 使用 ref 存储 props 和函数，避免在 useEffect 依赖中使用它们
  const onCancelRef = useRef(onCancel);
  const onCreatedRef = useRef(onCreated);
  const clearSessionRef = useRef(clearSession);
  const createSessionRef = useRef(createSession);
  
  // 更新 ref 的值
  useEffect(() => {
    onCancelRef.current = onCancel;
    onCreatedRef.current = onCreated;
    clearSessionRef.current = clearSession;
    createSessionRef.current = createSession;
  });
  
  // 获取审批模式配置
  const fetchApprovalMode = async () => {
    try {
      const response = await import('@/services/api').then(module => module.default);
      const apiClient = response;
      const responseData = await apiClient.get('/crm/approval-mode');
      if (responseData.data.code === 200) {
        const mode = responseData.data.data.mode;
        setApprovalMode(mode);
        
        // 决定是否显示按钮
        if (mode === 'native') {
          setShowApprovalButton(true);
        } else if (mode === 'js-sdk') {
          // 检测是否在企微环境
          const { isInWechatWork } = await import('@/utils/wechatApproval');
          setShowApprovalButton(isInWechatWork());
        }
      }
    } catch (error) {
      console.error('获取审批模式失败:', error);
      // 出错时默认行为
      try {
        const { isInWechatWork } = await import('@/utils/wechatApproval');
        setShowApprovalButton(isInWechatWork());
      } catch (e) {
        console.error('检测企微环境失败:', e);
      }
    }
  };

  // 在组件打开时自动创建会话
  useEffect(() => {
    if (visible) {
      createSessionRef.current('contract', null, 'create');
      fetchApprovalMode();
    } else {
      clearSessionRef.current();
    }
  }, [visible]); // 只依赖 visible

  // 监听客户选择变化，筛选商机和订单
  useEffect(() => {
    if (selectedCustomerId) {
      // 筛选与选中客户相关的商机
      const filtered = opportunities.filter(opportunity => opportunity.customerId === selectedCustomerId);
      setFilteredOpportunities(filtered);
      // 重置商机选择
      form.setFieldsValue({ opportunityId: undefined });
      
      // 获取客户的订单列表
      fetchOrdersByCustomer(selectedCustomerId);
      // 获取客户的联系人列表
      fetchContactsByCustomer(selectedCustomerId);
    } else {
      // 如果没有选择客户，清空筛选结果
      setFilteredOpportunities([]);
      form.setFieldsValue({ opportunityId: undefined });
      setOrders([]);
      setContacts([]);
    }
  }, [selectedCustomerId, opportunities, form]);

  // 根据客户ID获取联系人列表
  const fetchContactsByCustomer = async (customerId: number) => {
    setContactsLoading(true);
    try {
      const contactsRes = await contactService.getContactsByCustomer(customerId);
      setContacts(contactsRes);
    } catch (error) {
      message.error('获取联系人列表失败');
    } finally {
      setContactsLoading(false);
    }
  };

  // 根据客户ID获取订单列表
  const fetchOrdersByCustomer = async (customerId: number) => {
    setOrdersLoading(true);
    try {
      const ordersRes = await orderService.getOrdersByCustomer(customerId);
      setOrders(ordersRes);
    } catch (error) {
      message.error('获取订单列表失败');
    } finally {
      setOrdersLoading(false);
    }
  };

  // 处理文件列表变化
  const handleFileListChange = (files: any[]) => {
    setUploadedFiles(files);
  };

  // 发起审批
  const handleInitiateApproval = async (contractId: number) => {
    try {
      const apiClient = (await import('@/services/api')).default;
      if (approvalMode === 'native') {
        // 发起原生审批
        const response = await apiClient.post(`/crm/contracts/${contractId}/initiate-native-approval`);
        if (response.data.code === 200) {
          message.success('审批发起成功');
        } else {
          message.error(response.data.message || '审批发起失败');
        }
      } else {
        // 发起JS-SDK审批
        const { isInWechatWork, initiateContractApproval } = await import('@/utils/wechatApproval');
        if (!isInWechatWork()) {
          message.warning('请在企业微信中打开以使用审批功能');
          return;
        }
        
        // 查找选中的客户名称
        const selectedCustomer = customers.find(c => c.id === form.getFieldValue('customerId'));
        
        await initiateContractApproval(
          contractId,
          {
            contractNumber: form.getFieldValue('contractNumber'),
            contractName: form.getFieldValue('contractName') || form.getFieldValue('name'),
            amount: form.getFieldValue('amount'),
            currency: form.getFieldValue('currency'),
            customerName: selectedCustomer?.customerName
          },
          (success, result) => {
            if (success) {
              message.success('审批发起成功');
            } else {
              message.error(result || '审批发起失败');
            }
          }
        );
      }
    } catch (error) {
      console.error('发起审批失败:', error);
      message.error('审批发起失败');
    }
  };

  // 提交表单
  const handleSubmit = async (values: any) => {
    if (!sessionInfo.sessionId) {
      message.error('会话无效，请刷新页面重试');
      return;
    }
    
    setConfirmLoading(true);
    
    try {
      // 构造合同创建数据
      const contractData: any = {
        contract_number: values.contractNumber,
        name: values.contractName || values.name,
        description: values.description,
        amount: values.amount,
        currency: values.currency,
        signing_date: values.signingDate ? values.signingDate.format('YYYY-MM-DD') : undefined,
        effective_date: values.effectiveDate ? values.effectiveDate.format('YYYY-MM-DD') : undefined,
        expiration_date: values.expirationDate ? values.expirationDate.format('YYYY-MM-DD') : undefined,
        customer_id: values.customerId,
        opportunity_id: values.opportunityId,
        contact_id: values.contactId,
        assigned_to: values.assignedTo,
        status: values.status,
        wechat_approval_id: values.wechatApprovalId,
        e_sign_provider: values.eSignProvider,
        e_sign_contract_id: values.eSignContractId,
        extra_data: values.extraData,
        order_ids: values.orderIds,
        contact_ids: values.contactIds, // 添加关联联系人ID
        temp_attachments: uploadedFiles.map(file => ({
          temp_file_id: file.tempFileId,
          storage_path: file.storagePath,
          storagePath: file.storagePath,
          original_name: file.originalName,
          originalName: file.originalName,
          name: file.originalName,
          file_name: file.originalName,
          fileName: file.originalName,
          file_size: file.size,
          fileSize: file.size,
          size: file.size,
          file_type: file.contentType,
          fileType: file.contentType,
          content_type: file.contentType,
          contentType: file.contentType,
          description: file.description || ''
        })),
        session_id: sessionInfo.sessionId
      };
      
      // 调用服务创建合同
      const result = await contractService.createContractWithAttachments(contractData);
      
      message.success('合同创建成功');
      
      // 如果需要自动发起审批
      if (showApprovalButton) {
        handleInitiateApproval(result.id);
      }
      
      onCreatedRef.current(result);
      
      // 清理会话
      clearSessionRef.current();
      
      // 重置表单
      form.resetFields();
      setUploadedFiles([]);
    } catch (error) {
      message.error('合同创建失败: ' + (error as Error).message);
    } finally {
      setConfirmLoading(false);
    }
  };
  
  // 关闭弹窗
  const handleCancel = () => {
    // 清理会话
    clearSessionRef.current();
    
    // 重置表单
    form.resetFields();
    setUploadedFiles([]);
    
    onCancelRef.current();
  };
  
  const footer = (
    <Space>
      <Button onClick={handleCancel}>取消</Button>
      <Button type="primary" onClick={() => form.submit()} loading={confirmLoading}>
        创建
      </Button>
      {showApprovalButton && (
        <Button type="dashed" onClick={() => form.submit()} loading={confirmLoading}>
          创建并发起审批
        </Button>
      )}
    </Space>
  );

  return (
    <Drawer
      title="创建合同"
      open={visible}
      onClose={handleCancel}
      width={800}
      footer={footer}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        initialValues={{
          currency: 'CNY',
          status: 'draft'
        }}
      >
        <Form.Item
          name="contractName"
          label="合同名称"
          rules={[{ required: true, message: '请输入合同名称' }]}
        >
          <Input placeholder="请输入合同名称" />
        </Form.Item>
        
        <Form.Item
          name="contractNumber"
          label="合同编号"
        >
          <Input placeholder="请输入合同编号（留空自动生成）" />
        </Form.Item>
        
        <Form.Item
          name="customerId"
          label="客户"
          rules={[{ required: true, message: '请选择客户' }]}
        >
          <Select 
            showSearch
            placeholder="请选择客户"
            optionFilterProp="children"
            filterOption={(input, option) =>
              (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
            }
            options={customers.map(customer => ({
              value: customer.id,
              label: customer.customerName
            }))}
            onChange={(value) => {
              setSelectedCustomerId(value);
            }}
          />
        </Form.Item>
        
        <Form.Item
          name="opportunityId"
          label="商机"
        >
          <Select 
            showSearch
            placeholder="请选择商机"
            optionFilterProp="children"
            filterOption={(input, option) =>
              (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
            }
            options={filteredOpportunities.map(opportunity => ({
              value: opportunity.id,
              label: opportunity.opportunityName
            }))}
            disabled={!selectedCustomerId}
          />
        </Form.Item>

        <Form.Item
          name="amount"
          label="合同金额"
          rules={[{ required: true, message: '请输入合同金额' }]}
        >
          <InputNumber
            style={{ width: '100%' }}
            placeholder="请输入合同金额"
            formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
            parser={value => value!.replace(/\$\s?|(,*)/g, '')}
          />
        </Form.Item>
        
        <Form.Item
          name="currency"
          label="货币"
          rules={[{ required: true, message: '请选择货币' }]}
        >
          <Select>
            <Select.Option value="CNY">人民币 (CNY)</Select.Option>
            <Select.Option value="USD">美元 (USD)</Select.Option>
            <Select.Option value="EUR">欧元 (EUR)</Select.Option>
          </Select>
        </Form.Item>
        
        <Form.Item name="signingDate" label="签约日期">
          <DatePicker style={{ width: '100%' }} placeholder="请选择签约日期" />
        </Form.Item>
        
        <Form.Item name="effectiveDate" label="生效日期">
          <DatePicker style={{ width: '100%' }} placeholder="请选择生效日期" />
        </Form.Item>
        
        <Form.Item name="expirationDate" label="截止日期">
          <DatePicker style={{ width: '100%' }} placeholder="请选择截止日期" />
        </Form.Item>
        
        <Form.Item
          name="status"
          label="状态"
          rules={[{ required: true, message: '请选择合同状态' }]}
        >
          <Select>
            <Select.Option value="draft">草稿</Select.Option>
            <Select.Option value="pending">待审批</Select.Option>
            <Select.Option value="approved">已批准</Select.Option>
            <Select.Option value="signed">已签署</Select.Option>
            <Select.Option value="expired">已过期</Select.Option>
            <Select.Option value="cancelled">已取消</Select.Option>
          </Select>
        </Form.Item>
        
        <Form.Item name="description" label="描述">
          <Input.TextArea placeholder="请输入合同描述" rows={3} />
        </Form.Item>
        
        <OwnerField name="assignedTo" label="负责人" required={true} />
        
        <Form.Item
          name="contactIds"
          label="关联联系人"
        >
          <Select 
            mode="multiple"
            showSearch
            placeholder="请选择要关联的联系人"
            optionFilterProp="children"
            filterOption={(input, option) =>
              (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
            }
            options={contacts.map(contact => ({
              value: contact.id,
              label: `${contact.name} - ${contact.email || contact.phone || '无联系方式'}`
            }))}
            disabled={!selectedCustomerId}
            loading={contactsLoading}
          />
        </Form.Item>
        
        <Form.Item
          name="orderIds"
          label="关联订单"
        >
          <Select 
            mode="multiple"
            showSearch
            placeholder="请选择要关联的订单"
            optionFilterProp="children"
            filterOption={(input, option) =>
              (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
            }
            options={orders.map(order => ({
              value: order.id,
              label: `${order.orderNumber} - ${order.description || '无描述'}`
            }))}
            disabled={!selectedCustomerId}
            loading={ordersLoading}
          />
        </Form.Item>
        
        <Form.Item label="附件">
          <FileUploader 
            onFileListChange={handleFileListChange}
            sessionId={sessionInfo.sessionId || undefined}
          />
        </Form.Item>
      </Form>
    </Drawer>
  );
};















// // 合同创建弹窗组件
// import React, { useState } from 'react';
// import { Modal, Form, Input, DatePicker, InputNumber, Select, message } from 'antd';
// import { contractService } from '@/services/contractService';
// import { FileUploader } from '@/components/FileUploader';
// import { useSession } from '@/hooks/useSession';

// interface CreateContractModalProps {
//   visible: boolean;
//   onCancel: () => void;
//   onCreated: (contract: any) => void;
//   customers: any[]; // 客户列表数据
//   opportunities?: any[]; // 商机列表数据（可选）
// }

// export const CreateContractModal: React.FC<CreateContractModalProps> = ({
//   visible,
//   onCancel,
//   onCreated,
//   customers,
//   opportunities = []
// }) => {
//   const [form] = Form.useForm();
//   const [uploadedFiles, setUploadedFiles] = useState<any[]>([]);
//   const [confirmLoading, setConfirmLoading] = useState(false);
  
//   const { sessionInfo, clearSession } = useSession('contract');
  
//   // 处理文件列表变化
//   const handleFileListChange = (files: any[]) => {
//     setUploadedFiles(files);
//   };
  
//   // 提交表单
//   const handleSubmit = async (values: any) => {
//     if (!sessionInfo.sessionId) {
//       message.error('会话无效，请刷新页面重试');
//       return;
//     }
    
//     setConfirmLoading(true);
    
//     try {
//       // 构造合同创建数据
//       const contractData: any = {
//         ...values,
//         signingDate: values.signingDate ? values.signingDate.format('YYYY-MM-DD') : undefined,
//         effectiveDate: values.effectiveDate ? values.effectiveDate.format('YYYY-MM-DD') : undefined,
//         expirationDate: values.expirationDate ? values.expirationDate.format('YYYY-MM-DD') : undefined,
//         tempAttachments: uploadedFiles.map(file => ({
//           tempFileId: file.tempFileId,
//           fileName: file.originalName,
//           fileSize: file.size,
//           fileType: file.contentType
//         })),
//         sessionId: sessionInfo.sessionId
//       };
      
//       // 调用服务创建合同
//       const result = await contractService.createContractWithAttachments(contractData);
      
//       message.success('合同创建成功');
//       onCreated(result);
      
//       // 清理会话
//       clearSession();
      
//       // 重置表单
//       form.resetFields();
//       setUploadedFiles([]);
//     } catch (error) {
//       message.error('合同创建失败: ' + (error as Error).message);
//     } finally {
//       setConfirmLoading(false);
//     }
//   };
  
//   // 关闭弹窗
//   const handleCancel = () => {
//     // 清理会话
//     clearSession();
    
//     // 重置表单
//     form.resetFields();
//     setUploadedFiles([]);
    
//     onCancel();
//   };
  
//   return (
//     <Modal
//       title="创建合同"
//       visible={visible}
//       onOk={() => form.submit()}
//       onCancel={handleCancel}
//       confirmLoading={confirmLoading}
//       width={800}
//     >
//       <Form
//         form={form}
//         layout="vertical"
//         onFinish={handleSubmit}
//         initialValues={{
//           currency: 'CNY',
//           status: 'draft'
//         }}
//       >
//         <Form.Item
//           name="contractName"
//           label="合同名称"
//           rules={[{ required: true, message: '请输入合同名称' }]}
//         >
//           <Input placeholder="请输入合同名称" />
//         </Form.Item>
        
//         <Form.Item
//           name="contractNumber"
//           label="合同编号"
//           rules={[{ required: true, message: '请输入合同编号' }]}
//         >
//           <Input placeholder="请输入合同编号" />
//         </Form.Item>
        
//         <Form.Item
//           name="customerId"
//           label="客户"
//           rules={[{ required: true, message: '请选择客户' }]}
//         >
//           <Select 
//             showSearch
//             placeholder="请选择客户"
//             optionFilterProp="children"
//             filterOption={(input, option) =>
//               (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
//             }
//             options={customers.map(customer => ({
//               value: customer.id,
//               label: customer.customerName
//             }))}
//           />
//         </Form.Item>
        
//         <Form.Item
//           name="opportunityId"
//           label="商机"
//         >
//           <Select 
//             showSearch
//             placeholder="请选择商机"
//             optionFilterProp="children"
//             filterOption={(input, option) =>
//               (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
//             }
//             options={opportunities.map(opportunity => ({
//               value: opportunity.id,
//               label: opportunity.opportunityName
//             }))}
//           />
//         </Form.Item>

//         <Form.Item
//           name="amount"
//           label="合同金额"
//           rules={[{ required: true, message: '请输入合同金额' }]}
//         >
//           <InputNumber
//             style={{ width: '100%' }}
//             placeholder="请输入合同金额"
//             formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
//             parser={value => value!.replace(/\$\s?|(,*)/g, '')}
//           />
//         </Form.Item>
        
//         <Form.Item
//           name="currency"
//           label="货币"
//           rules={[{ required: true, message: '请选择货币' }]}
//         >
//           <Select>
//             <Select.Option value="CNY">人民币 (CNY)</Select.Option>
//             <Select.Option value="USD">美元 (USD)</Select.Option>
//             <Select.Option value="EUR">欧元 (EUR)</Select.Option>
//           </Select>
//         </Form.Item>
        
//         <Form.Item name="signingDate" label="签约日期">
//           <DatePicker style={{ width: '100%' }} placeholder="请选择签约日期" />
//         </Form.Item>
        
//         <Form.Item name="effectiveDate" label="生效日期">
//           <DatePicker style={{ width: '100%' }} placeholder="请选择生效日期" />
//         </Form.Item>
        
//         <Form.Item name="expirationDate" label="截止日期">
//           <DatePicker style={{ width: '100%' }} placeholder="请选择截止日期" />
//         </Form.Item>
        
//         <Form.Item
//           name="status"
//           label="状态"
//           rules={[{ required: true, message: '请选择合同状态' }]}
//         >
//           <Select>
//             <Select.Option value="draft">草稿</Select.Option>
//             <Select.Option value="pending">待审批</Select.Option>
//             <Select.Option value="approved">已批准</Select.Option>
//             <Select.Option value="signed">已签署</Select.Option>
//             <Select.Option value="expired">已过期</Select.Option>
//             <Select.Option value="cancelled">已取消</Select.Option>
//           </Select>
//         </Form.Item>
        
//         <Form.Item name="description" label="描述">
//           <Input.TextArea placeholder="请输入合同描述" rows={3} />
//         </Form.Item>
        
//         <Form.Item label="附件">
//           <FileUploader 
//             onFileListChange={handleFileListChange}
//             sessionId={sessionInfo.sessionId || undefined}
//           />
//         </Form.Item>
//       </Form>
//     </Modal>
//   );
// };
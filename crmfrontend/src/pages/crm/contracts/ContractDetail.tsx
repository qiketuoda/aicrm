import React, { useEffect, useState } from 'react';
import {
  Form,
  Input,
  InputNumber,
  DatePicker,
  Select,
  Button,
  Card,
  Row,
  Col,
  message,
  Spin,
  Upload,
  List,
  Modal,
  Typography,
  Tag,
  Space
} from 'antd';
import { useWechatSdk } from '@/hooks/useWechatSdk';
import { initiateContractApproval, viewContractApproval } from '@/utils/wechatApproval';
// import { useNavigate } from 'react-router-dom';
import { UploadOutlined, DownloadOutlined, DeleteOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
// 引入聚合服务接口
import { contractService, customerService, opportunityService, userService, contactService, orderService } from '@/services';
import apiClient from '@/services/api';
// 引入类型定义
import {  ContractCreate, ContractUpdate, Customer, Opportunity, User, Contact, Order } from '@/types';
import { useOwnerField } from '@/hooks/useOwnerField';
import OwnerField from '@/components/common/OwnerField';
import PageTransition from '@/components/common/PageTransition';

const { TextArea } = Input;
const { Option } = Select;
const { Text } = Typography;

interface Props {
  contractId?: number;
  mode: 'create' | 'edit' | 'view';
  onClose: () => void;
  onSuccess: () => void;
  onEdit?: () => void;
}

interface Attachment {
  id: number;
  contract_id: number;
  name: string;
  storage_path: string;
  file_size: number;
  file_type: string;
  description: string | null;
  uploaded_by: string;
  uploaded_at: string;
}

const ContractDetail: React.FC<Props> = ({ contractId, mode, onClose, onSuccess, onEdit }) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [contract, setContract] = useState<any>(null);
  // 关联数据状态
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [contractOrders, setContractOrders] = useState<Order[]>([]);
  const [contractContacts, setContractContacts] = useState<Contact[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [selectedOrderIds, setSelectedOrderIds] = useState<number[]>([]);
  const [selectedContactIds, setSelectedContactIds] = useState<number[]>([]);
  const [contactLoading, setContactLoading] = useState(false);
  const [orderLoading, setOrderLoading] = useState(false);
  const [tempContractId, setTempContractId] = useState<number | null>(null);
  // 附件相关状态
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [fileList] = useState<any[]>([]);
  const [uploading, setUploading] = useState(false);
  // const navigate = useNavigate();
  const { canSeeOwner } = useOwnerField();
  
  // 企微SDK初始化
  const { sdkReady, isInWechatWorkEnv } = useWechatSdk();
  // 审批模式状态
  const [approvalMode, setApprovalMode] = useState<string>('js-sdk');
  const [showApprovalButton, setShowApprovalButton] = useState<boolean>(false);

  // 获取关联数据
  const fetchRelatedData = async () => {
    try {
      // 并行获取所有关联数据
      const [customersRes, opportunitiesRes, contactsRes] = await Promise.all([
        customerService.getCustomers(),
        opportunityService.getOpportunities(),
        contactService.getContacts()
      ]);
      
      setCustomers(customersRes);
      setOpportunities(opportunitiesRes);
      setContacts(contactsRes);
    } catch (error) {
      message.error('获取关联数据失败');
    }
  };

  // 根据客户ID获取订单列表
  const fetchOrdersByCustomer = async (customerId: number) => {
    try {
      const ordersRes = await orderService.getOrdersByCustomer(customerId);
      setOrders(ordersRes);
    } catch (error) {
      message.error('获取订单列表失败');
    }
  };

  // 获取合同附件
  const fetchContractAttachments = async (id: number) => {
    if (!id) return;
    
    try {
      const response = await apiClient.get(`/crm/contracts/${id}/attachments`);
      if (response.data.code === 200) {
        setAttachments(response.data.data.items || []);
      }
    } catch (error) {
      message.error('获取合同附件失败');
    }
  };

  // 获取审批模式配置
  const fetchApprovalMode = async () => {
    try {
      const response = await apiClient.get('/crm/approval-mode');
      if (response.data.code === 200) {
        const mode = response.data.data.mode;
        setApprovalMode(mode);
        
        // 决定是否显示按钮
        if (mode === 'native') {
          setShowApprovalButton(true);
        } else if (mode === 'js-sdk') {
          setShowApprovalButton(isInWechatWorkEnv);
        }
      }
    } catch (error) {
      console.error('获取审批模式失败:', error);
      // 出错时默认行为
      setShowApprovalButton(isInWechatWorkEnv);
    }
  };

  useEffect(() => {
    fetchRelatedData();
    fetchApprovalMode();
    
    if ((mode === 'edit' || mode === 'view') && contractId) {
      fetchContractDetail(contractId);
      fetchContractAttachments(contractId);
    } else if (mode === 'create') {
      form.resetFields();
    }
  }, [contractId, mode, isInWechatWorkEnv]);

  // 获取合同关联的订单
  const fetchContractOrders = async (contractId: number) => {
    try {
      const orders = await contractService.getContractOrders(contractId);
      setContractOrders(orders);
      setSelectedOrderIds(orders.map((o: any) => o.id));
    } catch (error) {
      message.error('获取合同关联订单失败');
    }
  };

  // 获取合同关联的联系人
  const fetchContractContacts = async (contractId: number) => {
    try {
      setContactLoading(true);
      const contacts = await contractService.getContractContacts(contractId);
      setContractContacts(contacts);
    } catch (error) {
      message.error('获取合同关联联系人失败');
    } finally {
      setContactLoading(false);
    }
  };

  // 关联联系人到合同
  const associateContactsToContract = async () => {
    const targetContractId = contractId || tempContractId;
    if (!targetContractId || selectedContactIds.length === 0) return;
    try {
      setContactLoading(true);
      await contractService.associateContactsWithContract(targetContractId, selectedContactIds);
      message.success('联系人关联成功');
      fetchContractContacts(targetContractId);
      setSelectedContactIds([]);
    } catch (error) {
      message.error('联系人关联失败');
    } finally {
      setContactLoading(false);
    }
  };

  // 从合同移除联系人
  const removeContactFromContract = async (contactId: number) => {
    const targetContractId = contractId || tempContractId;
    if (!targetContractId) return;
    try {
      setContactLoading(true);
      await contractService.removeContactFromContract(targetContractId, [contactId]);
      message.success('联系人移除成功');
      fetchContractContacts(targetContractId);
    } catch (error) {
      message.error('联系人移除失败');
    } finally {
      setContactLoading(false);
    }
  };

  // 关联订单到合同
  const associateOrdersToContract = async () => {
    const targetContractId = contractId || tempContractId;
    if (!targetContractId || selectedOrderIds.length === 0) return;
    try {
      setOrderLoading(true);
      await contractService.associateOrdersWithContract(targetContractId, selectedOrderIds);
      message.success('订单关联成功');
      fetchContractOrders(targetContractId);
      setSelectedOrderIds([]);
    } catch (error) {
      message.error('订单关联失败');
    } finally {
      setOrderLoading(false);
    }
  };

  // 从合同移除订单
  const removeOrderFromContract = async (orderId: number) => {
    const targetContractId = contractId || tempContractId;
    if (!targetContractId) return;
    try {
      setOrderLoading(true);
      await contractService.removeOrderFromContract(targetContractId, [orderId]);
      message.success('订单移除成功');
      fetchContractOrders(targetContractId);
    } catch (error) {
      message.error('订单移除失败');
    } finally {
      setOrderLoading(false);
    }
  };

  const fetchContractDetail = async (id: number) => {
    setLoading(true);
    try {
      // 使用聚合服务接口获取合同详情
      const contract = await contractService.getContract(id);
      
      // 转换数据格式以匹配表单字段
      const formData = {
        contractNumber: contract.contractNumber,
        name: contract.contractName,
        description: contract.description || '',
        amount: contract.amount,
        currency: contract.currency,
        signingDate: contract.signingDate ? dayjs(contract.signingDate) : null,
        effectiveDate: contract.effectiveDate ? dayjs(contract.effectiveDate) : null,
        expirationDate: contract.expirationDate ? dayjs(contract.expirationDate) : null,
        customerId: contract.customerId,
        opportunityId: contract.opportunityId || null,
        contactId: contract.contactId || null,
        assignedTo: contract.assignedTo,
        status: getContractStatusText(contract.status)
      };
      
      // 更新选择的客户ID
      setSelectedCustomerId(contract.customerId || null);
      
      // 根据客户ID获取对应的联系人列表
      if (contract.customerId) {
        try {
          const customerContacts = await contactService.getContactsByCustomer(contract.customerId);
          setContacts(customerContacts);
          // 获取客户的订单列表
          fetchOrdersByCustomer(contract.customerId);
        } catch (error) {
          message.error('获取联系人列表失败');
        }
      }
      
      // 获取合同关联的订单
      fetchContractOrders(id);
      // 获取合同关联的联系人
      fetchContractContacts(id);
      
      setContract(contract);
      form.setFieldsValue(formData);
    } catch (error) {
      message.error('获取合同详情失败');
    } finally {
      setLoading(false);
    }
  };
  
  // 发起审批
  const handleInitiateApproval = async () => {
    if (!contract || !contractId) return;
    
    if (approvalMode === 'native') {
      // 发起原生审批
      try {
        const response = await apiClient.post(`/crm/contracts/${contractId}/initiate-native-approval`);
        if (response.data.code === 200) {
          message.success('审批发起成功');
          // 刷新合同详情
          if (contractId) {
            fetchContractDetail(contractId);
          }
        } else {
          message.error(response.data.message || '审批发起失败');
        }
      } catch (error) {
        console.error('发起原生审批失败:', error);
        message.error('审批发起失败');
      }
    } else {
      // 发起JS-SDK审批
      if (!isInWechatWorkEnv) {
        message.warning('请在企业微信中打开以使用审批功能');
        return;
      }
      
      // 如果SDK未就绪，尝试重新初始化
      let currentSdkReady = sdkReady;
      if (!currentSdkReady) {
        message.loading({ content: '正在初始化企微SDK...', key: 'initSdk' });
        try {
          const { reinitWechatSdk } = await import('@/utils/wechatApproval');
          currentSdkReady = await reinitWechatSdk();
          message.destroy('initSdk');
          
          if (!currentSdkReady) {
            message.error('企微SDK初始化失败，请刷新页面重试');
            return;
          }
          message.success('企微SDK初始化成功');
        } catch (error) {
          message.destroy('initSdk');
          message.error('企微SDK初始化失败');
          return;
        }
      }
      
      // 查找选中的客户名称
      const selectedCustomer = customers.find(c => c.id === contract.customerId);
      
      await initiateContractApproval(
        contractId,
        {
          contractNumber: contract.contractNumber,
          contractName: contract.contractName || contract.name,
          amount: contract.amount,
          currency: contract.currency,
          customerName: selectedCustomer?.customerName
        },
        async (success, result) => {
          if (success) {
            message.success('审批发起成功');
            
            try {
              // 更新合同审批状态
              const thirdNo = result; // 回调现在返回 thirdNo
              await contractService.updateContract(contractId, {
                approvalThirdNo: thirdNo,
                approvalInitiatedAt: new Date().toISOString(),
                status: '待审批' // 更新为待审批状态
              });
              
              // 刷新合同详情
              if (contractId) {
                fetchContractDetail(contractId);
              }
            } catch (error) {
              console.error('更新合同审批状态失败:', error);
              message.error('审批发起成功，但更新合同状态失败');
            }
          } else {
            message.error(result || '审批发起失败');
          }
        }
      );
    }
  };
  
  // 查看审批详情
  const handleViewApproval = async () => {
    if (!contract?.approvalThirdNo) {
      message.warning('暂无审批信息');
      return;
    }
    
    if (!isInWechatWorkEnv) {
      message.warning('请在企业微信中打开以查看审批');
      return;
    }
    
    if (!sdkReady) {
      message.warning('企微SDK未就绪，请稍后重试');
      return;
    }
    
    await viewContractApproval(contract.approvalThirdNo);
  };
  
  // 编辑合同
  const handleEdit = () => {
    if (onEdit) {
      onEdit();
    } else {
      onSuccess();
    }
  };
  
  // 合同状态中文映射
  const getContractStatusText = (status: string) => {
    const statusMap: Record<string, string> = {
      'draft': '草稿',
      'pending_approval': '待审批',
      'approved': '已审批',
      'signed': '已签署',
      'executing': '执行中',
      'completed': '已完成',
      'terminated': '已终止',
      '草稿': '草稿',
      '待审批': '待审批',
      '已审批': '已审批',
      '已签署': '已签署',
      '执行中': '执行中',
      '已完成': '已完成',
      '已终止': '已终止'
    };
    return statusMap[status] || status;
  };

  // 获取审批状态标签
  const getApprovalStatusTag = () => {
    if (!contract?.approvalThirdNo) {
      return <Tag color="default">未发起审批</Tag>;
    }
    
    const statusMap: Record<string, { color: string; text: string }> = {
      'pending_approval': { color: 'orange', text: '待审批' },
      'approved': { color: 'green', text: '已审批' },
      'rejected': { color: 'red', text: '已驳回' },
      'draft': { color: 'default', text: '草稿' }
    };
    
    const statusInfo = statusMap[contract.status] || { color: 'default', text: contract.status };
    return <Tag color={statusInfo.color}>{statusInfo.text}</Tag>;
  };


  const handleUpload = async (file: any) => {
    if (!contractId) {
      message.error('请先保存合同再上传附件');
      return false;
    }

    const formData = new FormData();
    formData.append('file', file);
    
    try {
      setUploading(true);
      const response = await apiClient.post(
        `/crm/contracts/${contractId}/attachments/upload`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data'
          }
        }
      );
      
      if (response.data.code === 200) {
        message.success('文件上传成功');
        fetchContractAttachments(contractId);
        return true;
      } else {
        message.error(response.data.message || '文件上传失败');
        return false;
      }
    } catch (error) {
      message.error('文件上传失败');
      return false;
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (attachment: Attachment) => {
    try {
      const response = await apiClient.get(
        `/crm/contracts/attachments/${attachment.id}/download`,
        {
          responseType: 'blob'
        }
      );
      
      // 创建下载链接
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', attachment.name);
      document.body.appendChild(link);
      link.click();
      
      // 清理
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      message.error('文件下载失败');
    }
  };

  const handleDelete = async (attachmentId: number) => {
    Modal.confirm({
      title: '确认删除',
      content: '确定要删除这个附件吗？',
      okText: '确认',
      cancelText: '取消',
      onOk: async () => {
        try {
          const response = await apiClient.delete(`/crm/contracts/attachments/${attachmentId}`);
          
          if (response.data.code === 200) {
            message.success('附件删除成功');
            fetchContractAttachments(contractId!);
          } else {
            message.error(response.data.message || '附件删除失败');
          }
        } catch (error) {
          message.error('附件删除失败');
        }
      }
    });
  };

  const onFinish = async (values: any) => {
    setSubmitting(true);
    try {
      // 格式化日期字段
      const formattedValues: any = {
        ...values,
        signingDate: values.signingDate ? values.signingDate.format('YYYY-MM-DD') : null,
        effectiveDate: values.effectiveDate ? values.effectiveDate.format('YYYY-MM-DD') : null,
        expirationDate: values.expirationDate ? values.expirationDate.format('YYYY-MM-DD') : null,
      };

      if (mode === 'create') {
        // 创建合同
        const contractData: ContractCreate = {
          contractNumber: formattedValues.contractNumber,
          contractName: formattedValues.name,
          description: formattedValues.description,
          amount: formattedValues.amount,
          currency: formattedValues.currency,
          signingDate: formattedValues.signingDate,
          effectiveDate: formattedValues.effectiveDate,
          expirationDate: formattedValues.expirationDate,
          customerId: formattedValues.customerId,
          opportunityId: formattedValues.opportunityId,
          contactId: undefined, // 不再使用单个联系人
          assignedTo: formattedValues.assignedTo || 0,
          status: formattedValues.status
        };
        
       const result = await contractService.createContract(contractData);
        message.success('合同创建成功');
        // 保存临时合同ID用于关联操作
        setTempContractId(result.id);
        // 创建成功后获取合同ID，用于后续附件上传
        if (result.id) {
          fetchContractAttachments(result.id);
        }
      } else if (mode === 'edit' && contractId) {
        // 更新合同
        const contractData: ContractUpdate = {
          contractNumber: formattedValues.contractNumber,
          contractName: formattedValues.name,
          description: formattedValues.description,
          amount: formattedValues.amount,
          currency: formattedValues.currency,
          signingDate: formattedValues.signingDate,
          effectiveDate: formattedValues.effectiveDate,
          expirationDate: formattedValues.expirationDate,
          customerId: formattedValues.customerId,
          opportunityId: formattedValues.opportunityId,
          contactId: formattedValues.contactId,
          assignedTo: formattedValues.assignedTo,
          status: formattedValues.status
        };
        
        await contractService.updateContract(contractId, contractData);
        message.success('合同更新成功');
      }
      
      onSuccess();
    } catch (error) {
      message.error(mode === 'create' ? '合同创建失败' : '合同更新失败');
    } finally {
      setSubmitting(false);
    }
  };

  const isViewMode = mode === 'view';

  return (
    <Spin spinning={loading}>
      <PageTransition type="jelly">
        <Form
          id="contractForm"
          form={form}
          layout="vertical"
          onFinish={onFinish}
          disabled={isViewMode}
        >
        <Card title="基本信息" size="small">
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="contractNumber"
                label="合同编号"
                rules={[{ required: true, message: '请输入合同编号' }]}
              >
                <Input placeholder="请输入合同编号" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="name"
                label="合同名称"
                rules={[{ required: true, message: '请输入合同名称' }]}
              >
                <Input placeholder="请输入合同名称" />
              </Form.Item>
            </Col>
          </Row>
          
          <Form.Item
            name="description"
            label="合同描述"
          >
            <TextArea placeholder="请输入合同描述" rows={3} />
          </Form.Item>
        </Card>

        {/* 附件管理部分 */}
        {(mode === 'edit' || mode === 'view') && (
          <Card title="附件管理" size="small" style={{ marginTop: 16 }}>
            {!isViewMode && (
              <div style={{ marginBottom: 16 }}>
                <Upload
                  beforeUpload={handleUpload}
                  fileList={fileList}
                  multiple={false}
                  showUploadList={false}
                  disabled={uploading}
                >
                  <Button icon={<UploadOutlined />} loading={uploading}>
                    上传附件
                  </Button>
                </Upload>
              </div>
            )}
            
            {attachments.length > 0 ? (
              <List
                dataSource={attachments}
                renderItem={(item) => (
                  <List.Item
                    actions={[
                      <Button 
                        type="link" 
                        icon={<DownloadOutlined />} 
                        onClick={() => handleDownload(item)}
                      >
                        下载
                      </Button>,
                      !isViewMode && (
                        <Button 
                          type="link" 
                          icon={<DeleteOutlined />} 
                          danger
                          onClick={() => handleDelete(item.id)}
                        >
                          删除
                        </Button>
                      )
                    ].filter(Boolean)}
                  >
                    <List.Item.Meta
                      title={<Text strong>{item.name}</Text>}
                      description={
                        <div>
                          <div>文件大小: {Math.round(item.file_size / 1024)} KB</div>
                          <div>上传时间: {new Date(item.uploaded_at).toLocaleString()}</div>
                          {item.description && <div>描述: {item.description}</div>}
                        </div>
                      }
                    />
                  </List.Item>
                )}
              />
            ) : (
              <div style={{ textAlign: 'center', padding: 20, color: '#999' }}>
                {isViewMode ? '暂无附件' : '暂无附件，请点击上方按钮上传'}
              </div>
            )}
          </Card>
        )}
        
        <Card title="金额与时间信息" size="small" style={{ marginTop: 16 }}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="amount"
                label="合同金额"
                rules={[{ required: true, message: '请输入合同金额' }]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  placeholder="请输入合同金额"
                  formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                  parser={value => value!.replace(/\$\s?|(,*)/g, '') as any}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="currency"
                label="货币类型"
                rules={[{ required: true, message: '请选择货币类型' }]}
              >
                <Select placeholder="请选择货币类型">
                  <Option value="CNY">人民币 (CNY)</Option>
                  <Option value="USD">美元 (USD)</Option>
                  <Option value="EUR">欧元 (EUR)</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
          
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="signingDate"
                label="签署日期"
              >
                <DatePicker style={{ width: '100%' }} placeholder="请选择签署日期" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="effectiveDate"
                label="生效日期"
              >
                <DatePicker style={{ width: '100%' }} placeholder="请选择生效日期" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="expirationDate"
                label="截止日期"
              >
                <DatePicker style={{ width: '100%' }} placeholder="请选择截止日期" />
              </Form.Item>
            </Col>
          </Row>
          
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="status"
                label="合同状态"
                rules={[{ required: true, message: '请选择合同状态' }]}
              >
                <Select placeholder="请选择合同状态">
                  <Option value="草稿">草稿</Option>
                  <Option value="待审批">待审批</Option>
                  <Option value="已审批">已审批</Option>
                  <Option value="已签署">已签署</Option>
                  <Option value="执行中">执行中</Option>
                  <Option value="已完成">已完成</Option>
                  <Option value="已终止">已终止</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

        </Card>
        
        <Card title="关联信息" size="small" style={{ marginTop: 16 }}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="customerId"
                label="客户"
                rules={[{ required: true, message: '请选择客户' }]}
              >
                <Select 
                  placeholder="请选择客户" 
                  loading={customers.length === 0}
                  onChange={async (value) => {
                    setSelectedCustomerId(value);
                    if (value) {
                      try {
                        const customerContacts = await contactService.getContactsByCustomer(value);
                        setContacts(customerContacts);
                        // 获取客户的订单列表
                        fetchOrdersByCustomer(value);
                      } catch (error) {
                        message.error('获取联系人列表失败');
                      }
                    }
                  }}
                >
                  {customers.map(customer => (
                    <Option key={customer.id} value={customer.id}>
                      {customer.customerName}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="opportunityId"
                label="商机"
              >
                <Select placeholder="请选择商机" loading={opportunities.length === 0}>
                  {opportunities.map(opportunity => (
                    <Option key={opportunity.id} value={opportunity.id}>
                      {opportunity.opportunityName}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          
          <Row gutter={16}>
            <Col span={12}>
              <OwnerField name="assignedTo" label="负责人" required={true} />
            </Col>
          </Row>
        </Card>
        
        {/* 查看模式下显示关联订单（移至操作字段下方） */}
        {isViewMode && contractOrders.length > 0 && (
          <Card title="关联订单" size="small" style={{ marginTop: 16 }}>
            <Row gutter={16}>
              <Col span={24}>
                <div style={{ marginTop: 8 }}>
                  {contractOrders.map((order: any) => (
                    <Tag key={order.id} color="blue" style={{ marginRight: 8, marginBottom: 8 }}>
                      {order.orderNumber || order.order_number || `订单${order.id}`}
                    </Tag>
                  ))}
                </div>
              </Col>
            </Row>
          </Card>
        )}
        
        {/* 查看模式下显示关联联系人 */}
        {isViewMode && contractContacts.length > 0 && (
          <Card title="关联联系人" size="small" style={{ marginTop: 16 }}>
            <List
              loading={contactLoading}
              dataSource={contractContacts}
              renderItem={(contact) => (
                <List.Item>
                  <List.Item.Meta
                    title={contact.name}
                    description={`邮箱: ${contact.email} | 电话: ${contact.phone || '未填写'} | 职位: ${contact.jobTitle || '未填写'}`}
                  />
                </List.Item>
              )}
            />
          </Card>
        )}
        
        {/* 编辑/创建模式下关联联系人编辑区 */}
        {!isViewMode && (
          <Card title="关联联系人" size="small" style={{ marginTop: 16 }}>
            <div style={{ marginBottom: 16 }}>
              <Select
                mode="multiple"
                placeholder="选择要关联的联系人"
                style={{ width: '70%' }}
                loading={contactLoading}
                disabled={!selectedCustomerId}
                value={selectedContactIds}
                onChange={(value) => {
                  const numberValues = value ? value.map(id => Number(id)) : [];
                  setSelectedContactIds(numberValues);
                }}
                filterOption={(input, option) =>
                  option?.children ?
                  String(option.children).toLowerCase().includes(input.toLowerCase())
                  : false
                }
              >
                {contacts
                  .filter(contact => !contractContacts.some(cc => cc.id === contact.id))
                  .map(contact => (
                    <Select.Option key={contact.id} value={contact.id}>
                      {contact.name} ({contact.email})
                    </Select.Option>
                  ))
                }
              </Select>
              <Button
                type="primary"
                style={{ marginLeft: 8 }}
                loading={contactLoading}
                disabled={!selectedCustomerId || selectedContactIds.length === 0 || (!contractId && !tempContractId)}
                onClick={associateContactsToContract}
              >
                关联联系人
              </Button>
            </div>
            
            <List
              loading={contactLoading}
              dataSource={contractContacts}
              renderItem={(contact) => (
                <List.Item
                  actions={[
                    <Button 
                      type="link" 
                      danger
                      onClick={() => removeContactFromContract(contact.id)}
                    >
                      移除
                    </Button>,
                  ]}
                >
                  <List.Item.Meta
                    title={contact.name}
                    description={`邮箱: ${contact.email} | 电话: ${contact.phone || '未填写'} | 职位: ${contact.jobTitle || '未填写'}`}
                  />
                </List.Item>
              )}
              locale={{ emptyText: '暂无关联联系人' }}
            />
          </Card>
        )}
        
        {/* 编辑/创建模式下关联订单编辑区 */}
        {!isViewMode && (
          <Card title="关联订单" size="small" style={{ marginTop: 16 }}>
            <div style={{ marginBottom: 16 }}>
              <Select
                mode="multiple"
                placeholder="选择要关联的订单"
                style={{ width: '70%' }}
                loading={orderLoading}
                disabled={!selectedCustomerId}
                value={selectedOrderIds}
                onChange={(value) => {
                  const numberValues = value ? value.map(id => Number(id)) : [];
                  setSelectedOrderIds(numberValues);
                }}
                filterOption={(input, option) =>
                  option?.children ?
                  String(option.children).toLowerCase().includes(input.toLowerCase())
                  : false
                }
              >
                {orders
                  .filter(order => !contractOrders.some(co => co.id === order.id))
                  .map(order => (
                    <Select.Option key={order.id} value={order.id}>
                      {order.orderNumber} - {order.description || '无描述'}
                    </Select.Option>
                  ))
                }
              </Select>
              <Button
                type="primary"
                style={{ marginLeft: 8 }}
                loading={orderLoading}
                disabled={!selectedCustomerId || selectedOrderIds.length === 0 || (!contractId && !tempContractId)}
                onClick={associateOrdersToContract}
              >
                关联订单
              </Button>
            </div>
            
            <List
              loading={orderLoading}
              dataSource={contractOrders}
              renderItem={(order) => (
                <List.Item
                  actions={[
                    <Button 
                      type="link" 
                      danger
                      onClick={() => removeOrderFromContract(order.id)}
                    >
                      移除
                    </Button>,
                  ]}
                >
                  <List.Item.Meta
                    title={order.orderNumber || `订单${order.id}`}
                    description={`金额: ¥${order.amount} | 描述: ${order.description || '无描述'}`}
                  />
                </List.Item>
              )}
              locale={{ emptyText: '暂无关联订单' }}
            />
          </Card>
        )}
        
        {/* 审批信息卡片 */}
        {(mode === 'view' || mode === 'edit') && contract && (
          <Card title="审批信息" size="small" style={{ marginTop: 16 }}>
            <Row gutter={16}>
              <Col span={24}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <Text strong>审批状态：</Text>
                    {getApprovalStatusTag()}
                  </div>
                  {showApprovalButton && (
                    <Space>
                      {!contract.approvalThirdNo && (
                        <Button type="primary" onClick={handleInitiateApproval}>
                          发起审批
                        </Button>
                      )}
                      {contract.approvalThirdNo && approvalMode === 'js-sdk' && isInWechatWorkEnv && (
                        <Button onClick={handleViewApproval}>
                          查看审批
                        </Button>
                      )}
                      {contract.approvalThirdNo && approvalMode === 'native' && contract.approvalUrl && (
                        <Button href={contract.approvalUrl} target="_blank">
                          查看审批
                        </Button>
                      )}
                    </Space>
                  )}
                </div>
                {contract.approvalInitiatedAt && (
                  <div style={{ marginTop: 8 }}>
                    <Text type="secondary">审批发起时间：{new Date(contract.approvalInitiatedAt).toLocaleString()}</Text>
                  </div>
                )}
                {(!isInWechatWorkEnv && approvalMode === 'js-sdk') && (
                  <div style={{ marginTop: 12, padding: '12px 16px', backgroundColor: '#fff7e6', border: '1px solid #ffd591', borderRadius: 4 }}>
                    <Text type="warning" style={{ fontSize: 13 }}>
                      💡 提示：JS-SDK模式下，发起审批和查看审批详情功能需要在企业微信客户端中打开使用
                    </Text>
                  </div>
                )}
              </Col>
            </Row>
          </Card>
        )}
      </Form>
      
      {isViewMode ? (
        <div style={{ textAlign: 'right', padding: '20px', borderTop: '1px solid #f0f0f0' }}>
          <Button type="primary" onClick={handleEdit}>
            编辑
          </Button>
        </div>
      ) : (
        <div style={{ textAlign: 'right', padding: '20px', borderTop: '1px solid #f0f0f0' }}>
          <Button onClick={onClose} style={{ marginRight: 8 }}>
            取消
          </Button>
          <Button type="primary" htmlType="submit" form="contractForm" loading={submitting}>
            {mode === 'create' ? '创建' : '保存'}
          </Button>
        </div>
      )}
        </PageTransition>
    </Spin>
  );
};

export default ContractDetail;





















// import React, { useEffect, useState } from 'react';
// import {
//   Form,
//   Input,
//   InputNumber,
//   DatePicker,
//   Select,
//   Button,
//   Card,
//   Row,
//   Col,
//   message,
//   Spin
// } from 'antd';
// // import { useNavigate } from 'react-router-dom';
// import dayjs from 'dayjs';
// // 引入聚合服务接口
// import { contractService, customerService, opportunityService, contactService } from '@/services';
// // 引入类型定义
// import {  ContractCreate, ContractUpdate, Customer, Opportunity, Contact, User } from '@/types';

// const { TextArea } = Input;
// const { Option } = Select;

// interface Props {
//   contractId?: number;
//   mode: 'create' | 'edit' | 'view';
//   onClose: () => void;
//   onSuccess: () => void;
// }

// const ContractDetail: React.FC<Props> = ({ contractId, mode, onClose }) => {
//   const [form] = Form.useForm();
//   const [loading, setLoading] = useState(false);
//   const [submitting, setSubmitting] = useState(false);
//   // 关联数据状态
//   const [customers, setCustomers] = useState<Customer[]>([]);
//   const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
//   const [contacts, setContacts] = useState<Contact[]>([]);
//   const [assignees, setAssignees] = useState<User[]>([]);
//   // const navigate = useNavigate();

//   // 获取关联数据
//   const fetchRelatedData = async () => {
//     try {
//       // 并行获取所有关联数据
//       const [customersRes, opportunitiesRes, contactsRes] = await Promise.all([
//         customerService.getCustomers(),
//         opportunityService.getOpportunities(),
//         contactService.getContacts()
//       ]);
      
//       setCustomers(customersRes);
//       setOpportunities(opportunitiesRes);
//       setContacts(contactsRes);
      
//       // 简化处理负责人数据，实际应该从用户服务获取
//       // 这里为了简化直接使用演示数据
//       setAssignees([
//         { id: 1, username: '张三', fullName: '张三', userId: '1', isAdmin: false, isActive: true, isSuperuser: false, userType: 'admin', createdAt: '' },
//         { id: 2, username: '李四', fullName: '李四', userId: '2', isAdmin: false, isActive: true, isSuperuser: false, userType: 'admin', createdAt: '' }
//       ]);
//     } catch (error) {
//       message.error('获取关联数据失败');
//     }
//   };

//   useEffect(() => {
//     fetchRelatedData();
    
//     if ((mode === 'edit' || mode === 'view') && contractId) {
//       fetchContractDetail(contractId);
//     } else if (mode === 'create') {
//       form.resetFields();
//     }
//   }, [contractId, mode]);

//   const fetchContractDetail = async (id: number) => {
//     setLoading(true);
//     try {
//       // 使用聚合服务接口获取合同详情
//       const contract = await contractService.getContract(id);
      
//       // 转换数据格式以匹配表单字段
//       const formData = {
//         contractNumber: contract.contractNumber,
//         name: contract.name,
//         description: contract.description || '',
//         amount: contract.amount,
//         currency: contract.currency,
//         signingDate: contract.signingDate ? dayjs(contract.signingDate) : null,
//         effectiveDate: contract.effectiveDate ? dayjs(contract.effectiveDate) : null,
//         expirationDate: contract.expirationDate ? dayjs(contract.expirationDate) : null,
//         customerId: contract.customerId,
//         opportunityId: contract.opportunityId || null,
//         contactId: contract.contactId || null,
//         assignedTo: contract.assignedTo,
//         status: contract.status
//       };
      
//       form.setFieldsValue(formData);
//     } catch (error) {
//       message.error('获取合同详情失败');
//     } finally {
//       setLoading(false);
//     }
//   };

//   const onFinish = async (values: any) => {
//     setSubmitting(true);
//     try {
//       // 格式化日期字段
//       const formattedValues: any = {
//         ...values,
//         signingDate: values.signingDate ? values.signingDate.format('YYYY-MM-DD') : null,
//         effectiveDate: values.effectiveDate ? values.effectiveDate.format('YYYY-MM-DD') : null,
//         expirationDate: values.expirationDate ? values.expirationDate.format('YYYY-MM-DD') : null,
//       };

//       if (mode === 'create') {
//         // 创建合同
//         const contractData: ContractCreate = {
//           contractNumber: formattedValues.contractNumber,
//           name: formattedValues.name,
//           description: formattedValues.description,
//           amount: formattedValues.amount,
//           currency: formattedValues.currency,
//           signingDate: formattedValues.signingDate,
//           effectiveDate: formattedValues.effectiveDate,
//           expirationDate: formattedValues.expirationDate,
//           customerId: formattedValues.customerId,
//           opportunityId: formattedValues.opportunityId,
//           contactId: formattedValues.contactId,
//           assignedTo: formattedValues.assignedTo || 0,
//           status: formattedValues.status
//         };
        
//         await contractService.createContract(contractData);
//         message.success('合同创建成功');
//       } else if (mode === 'edit' && contractId) {
//         // 更新合同
//         const contractData: ContractUpdate = {
//           contractNumber: formattedValues.contractNumber,
//           name: formattedValues.name,
//           description: formattedValues.description,
//           amount: formattedValues.amount,
//           currency: formattedValues.currency,
//           signing_date: formattedValues.signingDate,
//           effective_date: formattedValues.effectiveDate,
//           expiration_date: formattedValues.expirationDate,
//           customer_id: formattedValues.customerId,
//           opportunity_id: formattedValues.opportunityId,
//           contact_id: formattedValues.contactId,
//           assigned_to: formattedValues.assignedTo,
//           status: formattedValues.status
//         };
        
//         await contractService.updateContract(contractId, contractData);
//         message.success('合同更新成功');
//       }
      
//       onClose();
//     } catch (error) {
//       message.error(mode === 'create' ? '合同创建失败' : '合同更新失败');
//     } finally {
//       setSubmitting(false);
//     }
//   };

//   const isViewMode = mode === 'view';

//   return (
//     <Spin spinning={loading}>
//       <Form
//         form={form}
//         layout="vertical"
//         onFinish={onFinish}
//         disabled={isViewMode}
//       >
//         <Card title="基本信息" size="small">
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="contractNumber"
//                 label="合同编号"
//                 rules={[{ required: true, message: '请输入合同编号' }]}
//               >
//                 <Input placeholder="请输入合同编号" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="name"
//                 label="合同名称"
//                 rules={[{ required: true, message: '请输入合同名称' }]}
//               >
//                 <Input placeholder="请输入合同名称" />
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Form.Item
//             name="description"
//             label="合同描述"
//           >
//             <TextArea placeholder="请输入合同描述" rows={3} />
//           </Form.Item>
//         </Card>
        
//         <Card title="金额与时间信息" size="small" style={{ marginTop: 16 }}>
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="amount"
//                 label="合同金额"
//                 rules={[{ required: true, message: '请输入合同金额' }]}
//               >
//                 <InputNumber
//                   style={{ width: '100%' }}
//                   placeholder="请输入合同金额"
//                   formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
//                   parser={value => value!.replace(/\$\s?|(,*)/g, '') as any}
//                 />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="currency"
//                 label="货币类型"
//                 rules={[{ required: true, message: '请选择货币类型' }]}
//               >
//                 <Select placeholder="请选择货币类型">
//                   <Option value="CNY">人民币 (CNY)</Option>
//                   <Option value="USD">美元 (USD)</Option>
//                   <Option value="EUR">欧元 (EUR)</Option>
//                 </Select>
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Row gutter={16}>
//             <Col span={8}>
//               <Form.Item
//                 name="signingDate"
//                 label="签署日期"
//               >
//                 <DatePicker style={{ width: '100%' }} placeholder="请选择签署日期" />
//               </Form.Item>
//             </Col>
//             <Col span={8}>
//               <Form.Item
//                 name="effectiveDate"
//                 label="生效日期"
//               >
//                 <DatePicker style={{ width: '100%' }} placeholder="请选择生效日期" />
//               </Form.Item>
//             </Col>
//             <Col span={8}>
//               <Form.Item
//                 name="expirationDate"
//                 label="截止日期"
//               >
//                 <DatePicker style={{ width: '100%' }} placeholder="请选择截止日期" />
//               </Form.Item>
//             </Col>
//           </Row>
//         </Card>
        
//         <Card title="关联信息" size="small" style={{ marginTop: 16 }}>
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="customerId"
//                 label="客户"
//                 rules={[{ required: true, message: '请选择客户' }]}
//               >
//                 <Select placeholder="请选择客户" loading={customers.length === 0}>
//                   {customers.map(customer => (
//                     <Option key={customer.id} value={customer.id}>
//                       {customer.customerName}
//                     </Option>
//                   ))}
//                 </Select>
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="opportunityId"
//                 label="商机"
//               >
//                 <Select placeholder="请选择商机" loading={opportunities.length === 0}>
//                   {opportunities.map(opportunity => (
//                     <Option key={opportunity.id} value={opportunity.id}>
//                       {opportunity.name}
//                     </Option>
//                   ))}
//                 </Select>
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="contactId"
//                 label="联系人"
//               >
//                 <Select placeholder="请选择联系人" loading={contacts.length === 0}>
//                   {contacts.map(contact => (
//                     <Option key={contact.id} value={contact.id}>
//                       {contact.name}
//                     </Option>
//                   ))}
//                 </Select>
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="assignedTo"
//                 label="负责人"
//               >
//                 <Select placeholder="请选择负责人" loading={assignees.length === 0}>
//                   {assignees.map(assignee => (
//                     <Option key={assignee.id} value={assignee.id}>
//                       {assignee.fullName || assignee.username}
//                     </Option>
//                   ))}
//                 </Select>
//               </Form.Item>
//             </Col>
//           </Row>
//         </Card>
        
//         {!isViewMode && (
//           <div style={{ textAlign: 'right', padding: '20px' }}>
//             <Button onClick={onClose} style={{ marginRight: 8 }}>
//               取消
//             </Button>
//             <Button type="primary" htmlType="submit" loading={submitting}>
//               {mode === 'create' ? '创建' : '保存'}
//             </Button>
//           </div>
//         )}
//       </Form>
//     </Spin>
//   );
// };

// export default ContractDetail;















// import React, { useEffect, useState } from 'react';
// import {
//   Form,
//   Input,
//   InputNumber,
//   DatePicker,
//   Select,
//   Button,
//   Card,
//   Row,
//   Col,
//   message,
//   Spin
// } from 'antd';
// // import { useNavigate } from 'react-router-dom';
// import dayjs from 'dayjs';

// const { TextArea } = Input;
// const { Option } = Select;

// interface ContractFormData {
//   contract_number: string;
//   name: string;
//   description: string;
//   amount: number;
//   currency: string;
//   signing_date: dayjs.Dayjs | null;
//   effective_date: dayjs.Dayjs | null;
//   expiration_date: dayjs.Dayjs | null;
//   customer_id: number;
//   opportunity_id: number | null;
//   contact_id: number | null;
//   assigned_to: number | null;
//   status: string;
// }

// interface Props {
//   contractId?: number;
//   mode: 'create' | 'edit' | 'view';
//   onClose: () => void;
// }

// const ContractDetail: React.FC<Props> = ({ contractId, mode, onClose }) => {
//   const [form] = Form.useForm();
//   const [loading, setLoading] = useState(false);
//   const [submitting, setSubmitting] = useState(false);
//   // const navigate = useNavigate();

//   // 模拟客户数据
//   const customers = [
//     { id: 1, name: '阿里巴巴集团' },
//     { id: 2, name: '腾讯科技' },
//     { id: 3, name: '百度公司' },
//   ];

//   // 模拟商机数据
//   const opportunities = [
//     { id: 1, name: '企业级软件采购项目' },
//     { id: 2, name: '云服务年度合同' },
//   ];

//   // 模拟联系人数据
//   const contacts = [
//     { id: 1, name: '张经理' },
//     { id: 2, name: '李主管' },
//   ];

//   // 模拟负责人数据
//   const assignees = [
//     { id: 1, name: '张三' },
//     { id: 2, name: '李四' },
//   ];

//   useEffect(() => {
//     if ((mode === 'edit' || mode === 'view') && contractId) {
//       fetchContractDetail(contractId);
//     } else if (mode === 'create') {
//       form.resetFields();
//     }
//   }, [contractId, mode]);

//   const fetchContractDetail = async (id: number) => {
//     setLoading(true);
//     try {
//       // 模拟API调用
//       const mockData: ContractFormData = {
//         contract_number: 'HT2023001',
//         name: '企业级软件服务合同',
//         description: '提供企业级软件服务，包括定制开发和技术支持',
//         amount: 500000,
//         currency: 'CNY',
//         signing_date: dayjs('2023-05-15'),
//         effective_date: dayjs('2023-05-16'),
//         expiration_date: dayjs('2024-05-15'),
//         customer_id: 1,
//         opportunity_id: 1,
//         contact_id: 1,
//         assigned_to: 1,
//         status: 'active'
//       };
      
//       form.setFieldsValue(mockData);
//     } catch (error) {
//       message.error('获取合同详情失败');
//     } finally {
//       setLoading(false);
//     }
//   };

//   const onFinish = async (values: any) => {
//     setSubmitting(true);
//     try {
//       // 格式化日期字段
//       const formattedValues = {
//         ...values,
//         signing_date: values.signing_date ? values.signing_date.format('YYYY-MM-DD') : null,
//         effective_date: values.effective_date ? values.effective_date.format('YYYY-MM-DD') : null,
//         expiration_date: values.expiration_date ? values.expiration_date.format('YYYY-MM-DD') : null,
//       };

//       if (mode === 'create') {
//         // 模拟创建合同
//         console.log('创建合同:', formattedValues);
//         message.success('合同创建成功');
//       } else if (mode === 'edit' && contractId) {
//         // 模拟更新合同
//         console.log('更新合同:', formattedValues);
//         message.success('合同更新成功');
//       }
      
//       onClose();
//     } catch (error) {
//       message.error(mode === 'create' ? '合同创建失败' : '合同更新失败');
//     } finally {
//       setSubmitting(false);
//     }
//   };

//   const isViewMode = mode === 'view';

//   return (
//     <Spin spinning={loading}>
//       <Form
//         form={form}
//         layout="vertical"
//         onFinish={onFinish}
//         disabled={isViewMode}
//       >
//         <Card title="基本信息" size="small">
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="contract_number"
//                 label="合同编号"
//                 rules={[{ required: true, message: '请输入合同编号' }]}
//               >
//                 <Input placeholder="请输入合同编号" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="name"
//                 label="合同名称"
//                 rules={[{ required: true, message: '请输入合同名称' }]}
//               >
//                 <Input placeholder="请输入合同名称" />
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Form.Item
//             name="description"
//             label="合同描述"
//           >
//             <TextArea placeholder="请输入合同描述" rows={3} />
//           </Form.Item>
//         </Card>
        
//         <Card title="金额与时间信息" size="small" style={{ marginTop: 16 }}>
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="amount"
//                 label="合同金额"
//                 rules={[{ required: true, message: '请输入合同金额' }]}
//               >
//                 <InputNumber
//                   style={{ width: '100%' }}
//                   placeholder="请输入合同金额"
//                   formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
//                   parser={value => value!.replace(/\$\s?|(,*)/g, '') as any}
//                 />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="currency"
//                 label="货币类型"
//                 rules={[{ required: true, message: '请选择货币类型' }]}
//               >
//                 <Select placeholder="请选择货币类型">
//                   <Option value="CNY">人民币 (CNY)</Option>
//                   <Option value="USD">美元 (USD)</Option>
//                   <Option value="EUR">欧元 (EUR)</Option>
//                 </Select>
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Row gutter={16}>
//             <Col span={8}>
//               <Form.Item
//                 name="signing_date"
//                 label="签署日期"
//               >
//                 <DatePicker style={{ width: '100%' }} placeholder="请选择签署日期" />
//               </Form.Item>
//             </Col>
//             <Col span={8}>
//               <Form.Item
//                 name="effective_date"
//                 label="生效日期"
//               >
//                 <DatePicker style={{ width: '100%' }} placeholder="请选择生效日期" />
//               </Form.Item>
//             </Col>
//             <Col span={8}>
//               <Form.Item
//                 name="expiration_date"
//                 label="截止日期"
//               >
//                 <DatePicker style={{ width: '100%' }} placeholder="请选择截止日期" />
//               </Form.Item>
//             </Col>
//           </Row>
//         </Card>
        
//         <Card title="关联信息" size="small" style={{ marginTop: 16 }}>
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="customer_id"
//                 label="客户"
//                 rules={[{ required: true, message: '请选择客户' }]}
//               >
//                 <Select placeholder="请选择客户">
//                   {customers.map(customer => (
//                     <Option key={customer.id} value={customer.id}>
//                       {customer.name}
//                     </Option>
//                   ))}
//                 </Select>
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="opportunity_id"
//                 label="商机"
//               >
//                 <Select placeholder="请选择商机">
//                   {opportunities.map(opportunity => (
//                     <Option key={opportunity.id} value={opportunity.id}>
//                       {opportunity.name}
//                     </Option>
//                   ))}
//                 </Select>
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="contact_id"
//                 label="联系人"
//               >
//                 <Select placeholder="请选择联系人">
//                   {contacts.map(contact => (
//                     <Option key={contact.id} value={contact.id}>
//                       {contact.name}
//                     </Option>
//                   ))}
//                 </Select>
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="assigned_to"
//                 label="负责人"
//               >
//                 <Select placeholder="请选择负责人">
//                   {assignees.map(assignee => (
//                     <Option key={assignee.id} value={assignee.id}>
//                       {assignee.name}
//                     </Option>
//                   ))}
//                 </Select>
//               </Form.Item>
//             </Col>
//           </Row>
//         </Card>
        
//         {!isViewMode && (
//           <div style={{ textAlign: 'right', padding: '20px' }}>
//             <Button onClick={onClose} style={{ marginRight: 8 }}>
//               取消
//             </Button>
//             <Button type="primary" htmlType="submit" loading={submitting}>
//               {mode === 'create' ? '创建' : '保存'}
//             </Button>
//           </div>
//         )}
//       </Form>
//     </Spin>
//   );
// };

// export default ContractDetail;
import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Space,
  Tag,
  Modal,
  Form,
  Input,
  Select,
  InputNumber,
  DatePicker,
  message,
  Dropdown,
  Menu,
  Tooltip,
  Typography
} from 'antd';

const { Text } = Typography;
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  MoreOutlined,
  EyeOutlined,
  SafetyOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { Contract, Opportunity, Contact, Order } from '@/types';
import { contractService, opportunityService, contactService, orderService, userService, approvalService } from '@/services';
import { useOwnerField } from '@/hooks/useOwnerField';
import OwnerField from '@/components/common/OwnerField';
import { useWechatSdk } from '@/hooks/useWechatSdk';
import { initiateContractApproval, viewContractApproval } from '@/utils/wechatApproval';

const { Option } = Select;

interface ContractsPanelProps {
  customerId?: number;
}

const ContractsPanel: React.FC<ContractsPanelProps> = ({ customerId }) => {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingContract, setEditingContract] = useState<Contract | null>(null);
  const [viewingContract, setViewingContract] = useState<Contract | null>(null);
  const [form] = Form.useForm();
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [viewModalVisible, setViewModalVisible] = useState(false);
  const [opportunitiesLoading, setOpportunitiesLoading] = useState(false);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [contactsLoading, setContactsLoading] = useState(false);
  const [selectedContactIds, setSelectedContactIds] = useState<number[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [selectedOrderIds, setSelectedOrderIds] = useState<number[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const { canSeeOwner } = useOwnerField();
  const { sdkReady, isInWechatWorkEnv } = useWechatSdk();
  const [approvalMode, setApprovalMode] = useState<string>('js-sdk');
  const [showApprovalButton, setShowApprovalButton] = useState<boolean>(false);

  useEffect(() => {
    if (customerId) {
      // 先加载商机、联系人、订单，再加载合同
      const initData = async () => {
        await loadOpportunities();
        await loadContacts();
        await loadOrders();
        await loadUsers();
        await loadContracts();
        await fetchApprovalMode();
      };
      initData();
    }
  }, [customerId]);

  const fetchApprovalMode = async () => {
    try {
      const response = await approvalService.getApprovalMode();
      const mode = response.data?.mode || 'js-sdk';
      setApprovalMode(mode);
      // 决定是否显示审批按钮
      setShowApprovalButton(
        mode === 'native' || (mode === 'js-sdk' && isInWechatWorkEnv)
      );
    } catch (error) {
      console.error('获取审批模式失败:', error);
      // 默认使用js-sdk模式
      setApprovalMode('js-sdk');
      setShowApprovalButton(isInWechatWorkEnv);
    }
  };

  const loadUsers = async () => {
    try {
      const data = await userService.getUsers();
      setUsers(data);
    } catch (error) {
      message.error('加载用户数据失败');
      console.error('Error loading users:', error);
    }
  };

  const getUserName = (userId: number | string) => {
    const user = users.find(u => Number(u.id) === Number(userId));
    return user ? (user.username || user.fullName || `用户${userId}`) : userId;
  };

  const loadOrders = async () => {
    if (!customerId) return;
    
    setOrdersLoading(true);
    try {
      const data = await orderService.getOrdersByCustomer(customerId);
      setOrders(data);
    } catch (error) {
      message.error('加载订单数据失败');
      console.error('Error loading orders:', error);
      setOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  };

  const loadOpportunities = async () => {
    if (!customerId) return;
    
    setOpportunitiesLoading(true);
    try {
      const data = await opportunityService.getOpportunities();
      // 确保类型一致进行比较
      const customerOpportunities = data.filter(o => Number(o.customerId) === Number(customerId));
      setOpportunities(customerOpportunities);
    } catch (error) {
      message.error('加载商机数据失败');
      console.error('Error loading opportunities:', error);
    } finally {
      setOpportunitiesLoading(false);
    }
  };

  const loadContacts = async () => {
    if (!customerId) return;
    
    setContactsLoading(true);
    try {
      // 直接使用 getContactsByCustomer 方法获取指定客户的联系人
      const customerContacts = await contactService.getContactsByCustomer(customerId);
      setContacts(customerContacts);
    } catch (error) {
      message.error('加载联系人数据失败');
      console.error('Error loading contacts:', error);
      // 出错时设置为空数组，避免后续操作出错
      setContacts([]);
    } finally {
      setContactsLoading(false);
    }
  };

  const loadContracts = async () => {
    if (!customerId) return;
    
    setLoading(true);
    try {
      // 获取所有合同，然后过滤出当前客户的合同
      const data = await contractService.getContracts();
      const customerContracts = data.filter(c => c.customerId === customerId);
      setContracts(customerContracts);
    } catch (error) {
      message.error('加载合同数据失败');
      console.error('Error loading contracts:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingContract(null);
    form.resetFields();
    setSelectedContactIds([]);
    setSelectedOrderIds([]);
    setModalVisible(true);
  };

  const handleEdit = async (contract: Contract) => {
    setEditingContract(contract);
    
    // 处理日期字段，确保它们是 dayjs 对象
    const contractWithDayjsDates = {
      ...contract,
      // 确保日期字段是 dayjs 对象
      signingDate: contract.signingDate ? dayjs(contract.signingDate) : undefined,
      effectiveDate: contract.effectiveDate ? dayjs(contract.effectiveDate) : undefined
    };
    
    form.setFieldsValue(contractWithDayjsDates);
    
    // 加载合同关联的联系人
    if (contract.id) {
      try {
        const contractContacts = await contractService.getContractContacts(contract.id);
        setSelectedContactIds(contractContacts.map((contact: any) => contact.id));
      } catch (error) {
        message.error('获取合同关联联系人失败');
        console.error('Error loading contract contacts:', error);
        setSelectedContactIds([]);
      }

      try {
        const contractOrders = await contractService.getContractOrders(contract.id);
        setSelectedOrderIds(contractOrders.map((order: any) => order.id));
      } catch (error) {
        message.error('获取合同关联订单失败');
        console.error('Error loading contract orders:', error);
        setSelectedOrderIds([]);
      }
    } else {
      setSelectedContactIds([]);
      setSelectedOrderIds([]);
    }
    
    setModalVisible(true);
  };

  const [viewingContacts, setViewingContacts] = useState<Contact[]>([]);
  const [viewingOrders, setViewingOrders] = useState<Order[]>([]);

  const handleView = async (contract: Contract) => {
    setViewingContract(contract);
    setViewingContacts([]);
    setViewingOrders([]);
    
    // 加载合同关联的联系人
    if (contract.id) {
      try {
        const contractContacts = await contractService.getContractContacts(contract.id);
        setViewingContacts(contractContacts);
      } catch (error) {
        console.error('Error loading contract contacts for view:', error);
      }
      
      // 加载合同关联的订单
      try {
        const contractOrders = await contractService.getContractOrders(contract.id);
        setViewingOrders(contractOrders);
      } catch (error) {
        console.error('Error loading contract orders for view:', error);
      }
    }
    
    setViewModalVisible(true);
  };

  const handleDelete = (id: number) => {
    Modal.confirm({
      title: '确认删除',
      content: '确定要删除这个合同吗？',
      onOk: async () => {
        try {
          await contractService.deleteContract(id);
          setContracts(contracts.filter(contract => contract.id !== id));
          message.success('合同删除成功');
        } catch (error) {
          message.error('删除合同失败');
          console.error('Error deleting contract:', error);
        }
      }
    });
  };

  const handleFinish = async (values: any) => {
    // 处理日期格式，确保是精确的日期（零时间）
    const formattedValues = {
      ...values,
      // 确保有name字段
      name: values.name || values.contractName,
      // 格式化日期
      signingDate: values.signingDate ? values.signingDate.format('YYYY-MM-DD') : undefined,
      effectiveDate: values.effectiveDate ? values.effectiveDate.format('YYYY-MM-DD') : undefined
    };
    try {
      if (editingContract) {
        // 编辑合同
        const data = await contractService.updateContract(editingContract.id, {
          ...formattedValues,
          customerId: customerId
        });
        
        setContracts(contracts.map(contract => 
          contract.id === editingContract.id ? data : contract
        ));
        message.success('合同更新成功');
        
        // 关联联系人
        if (editingContract.id) {
          await contractService.associateContactsWithContract(editingContract.id, selectedContactIds);
          // 关联订单
          await contractService.associateOrdersWithContract(editingContract.id, selectedOrderIds);
        }
      } else {
        // 创建合同
        if (!customerId) {
          throw new Error('缺少客户ID');
        }
        
        const data = await contractService.createContract({
          ...formattedValues,
          customerId: customerId
        });
        
        setContracts([data, ...contracts]);
        message.success('合同创建成功');
        
        // 关联联系人
        if (data.id) {
          await contractService.associateContactsWithContract(data.id, selectedContactIds);
          // 关联订单
          await contractService.associateOrdersWithContract(data.id, selectedOrderIds);
        }
      }
      
      // 重新加载合同数据以确保关联正确显示
      await loadContracts();
      setModalVisible(false);
    } catch (error) {
      message.error('操作失败');
      console.error('Error saving contract:', error);
    }
  };

  const getStatusTag = (status: string) => {
    switch (status) {
      case 'draft':
        return <Tag color="gold">草稿</Tag>;
      case 'pending':
        return <Tag color="orange">待签署</Tag>;
      case 'signed':
        return <Tag color="blue">已签署</Tag>;
      case 'active':
        return <Tag color="green">生效中</Tag>;
      case 'expired':
        return <Tag color="red">已过期</Tag>;
      case 'terminated':
        return <Tag color="gray">已终止</Tag>;
      default:
        return <Tag color="default">{status}</Tag>;
    }
  };

  const getApprovalStatusTag = (contract: Contract) => {
    if (!contract.approvalThirdNo) {
      return <Tag color="default">未发起</Tag>;
    }
    switch (contract.status) {
      case 'pending':
      case 'pending_approval':
      case '待审批':
        return <Tag color="orange">审批中</Tag>;
      case 'approved':
      case '已审批':
        return <Tag color="green">已通过</Tag>;
      case 'rejected':
      case '已拒绝':
        return <Tag color="red">已拒绝</Tag>;
      default:
        return <Tag color="blue">已发起</Tag>;
    }
  };

  const handleInitiateApproval = async (contract: Contract) => {
    if (approvalMode === 'js-sdk' && !isInWechatWorkEnv) {
      message.warning('请在企业微信中打开以使用审批功能');
      return;
    }

    if (approvalMode === 'js-sdk' && !sdkReady) {
      message.error('企微SDK未准备就绪');
      return;
    }

    try {
      if (approvalMode === 'native') {
        // 原生审批模式
        const response = await contractService.initiateNativeApproval(contract.id);
        message.success('审批发起成功');
        
        try {
          // 更新合同审批状态
          await contractService.updateContract(contract.id, {
            approvalThirdNo: response.third_no,
            approvalInitiatedAt: new Date().toISOString(),
            status: 'pending_approval'
          });
          
          // 刷新合同列表
          loadContracts();
        } catch (error) {
          console.error('更新合同审批状态失败:', error);
          message.error('审批发起成功，但更新合同状态失败');
          // 即使更新失败也刷新列表
          loadContracts();
        }
      } else {
        // JS-SDK模式
        await initiateContractApproval(
          contract.id,
          {
            contractNumber: contract.contractNumber,
            contractName: contract.contractName || contract.name || '',
            amount: contract.amount,
            currency: contract.currency,
            customerName: ''
          },
          async (success, result) => {
            if (success) {
              message.success('审批发起成功');
              
              try {
                // 更新合同审批状态
                const thirdNo = result;
                await contractService.updateContract(contract.id, {
                  approvalThirdNo: thirdNo,
                  approvalInitiatedAt: new Date().toISOString(),
                  status: 'pending_approval'
                });
                
                // 刷新合同列表
                loadContracts();
              } catch (error) {
                console.error('更新合同审批状态失败:', error);
                message.error('审批发起成功，但更新合同状态失败');
                // 即使更新失败也刷新列表
                loadContracts();
              }
            } else {
              message.error(result || '审批发起失败');
            }
          }
        );
      }
    } catch (error) {
      console.error('发起审批失败:', error);
      message.error('发起审批失败');
    }
  };

  const handleViewApproval = async (contract: Contract) => {
    if (approvalMode === 'js-sdk' && !isInWechatWorkEnv) {
      message.warning('请在企业微信中打开以使用审批功能');
      return;
    }

    if (approvalMode === 'js-sdk' && !sdkReady) {
      message.error('企微SDK未准备就绪');
      return;
    }

    try {
      if (approvalMode === 'native') {
        // 原生审批模式，跳转到企微审批详情
        window.open(`https://open.weixin.qq.com/connect/oauth2/authorize?appid=${process.env.REACT_APP_WECHAT_CORP_ID}&redirect_uri=${encodeURIComponent(window.location.origin + '/approval/view/' + contract.approvalThirdNo)}&response_type=code&scope=snsapi_base&state=STATE#wechat_redirect`);
      } else {
        // JS-SDK模式
        await viewContractApproval(contract.approvalThirdNo!);
      }
    } catch (error) {
      console.error('查看审批失败:', error);
      message.error('查看审批失败');
    }
  };

  const columns = [
    {
      title: '合同编号',
      dataIndex: 'contractNumber',
      key: 'contractNumber',
    },
    {
      title: '合同名称',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record: Contract) => {
      return record.contractName || '无名称';
      },
    },
    {
      title: '金额',
      dataIndex: 'amount',
      key: 'amount',
      render: (text: number, record: Contract) => `${record.currency} ${text?.toLocaleString()}`,
    },
    {
      title: '合同状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => getStatusTag(status),
    },
    {
      title: '审批状态',
      key: 'approvalStatus',
      render: (_: any, record: Contract) => getApprovalStatusTag(record),
    },
    {
      title: '关联商机',
      dataIndex: 'opportunityId',
      key: 'opportunityId',
      render: (opportunityId: any) => {
        // 确保类型一致进行比较
        const opportunity = opportunities.find(o => Number(o.id) === Number(opportunityId));
        return opportunity ? opportunity.opportunityName || '无名称' : '无';
      },
    },
    {
      title: '签约日期',
      dataIndex: 'signingDate',
      key: 'signingDate',
    },
    {
      title: '生效日期',
      dataIndex: 'effectiveDate',
      key: 'effectiveDate',
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Contract) => {
        const menu = (
          <Menu>
            <Menu.Item key="view" onClick={() => handleView(record)}>
              <Space>
                <EyeOutlined />
                <span>查看</span>
              </Space>
            </Menu.Item>
            <Menu.Item key="edit" onClick={() => handleEdit(record)}>
              <Space>
                <EditOutlined />
                <span>编辑</span>
              </Space>
            </Menu.Item>
            {showApprovalButton && !record.approvalThirdNo && (
              <Menu.Item key="initiateApproval" onClick={() => handleInitiateApproval(record)}>
                <Space>
                  <SafetyOutlined />
                  <span>发起审批</span>
                </Space>
              </Menu.Item>
            )}
            {showApprovalButton && record.approvalThirdNo && (
              <Menu.Item key="viewApproval" onClick={() => handleViewApproval(record)}>
                <Space>
                  <EyeOutlined />
                  <span>查看审批</span>
                </Space>
              </Menu.Item>
            )}
            <Menu.Divider />
            <Menu.Item key="delete" onClick={() => handleDelete(record.id)} danger>
              <Space>
                <DeleteOutlined />
                <span>删除</span>
              </Space>
            </Menu.Item>
          </Menu>
        );
        
        return (
          <Space size="small">
            {showApprovalButton && !record.approvalThirdNo && (
              <Tooltip title="发起审批">
                <Button
                  type="primary"
                  ghost
                  icon={<SafetyOutlined />}
                  size="small"
                  onClick={() => handleInitiateApproval(record)}
                />
              </Tooltip>
            )}
            {showApprovalButton && record.approvalThirdNo && (
              <Tooltip title="查看审批">
                <Button
                  icon={<EyeOutlined />}
                  size="small"
                  onClick={() => handleViewApproval(record)}
                />
              </Tooltip>
            )}
            <Dropdown overlay={menu} trigger={['click']}>
              <Button icon={<MoreOutlined />} size="small" />
            </Dropdown>
          </Space>
        );
      },
    },
  ];

  return (
    <div>
      <div style={{ marginBottom: 16, textAlign: 'right' }}>
        <Button 
          type="primary" 
          icon={<PlusOutlined />} 
          onClick={handleCreate}
        >
          新建合同
        </Button>
      </div>

      <Table
        columns={columns}
        dataSource={contracts}
        loading={loading}
        rowKey="id"
        pagination={{ pageSize: 10 }}
      />

      <Modal
        title={editingContract ? "编辑合同" : "新建合同"}
        visible={modalVisible}
        onCancel={() => setModalVisible(false)}
        onOk={() => form.submit()}
        width={600}
        destroyOnClose
        footer={[
          <Space key="actions">
            {editingContract && showApprovalButton && !editingContract.approvalThirdNo && (
              <Button
                key="initiateApproval"
                type="primary"
                ghost
                icon={<SafetyOutlined />}
                onClick={() => handleInitiateApproval(editingContract)}
              >
                发起审批
              </Button>
            )}
            {editingContract && showApprovalButton && editingContract.approvalThirdNo && (
              <Button
                key="viewApproval"
                icon={<EyeOutlined />}
                onClick={() => handleViewApproval(editingContract)}
              >
                查看审批
              </Button>
            )}
            <Button key="cancel" onClick={() => setModalVisible(false)}>
              取消
            </Button>
            <Button key="submit" type="primary" onClick={() => form.submit()}>
              {editingContract ? "保存" : "创建"}
            </Button>
          </Space>
        ]}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleFinish}
        >
          <Form.Item
            name="contractNumber"
            label="合同编号"
          >
            <Input placeholder="请输入合同编号（留空自动生成）" />
          </Form.Item>

          <Form.Item
            name="name"
            label="合同名称"
            rules={[{ required: true, message: '请输入合同名称' }]}
          >
            <Input placeholder="请输入合同名称" />
          </Form.Item>

          <Form.Item
            name="amount"
            label="合同金额"
            rules={[{ required: true, message: '请输入合同金额' }]}
          >
            <InputNumber
              style={{ width: '100%' }}
              formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={value => value!.replace(/,/g, '') as any}
              placeholder="请输入合同金额"
            />
          </Form.Item>

          <Form.Item
            name="currency"
            label="货币"
            rules={[{ required: true, message: '请选择货币类型' }]}
          >
            <Select placeholder="请选择货币类型">
              <Option value="CNY">人民币 (CNY)</Option>
              <Option value="USD">美元 (USD)</Option>
              <Option value="EUR">欧元 (EUR)</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="status"
            label="状态"
            rules={[{ required: true, message: '请选择合同状态' }]}
          >
            <Select placeholder="请选择合同状态">
              <Option value="draft">草稿</Option>
              <Option value="pending">待签署</Option>
              <Option value="signed">已签署</Option>
              <Option value="active">生效中</Option>
              <Option value="expired">已过期</Option>
              <Option value="terminated">已终止</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="signingDate"
            label="签约日期"
            rules={[{ required: true, message: '请选择签约日期' }]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            name="effectiveDate"
            label="生效日期"
            rules={[{ required: true, message: '请选择生效日期' }]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            name="opportunityId"
            label="关联商机"
            rules={[{ required: false, message: '请选择关联商机' }]}
          >
            <Select placeholder="请选择关联商机" loading={opportunitiesLoading}>
              {opportunities.map(opportunity => (
                <Option key={opportunity.id} value={opportunity.id}>
                  {opportunity.opportunityName}
                </Option>
              ))}
            </Select>
          </Form.Item>

          {canSeeOwner() && (
            <OwnerField name="assignedTo" label="负责人" required={true} />
          )}

          <Form.Item
            label="关联联系人"
            rules={[{ required: false, message: '请选择关联联系人' }]}
          >
            <Select
              mode="multiple"
              placeholder="请选择关联联系人"
              loading={contactsLoading}
              value={selectedContactIds}
              onChange={setSelectedContactIds}
              style={{ width: '100%' }}
            >
              {contacts.map(contact => (
                <Option key={contact.id} value={contact.id}>
                  {contact.name}
                </Option>
              ))}
            </Select>
          </Form.Item>
          
          <Form.Item
            label="关联订单"
            rules={[{ required: false, message: '请选择关联订单' }]}
          >
            <Select
              mode="multiple"
              placeholder="请选择关联订单"
              loading={ordersLoading}
              value={selectedOrderIds}
              onChange={setSelectedOrderIds}
              style={{ width: '100%' }}
            >
              {orders.map(order => (
                <Option key={order.id} value={order.id}>
                  {order.orderNumber} - {order.description || '无描述'}
                </Option>
              ))}
            </Select>
          </Form.Item>

          {/* 审批状态显示（仅编辑模式） */}
          {editingContract && (
            <>
              <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
                <Space direction="vertical" style={{ width: '100%' }}>
                  <div><strong>审批状态:</strong> {getApprovalStatusTag(editingContract)}</div>
                  {editingContract.approvalInitiatedAt && (
                    <div><strong>审批发起时间:</strong> {new Date(editingContract.approvalInitiatedAt).toLocaleString()}</div>
                  )}
                </Space>
              </div>
              {approvalMode === 'js-sdk' && !isInWechatWorkEnv && (
                  <div style={{ marginTop: 12, padding: '12px 16px', backgroundColor: '#fff7e6', border: '1px solid #ffd591', borderRadius: 4 }}>
                    <Text type="warning" style={{ fontSize: 13 }}>
                      💡 提示：JS-SDK模式下，发起审批和查看审批详情功能需要在企业微信客户端中打开使用
                    </Text>
                  </div>
                )}
            </>
          )}
        </Form>
      </Modal>

      {/* 查看合同详情模态框 */}
      <Modal
        title="合同详情"
        visible={viewModalVisible}
        onCancel={() => setViewModalVisible(false)}
        footer={[
          <Space key="actions">
            {viewingContract && showApprovalButton && !viewingContract.approvalThirdNo && (
              <Button
                key="initiateApproval"
                type="primary"
                icon={<SafetyOutlined />}
                onClick={() => handleInitiateApproval(viewingContract)}
                disabled={approvalMode === 'js-sdk' && !sdkReady}
              >
                发起审批
              </Button>
            )}
            {viewingContract && showApprovalButton && viewingContract.approvalThirdNo && (
              <Button
                key="viewApproval"
                icon={<EyeOutlined />}
                onClick={() => handleViewApproval(viewingContract)}
                disabled={approvalMode === 'js-sdk' && !sdkReady}
              >
                查看审批
              </Button>
            )}
            <Button key="close" onClick={() => setViewModalVisible(false)}>
              关闭
            </Button>
          </Space>
        ]}
        width={600}
      >
        {viewingContract && (
            <div>
              <Space direction="vertical" style={{ width: '100%' }}>
                <div><strong>合同编号:</strong> {viewingContract.contractNumber}</div>
                <div><strong>合同名称:</strong> {viewingContract.name || viewingContract.contractName || '无名称'}</div>
                <div><strong>金额:</strong> {viewingContract.currency} {viewingContract.amount?.toLocaleString()}</div>
                <div><strong>合同状态:</strong> {getStatusTag(viewingContract.status)}</div>
                <div><strong>审批状态:</strong> {getApprovalStatusTag(viewingContract)}</div>
                {viewingContract.approvalInitiatedAt && (
                  <div><strong>审批发起时间:</strong> {new Date(viewingContract.approvalInitiatedAt).toLocaleString()}</div>
                )}
                {canSeeOwner() && viewingContract.assignedTo && (
                  <div><strong>负责人:</strong> {getUserName(viewingContract.assignedTo)}</div>
                )}
                <div><strong>关联商机:</strong> {(() => {
                  const opportunity = opportunities.find(o => Number(o.id) === Number(viewingContract.opportunityId));
                  return opportunity ? opportunity.opportunityName || '无名称' : '无';
                })()}</div>
                <div><strong>关联联系人:</strong> {viewingContacts.length > 0 ? viewingContacts.map(c => c.name).join(', ') : '无'}</div>
                <div><strong>关联订单:</strong> {viewingOrders.length > 0 ? viewingOrders.map((order) => order.orderNumber || `订单${order.id}`).join(', ') : '无'}</div>
                <div><strong>签约日期:</strong> {viewingContract.signingDate || '无'}</div>
                <div><strong>生效日期:</strong> {viewingContract.effectiveDate || '无'}</div>
                {approvalMode === 'js-sdk' && !isInWechatWorkEnv && (
                  <div style={{ marginTop: 12, padding: '12px 16px', backgroundColor: '#fff7e6', border: '1px solid #ffd591', borderRadius: 4 }}>
                    <Text type="warning" style={{ fontSize: 13 }}>
                      💡 提示：JS-SDK模式下，发起审批和查看审批详情功能需要在企业微信客户端中打开使用
                    </Text>
                  </div>
                )}
              </Space>
            </div>
          )}
      </Modal>
    </div>
  );
};

export default ContractsPanel;

















// import React, { useState } from 'react';
// import {
//   Table,
//   Button,
//   Space,
//   Tag,
//   Modal,
//   Form,
//   Input,
//   Select,
//   InputNumber,
//   DatePicker,
//   message
// } from 'antd';
// import {
//   PlusOutlined,
//   EditOutlined,
//   DeleteOutlined,
//   FileTextOutlined
// } from '@ant-design/icons';
// import {Contract} from '@/types'

// const { Option } = Select;

// // interface Contract {
// //   id: number;
// //   contractNumber: string;
// //   name: string;
// //   amount: number;
// //   status: string;
// //   start_date: string;
// //   end_date: string;
// //   owner: string;
// //   created_at: string;
// // }

// const ContractsPanel: React.FC = () => {
//   const [contracts, setContracts] = useState<Contract[]>([
//     {
//       id: 1,
//       name: '年度服务合同',
//       contractNumber: 'C-2023-01',
//       amount: 300000,
//       status: 'active',
//       currency: 'CNY',
//       customerId: 1,
//       signingDate: '2023-01-01',
//       effectiveDate: '2023-12-31',
//       assignedTo: 1,
//       createdAt: '2022-12-15',
//       updatedAt: '2022-12-15',
//     },
//     {
//       id: 2,
//       name: '产品采购合同',
//       contractNumber: 'C-2023-02',
//       amount: 1500000,
//       status: 'signed',
//       currency: 'USD',
//       customerId: 2,
//       signingDate: '2023-06-01',
//       effectiveDate: '2023-08-31',
//       assignedTo: 2,
//       createdAt: '2023-05-20',
//       updatedAt: '2023-05-20',
//     }
//   ]);
  
//   const [loading] = useState(false);
//   const [modalVisible, setModalVisible] = useState(false);
//   const [editingContract, setEditingContract] = useState<Contract | null>(null);
//   const [form] = Form.useForm();

//   const handleCreate = () => {
//     setEditingContract(null);
//     form.resetFields();
//     setModalVisible(true);
//   };

//   const handleEdit = (contract: Contract) => {
//     setEditingContract(contract);
//     form.setFieldsValue(contract);
//     setModalVisible(true);
//   };

//   const handleDelete = (id: number) => {
//     setContracts(contracts.filter(contract => contract.id !== id));
//     message.success('合同删除成功');
//   };

//   const handleFinish = (values: any) => {
//     if (editingContract) {
//       // 编辑合同
//       setContracts(contracts.map(contract => 
//         contract.id === editingContract.id 
//           ? { ...values, id: editingContract.id } 
//           : contract
//       ));
//       message.success('合同更新成功');
//     } else {
//       // 创建合同
//       const newContract = {
//         ...values,
//         id: contracts.length > 0 ? Math.max(...contracts.map(c => c.id)) + 1 : 1,
//         created_at: new Date().toISOString().split('T')[0]
//       };
//       setContracts([newContract, ...contracts]);
//       message.success('合同创建成功');
//     }
//     setModalVisible(false);
//   };

//   const getStatusTag = (status: string) => {
//     switch (status) {
//       case 'draft':
//         return <Tag color="default">草稿</Tag>;
//       case 'pending':
//         return <Tag color="orange">待签署</Tag>;
//       case 'signed':
//         return <Tag color="blue">已签署</Tag>;
//       case 'active':
//         return <Tag color="green">生效中</Tag>;
//       case 'expired':
//         return <Tag color="red">已过期</Tag>;
//       case 'terminated':
//         return <Tag color="red">已终止</Tag>;
//       default:
//         return <Tag color="default">未知</Tag>;
//     }
//   };

//   const columns = [
//     {
//       title: '合同名称',
//       dataIndex: 'name',
//       key: 'name',
//     },
//     {
//       title: '合同金额',
//       dataIndex: 'amount',
//       key: 'amount',
//       render: (amount: number) => `¥${amount.toLocaleString()}`
//     },
//     {
//       title: '状态',
//       dataIndex: 'status',
//       key: 'status',
//       render: (status: string) => getStatusTag(status),
//     },
//     {
//       title: '开始日期',
//       dataIndex: 'start_date',
//       key: 'start_date',
//     },
//     {
//       title: '结束日期',
//       dataIndex: 'end_date',
//       key: 'end_date',
//     },
//     {
//       title: '负责人',
//       dataIndex: 'owner',
//       key: 'owner',
//     },
//     {
//       title: '创建时间',
//       dataIndex: 'created_at',
//       key: 'created_at',
//     },
//     {
//       title: '操作',
//       key: 'action',
//       render: (_: any, record: Contract) => (
//         <Space size="middle">
//           <Button 
//             type="primary" 
//             icon={<EditOutlined />} 
//             size="small"
//             onClick={() => handleEdit(record)}
//           >
//             编辑
//           </Button>
//           <Button 
//             icon={<FileTextOutlined />} 
//             size="small"
//           >
//             查看详情
//           </Button>
//           <Button 
//             icon={<DeleteOutlined />} 
//             size="small"
//             danger
//             onClick={() => handleDelete(record.id)}
//           >
//             删除
//           </Button>
//         </Space>
//       ),
//     },
//   ];

//   return (
//     <div>
//       <div style={{ marginBottom: 16, textAlign: 'right' }}>
//         <Button 
//           type="primary" 
//           icon={<PlusOutlined />}
//           onClick={handleCreate}
//         >
//           新建合同
//         </Button>
//       </div>
      
//       <Table
//         dataSource={contracts}
//         columns={columns}
//         loading={loading}
//         rowKey="id"
//         pagination={{
//           pageSize: 5,
//         }}
//       />

//       <Modal
//         title={editingContract ? "编辑合同" : "新建合同"}
//         visible={modalVisible}
//         onCancel={() => setModalVisible(false)}
//         footer={null}
//         width={600}
//       >
//         <Form
//           form={form}
//           layout="vertical"
//           onFinish={handleFinish}
//         >
//           <Form.Item
//             name="name"
//             label="合同名称"
//             rules={[{ required: true, message: '请输入合同名称' }]}
//           >
//             <Input placeholder="请输入合同名称" />
//           </Form.Item>

//           <Form.Item
//             name="amount"
//             label="合同金额"
//             rules={[{ required: true, message: '请输入合同金额' }]}
//           >
//             <InputNumber 
//               placeholder="请输入合同金额" 
//               style={{ width: '100%' }} 
//               formatter={value => `¥ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
//               parser={value => value ? parseFloat(value.replace(/¥\s?|(,*)/g, '')) : 0}
//               addonAfter="元"
//             />
//           </Form.Item>

//           <Form.Item
//             name="status"
//             label="状态"
//             rules={[{ required: true, message: '请选择状态' }]}
//           >
//             <Select placeholder="请选择状态">
//               <Option value="draft">草稿</Option>
//               <Option value="pending">待签署</Option>
//               <Option value="signed">已签署</Option>
//               <Option value="active">生效中</Option>
//               <Option value="expired">已过期</Option>
//               <Option value="terminated">已终止</Option>
//             </Select>
//           </Form.Item>

//           <Form.Item
//             name="start_date"
//             label="开始日期"
//             rules={[{ required: true, message: '请选择开始日期' }]}
//           >
//             <DatePicker style={{ width: '100%' }} placeholder="请选择开始日期" />
//           </Form.Item>

//           <Form.Item
//             name="end_date"
//             label="结束日期"
//             rules={[{ required: true, message: '请选择结束日期' }]}
//           >
//             <DatePicker style={{ width: '100%' }} placeholder="请选择结束日期" />
//           </Form.Item>

//           <Form.Item
//             name="owner"
//             label="负责人"
//             rules={[{ required: true, message: '请输入负责人' }]}
//           >
//             <Input placeholder="请输入负责人" />
//           </Form.Item>

//           <Form.Item>
//             <Space>
//               <Button type="primary" htmlType="submit">
//                 保存
//               </Button>
//               <Button onClick={() => setModalVisible(false)}>
//                 取消
//               </Button>
//             </Space>
//           </Form.Item>
//         </Form>
//       </Modal>
//     </div>
//   );
// };

// export default ContractsPanel;
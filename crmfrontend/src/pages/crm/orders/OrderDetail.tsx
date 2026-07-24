import React, { useState, useEffect } from 'react';
import { 
  Button, 
  Card, 
  Descriptions, 
  Tag, 
  Space,
  Spin,
  message,
  Form,
  Input,
  InputNumber,
  Select,
  DatePicker,
  Row,
  Col,
  Divider,
  List
} from 'antd';
import { 
  EditOutlined, 
  ArrowLeftOutlined,
  SaveOutlined,
  CloseOutlined,
  DeleteOutlined
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import dayjs from 'dayjs';
import { orderService, customerService, userService, contractService, invoiceService } from '@/services';
import { Order, OrderCreate, OrderUpdate, Customer, User, Contract, Invoice } from '@/types';
import { useAppSelector } from '@/hooks/redux';
import { useOwnerField } from '@/hooks/useOwnerField';
import OwnerField from '@/components/common/OwnerField';
import PageTransition from '@/components/common/PageTransition';



const { Option } = Select;

interface OrderDetailProps {
  orderId?: number;
  mode?: 'view' | 'edit' | 'create';
  onClose?: () => void;
  onSuccess?: () => void;
  onEdit?: () => void;
}

const OrderDetail: React.FC<OrderDetailProps> = ({ orderId, mode = 'view', onClose, onSuccess, onEdit }) => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [form] = Form.useForm();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]); // 修改类型为Contract[]
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [usersLoading, setUsersLoading] = useState(false);
  const [contractsLoading, setContractsLoading] = useState(false);
  const [invoicesLoading, setInvoicesLoading] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [orderInvoices, setOrderInvoices] = useState<Invoice[]>([]); // 订单关联的发票列表
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<number[]>([]); // 选中的发票ID
  const [orderInvoicesLoading, setOrderInvoicesLoading] = useState(false);

  // 获取当前用户信息
  // 仅保留用到的 currentUser，isAuthenticated 未使用故移除
  const { user: currentUser } = useAppSelector(state => state.auth);
  const { canSeeOwner } = useOwnerField();

  // 获取合同列表
  const fetchContracts = async () => {
    setContractsLoading(true);
    try {
      const data = await contractService.getContracts();
      setContracts(data);
    } catch (error) {
      console.error('获取合同列表失败:', error);
      message.error('获取合同列表失败: ' + (error as Error).message);
    } finally {
      setContractsLoading(false);
    }
  };

  // 获取发票列表
  const fetchInvoices = async (customerId?: number) => {
    setInvoicesLoading(true);
    try {
      let data;
      if (customerId) {
        data = await invoiceService.getInvoicesByCustomer(customerId);
      } else {
        data = await invoiceService.getInvoices();
      }
      setInvoices(data);
    } catch (error) {
      console.error('获取发票列表失败:', error);
      message.error('获取发票列表失败: ' + (error as Error).message);
    } finally {
      setInvoicesLoading(false);
    }
  };

  // 获取订单关联的发票
  const fetchOrderInvoices = async (orderIdParam: number) => {
    try {
      setOrderInvoicesLoading(true);
      const data = await orderService.getOrderInvoices(orderIdParam);
      setOrderInvoices(data);
    } catch (error) {
      console.error('获取订单关联发票失败:', error);
      message.error('获取订单关联发票失败: ' + (error as Error).message);
    } finally {
      setOrderInvoicesLoading(false);
    }
  };

  // 关联发票到订单
  const associateInvoicesToOrder = async () => {
    const effectiveId = orderId || (id ? parseInt(id) : 0);
    if (!effectiveId) {
      message.error('订单ID未定义');
      return;
    }

    if (!selectedInvoiceIds || selectedInvoiceIds.length === 0) {
      message.warning('请选择要关联的发票');
      return;
    }

    try {
      setOrderInvoicesLoading(true);
      await orderService.updateOrderInvoices(effectiveId, selectedInvoiceIds);
      message.success('发票关联成功');
      
      // 重新获取订单关联的发票
      await fetchOrderInvoices(effectiveId);
      // 清空选择
      setSelectedInvoiceIds([]);
    } catch (error) {
      message.error('发票关联失败: ' + (error as Error).message);
    } finally {
      setOrderInvoicesLoading(false);
    }
  };

  // 从订单移除发票
  const removeInvoiceFromOrder = async (invoiceId: number) => {
    const effectiveId = orderId || (id ? parseInt(id) : 0);
    if (!effectiveId) {
      message.error('订单ID未定义');
      return;
    }
    
    try {
      setOrderInvoicesLoading(true);
      await orderService.removeInvoiceFromOrder(effectiveId, [invoiceId]);
      message.success('发票移除成功');
      
      // 重新获取订单关联的发票
      await fetchOrderInvoices(effectiveId);
    } catch (error) {
      message.error('发票移除失败: ' + (error as Error).message);
    } finally {
      setOrderInvoicesLoading(false);
    }
  };

  // 获取客户列表
  const fetchCustomers = async () => {
    setCustomersLoading(true);
    try {
      const data = await customerService.getCustomers();
      setCustomers(data);
    } catch (error) {
      message.error('获取客户列表失败: ' + (error as Error).message);
    } finally {
      setCustomersLoading(false);
    }
  };

  // 获取用户列表
  const fetchUsers = async () => {
    setUsersLoading(true);
    try {
      const data = await userService.getUsers();
      setUsers(data);
    } catch (error) {
      message.error('获取用户列表失败: ' + (error as Error).message);
    } finally {
      setUsersLoading(false);
    }
  };

  // 获取订单详情
  const fetchOrderDetail = async () => {
    setLoading(true);
    try {
      const effectiveId = orderId || (id ? parseInt(id) : 0);
      if (effectiveId) {
        const data = await orderService.getOrder(effectiveId);
        setOrder(data);
        
        // 设置表单值
        if (mode !== 'create') {
          const formValues={
            ...data,
            orderDate: data.orderDate ? dayjs(data.orderDate) : null,
            expectedDeliveryDate: data.expectedDeliveryDate ? dayjs(data.expectedDeliveryDate) : null
          };


          
          form.setFieldsValue(formValues);
          
          // 更新选择的客户ID
          setSelectedCustomerId(data.customerId || null);
          // 获取客户的发票列表
          if (data.customerId) {
            fetchInvoices(data.customerId);
          }
          // 获取订单关联的发票
          await fetchOrderInvoices(effectiveId);
        }
      }
    } catch (error) {
      message.error('获取订单详情失败: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (mode === 'create') {
      setLoading(false);
      form.resetFields();
      fetchCustomers();
      fetchUsers();
      fetchContracts(); // 在创建模式下也获取合同列表
      fetchInvoices(); // 在创建模式下获取发票列表


    } else {
      fetchOrderDetail();
      // 在编辑模式下也获取客户和用户列表
      if (mode === 'edit') {
        fetchCustomers();
        fetchUsers();
        fetchContracts(); // 在编辑模式下获取合同列表
        fetchInvoices(); // 在编辑模式下获取发票列表
      }
    }
  }, [orderId, id, mode]);

  const handleEdit = () => {
    if (onEdit) {
      onEdit();
    } else {
      navigate(`/crm/orders/${orderId || id}/edit`);
    }
  };

  const handleBack = () => {
    if (onClose) {
      onClose();
    } else {
      navigate('/crm/orders');
    }
  };

  const handleSave = async () => {
  try {
    const values = await form.validateFields();
    
    // 处理日期格式
    const orderData: any = {
      ...values,
      orderDate: values.orderDate ? values.orderDate.format('YYYY-MM-DD') : undefined,
      expectedDeliveryDate: values.expectedDeliveryDate ? values.expectedDeliveryDate.format('YYYY-MM-DD') : undefined,
      // 确保contractId字段存在，即使是undefined
      contractId: values.contractId
    };
    
    // 处理合同ID字段映射
    // 总是添加contract_id字段，即使是null或undefined
    // 这样后端才能正确更新或清除合同关联
    // orderData.contract_id = orderData.contractId;
    // delete orderData.contractId; // 删除前端字段名，使用后端字段名
    


    let updatedOrder;
    if (mode === 'create') {
      // 创建订单
      updatedOrder = await orderService.createOrder(orderData as OrderCreate);
      message.success('订单创建成功');
    } else {
      // 更新订单
      const effectiveId = orderId || (id ? parseInt(id) : 0);
      if (effectiveId) {
        updatedOrder = await orderService.updateOrder(effectiveId, orderData as OrderUpdate);
        message.success('订单信息更新成功');
        // 更新本地order状态
        setOrder(updatedOrder);
      }
    }
    
    if (onSuccess) {
      onSuccess();
    }
    
    if (onClose) {
      onClose();
    } else {
      navigate('/crm/orders');
    }
  } catch (error) {
    message.error(mode === 'create' ? '订单创建失败' : '订单更新失败');
  }
};

  const handleDelete = async () => {
    try {
      const effectiveId = orderId || (id ? parseInt(id) : 0);
      if (effectiveId) {
        await orderService.deleteOrder(effectiveId);
        message.success('订单删除成功');
        if (onClose) {
          onClose();
        } else {
          navigate('/crm/orders');
        }
      }
    } catch (error) {
      message.error('订单删除失败');
    }
  };

  const getStatusTag = (status: string) => {
    switch (status) {
      case 'pending':
        return <Tag color="default">待确认</Tag>;
      case 'confirmed':
        return <Tag color="blue">已确认</Tag>;
      case 'processing':
        return <Tag color="orange">处理中</Tag>;
      case 'shipped':
        return <Tag color="purple">已发货</Tag>;
      case 'delivered':
        return <Tag color="green">已交付</Tag>;
      case 'cancelled':
        return <Tag color="red">已取消</Tag>;
      default:
        return <Tag>{status}</Tag>;
    }
  };

  if (loading && mode !== 'create') {
    return (
      <div style={{ textAlign: 'center', padding: '50px' }}>
        <Spin size="large" />
      </div>
    );
  }

  // 在表单模式部分，添加合同字段
  // 表单模式 (创建或编辑)
  if (mode === 'create' || mode === 'edit') {
    return (
      <PageTransition type="jelly">
        <Card 
          title={mode === 'create' ? "创建订单" : "编辑订单"}
          extra={
            <Space>
              <Button icon={<CloseOutlined />} onClick={handleBack}>
                取消
              </Button>
              <Button type="primary" icon={<SaveOutlined />} onClick={handleSave}>
                保存
              </Button>
            </Space>
          }
        >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSave}
        >
          <Divider orientation="left">基本信息</Divider>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="orderNumber"
                label="订单号"
              >
                <Input placeholder="请输入订单号（留空自动生成）" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="amount"
                label="订单金额"
                rules={[{ required: true, message: '请输入订单金额' }]}
              >
                <InputNumber 
                  style={{ width: '100%' }} 
                  formatter={value => `¥ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                  parser={value => value ? parseFloat(value.replace(/¥\s?|(,*)/g, '')) : 0}
                  addonAfter="元"
                />
              </Form.Item>
            </Col>
          </Row>
          
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="customerId"
                label="客户"
                rules={[{ required: true, message: '请选择客户' }]}
              >
                <Select 
                  showSearch 
                  placeholder="请选择客户" 
                  loading={customersLoading}
                  optionFilterProp="children"
                  filterOption={(input, option) => 
                    (option?.children as unknown as string).toLowerCase().includes(input.toLowerCase())
                  }
                  onChange={async (value) => {
                    setSelectedCustomerId(value);
                    if (value) {
                      // 获取客户的发票列表
                      fetchInvoices(value);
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
              {order?.customer && mode === 'edit' && (
                <div style={{ marginBottom: '24px', padding: '8px', backgroundColor: '#f5f5f5', borderRadius: '4px' }}>
                  当前客户: {order.customer.customerName}
                </div>
              )}
            </Col>
            <Col span={12}>
              <Form.Item
                name="contractId"
                label="合同"
              >
                <Select 
                  showSearch 
                  placeholder="请选择合同" 
                  loading={contractsLoading}
                  optionFilterProp="children"
                  filterOption={(input, option) => 
                    (option?.children as unknown as string).toLowerCase().includes(input.toLowerCase())
                  }
                >
                  {contracts.map(contract => (
                    <Option key={contract.id} value={contract.id}>
                      {contract.contractName}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
              {order?.contract && mode === 'edit' && (
                <div style={{ marginBottom: '24px', padding: '8px', backgroundColor: '#f5f5f5', borderRadius: '4px' }}>
                  当前合同: {order.contract.contractName}
                </div>
              )}
            </Col>
          </Row>
          
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="status"
                label="状态"
                rules={[{ required: true, message: '请选择状态' }]}
              >
                <Select placeholder="请选择状态">
                  <Option value="pending">待处理</Option>
                  <Option value="confirmed">已确认</Option>
                  <Option value="processing">处理中</Option>
                  <Option value="shipped">已发货</Option>
                  <Option value="delivered">已交付</Option>
                  <Option value="cancelled">已取消</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="orderDate"
                label="订单日期"
                rules={[{ required: true, message: '请选择订单日期' }]}
              >
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="expectedDeliveryDate"
                label="预计交付日期"
              >
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <OwnerField name="assignedTo" label="负责人" required={true} />
              {order?.assignedTo && mode === 'edit' && users.length > 0 && canSeeOwner() && (
                <div style={{ marginBottom: '24px', padding: '8px', backgroundColor: '#f5f5f5', borderRadius: '4px' }}>
                  当前负责人: {users.find(u => u.id === order.assignedTo)?.username || order.assignedTo}
                </div>
              )}
            </Col>
          </Row>
          
          <Form.Item
            name="description"
            label="备注"
          >
            <Input.TextArea rows={4} placeholder="请输入备注信息" />
          </Form.Item>
          
        </Form>
        
        {/* 编辑模式下的关联发票操作 */}
        {mode === 'edit' && (
          <>
            <Divider orientation="left">关联发票</Divider>
            <Card>
              <div style={{ marginBottom: 16 }}>
                <Select
                  mode="multiple"
                  placeholder="选择要关联的发票"
                  style={{ width: '70%' }}
                  loading={invoicesLoading}
                  disabled={!selectedCustomerId}
                  value={selectedInvoiceIds}
                  onChange={(value) => {
                    // 确保值是数字数组
                    const numberValues = value ? value.map(id => Number(id)) : [];
                    setSelectedInvoiceIds(numberValues);
                  }}
                  filterOption={(input, option) =>
                    option?.children ?
                    String(option.children).toLowerCase().includes(input.toLowerCase())
                    : false
                  }
                >
                  {invoices
                    .filter(invoice => !orderInvoices.some(oi => oi.id === invoice.id))
                    .map(invoice => (
                      <Select.Option key={invoice.id} value={invoice.id}>
                        {invoice.invoiceNumber} - ¥{invoice.amount.toLocaleString()}
                      </Select.Option>
                    ))
                  }
                </Select>
                <Button
                  type="primary"
                  style={{ marginLeft: 8 }}
                  loading={orderInvoicesLoading}
                  disabled={selectedInvoiceIds.length === 0}
                  onClick={associateInvoicesToOrder}
                >
                  关联发票
                </Button>
              </div>
              
              <List
                loading={orderInvoicesLoading}
                dataSource={orderInvoices}
                renderItem={(invoice) => (
                  <List.Item
                    actions={[
                      <Button 
                        type="link" 
                        danger
                        onClick={() => removeInvoiceFromOrder(invoice.id)}
                      >
                        移除
                      </Button>,
                    ]}
                  >
                    <List.Item.Meta
                      title={
                        <span>
                          {invoice.invoiceNumber}
                          <Tag color="green" style={{ marginLeft: 8 }}>¥{invoice.amount.toLocaleString()}</Tag>
                        </span>
                      }
                    />
                  </List.Item>
                )}
                locale={{ emptyText: '暂无关联发票' }}
              />
            </Card>
          </>
        )}
        
        {/* 创建模式下的关联发票操作 */}
        {mode === 'create' && (
          <>
            <Divider orientation="left">关联发票</Divider>
            <Card>
              <Form.Item
                name="invoiceIds"
                label="选择要关联的发票"
              >
                <Select 
                  mode="multiple" 
                  placeholder="请选择要关联的发票" 
                  loading={invoicesLoading}
                  disabled={!selectedCustomerId}
                  optionFilterProp="children"
                  filterOption={(input, option) => 
                    (option?.children as unknown as string).toLowerCase().includes(input.toLowerCase())
                  }
                >
                  {invoices.map(invoice => (
                    <Option key={invoice.id} value={invoice.id}>
                      {invoice.invoiceNumber} - ¥{invoice.amount.toLocaleString()}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Card>
          </>
        )}
      </Card>
      </PageTransition>
    );
  }

  // 查看模式
  if (!order) {
    return (
      <PageTransition type="jelly">
        <Card title="订单详情">
          <div style={{ textAlign: 'center', padding: '50px' }}>
            未找到订单信息
          </div>
          <div style={{ textAlign: 'right', padding: '20px' }}>
            <Space>
              <Button icon={<ArrowLeftOutlined />} onClick={handleBack}>
                返回
              </Button>
            </Space>
          </div>
        </Card>
      </PageTransition>
    );
  }

  return (
    <PageTransition type="jelly">
      <Card 
        title="订单详情"
        extra={
          <Space>
            <Button icon={<ArrowLeftOutlined />} onClick={handleBack}>
              返回
            </Button>
            <Button icon={<DeleteOutlined />} onClick={handleDelete} danger>
              删除
            </Button>
            <Button type="primary" icon={<EditOutlined />} onClick={handleEdit}>
              编辑
            </Button>
          </Space>
        }
      >
        <Descriptions bordered column={1}>
          <Descriptions.Item label="订单号">{order.orderNumber}</Descriptions.Item>
          <Descriptions.Item label="客户">{order.customerName || order.customer?.customerName || '未指定'}</Descriptions.Item>
          <Descriptions.Item label="合同">{order.contractName || order.contract?.contractName || '未指定'}</Descriptions.Item>
          <Descriptions.Item label="金额">¥{order.amount.toLocaleString()}</Descriptions.Item>
          <Descriptions.Item label="状态">{getStatusTag(order.status)}</Descriptions.Item>
          <Descriptions.Item label="创建时间">{new Date(order.createdAt).toLocaleString()}</Descriptions.Item>
          <Descriptions.Item label="订单日期">{order.orderDate}</Descriptions.Item>
          <Descriptions.Item label="预计交付日期">{order.expectedDeliveryDate || '无'}</Descriptions.Item>
          {canSeeOwner() && (
            <Descriptions.Item label="负责人">{order.ownerUsername || order.assignedTo || '未分配'}</Descriptions.Item>
          )}
          <Descriptions.Item label="备注">{order.description || '无'}</Descriptions.Item>
          <Descriptions.Item label="关联发票">
            {orderInvoices.map(inv => (
              <Tag key={inv.id} style={{ margin: 2 }}>{inv.invoiceNumber}</Tag>
            ))}
            {orderInvoices.length === 0 && '无'}
          </Descriptions.Item>
        </Descriptions>
      </Card>
    </PageTransition>
  );
};

export default OrderDetail;





// import React, { useState, useEffect } from 'react';
// import { 
//   Button, 
//   Card, 
//   Descriptions, 
//   Tag, 
//   Space,
//   Spin,
//   message,
//   Form,
//   Input,
//   InputNumber,
//   Select,
//   DatePicker,
//   Row,
//   Col,
//   Divider
// } from 'antd';
// import { 
//   EditOutlined, 
//   ArrowLeftOutlined,
//   SaveOutlined,
//   CloseOutlined,
//   DeleteOutlined
// } from '@ant-design/icons';
// import { useNavigate, useParams } from 'react-router-dom';
// import dayjs from 'dayjs';
// import { orderService, customerService, userService, contractService } from '@/services';
// import { Order, OrderCreate, OrderUpdate, Customer, User, Contract } from '@/types';
// import { useAppSelector } from '@/hooks/redux';



// const { Option } = Select;

// interface OrderDetailProps {
//   orderId?: number;
//   mode?: 'view' | 'edit' | 'create';
//   onClose?: () => void;
//   onSuccess?: () => void;
// }

// const OrderDetail: React.FC<OrderDetailProps> = ({ orderId, mode = 'view', onClose, onSuccess }) => {
//   const navigate = useNavigate();
//   const { id } = useParams<{ id: string }>();
//   const [order, setOrder] = useState<Order | null>(null);
//   const [loading, setLoading] = useState(true);
//   const [form] = Form.useForm();
//   const [customers, setCustomers] = useState<Customer[]>([]);
//   const [users, setUsers] = useState<User[]>([]);
//   const [contracts, setContracts] = useState<Contract[]>([]); // 修改类型为Contract[]
//   const [customersLoading, setCustomersLoading] = useState(false);
//   const [usersLoading, setUsersLoading] = useState(false);
//   const [contractsLoading, setContractsLoading] = useState(false);

//   // 获取当前用户信息
//   const { user: currentUser, isAuthenticated } = useAppSelector(state => state.auth);
//   const isAdmin = currentUser?.userType === 'admin' || currentUser?.is_admin === true;

//   // 获取合同列表
//   const fetchContracts = async () => {
//     setContractsLoading(true);
//     try {
//       const data = await contractService.getContracts();
//       setContracts(data);
//     } catch (error) {
//       console.error('获取合同列表失败:', error);
//       message.error('获取合同列表失败: ' + (error as Error).message);
//     } finally {
//       setContractsLoading(false);
//     }
//   };

//   // 获取客户列表
//   const fetchCustomers = async () => {
//     setCustomersLoading(true);
//     try {
//       const data = await customerService.getCustomers();
//       setCustomers(data);
//     } catch (error) {
//       message.error('获取客户列表失败: ' + (error as Error).message);
//     } finally {
//       setCustomersLoading(false);
//     }
//   };

//   // 获取用户列表- 非管理员只能看到自己
//   const fetchUsers = async () => {
//     setUsersLoading(true);
//     try {
//       if (isAdmin) {
//         const data = await userService.getUsers();
//         setUsers(data);
//       } else {
//         // 非管理员用户只能看到自己的信息
//         setUsers([currentUser!]);
//         // 在创建或编辑时，默认设置当前用户为负责人
//         if (mode === 'create' || (mode === 'edit' && !order?.assignedTo)) {
//           form.setFieldsValue({ assignedTo: currentUser?.id });
//         }
//       }
//     } catch (error) {
//       message.error('获取用户列表失败: ' + (error as Error).message);
//     } finally {
//       setUsersLoading(false);
//     }
//   };

//   // 获取订单详情
//   const fetchOrderDetail = async () => {
//     setLoading(true);
//     try {
//       const effectiveId = orderId || (id ? parseInt(id) : 0);
//       if (effectiveId) {
//         const data = await orderService.getOrder(effectiveId);
//         setOrder(data);
        
//         // 设置表单值
//         if (mode !== 'create') {
//           const formValues={
//             ...data,
//             orderDate: data.orderDate ? dayjs(data.orderDate) : null,
//             expectedDeliveryDate: data.expectedDeliveryDate ? dayjs(data.expectedDeliveryDate) : null
//           };

//           // 如果是非管理员且没有负责人，设置为当前用户
//           if (!isAdmin && !formValues.assignedTo) {
//             formValues.assignedTo = currentUser?.id;
//           }
          
//           form.setFieldsValue(formValues);
        
//         }
//       }
//     } catch (error) {
//       message.error('获取订单详情失败: ' + (error as Error).message);
//     } finally {
//       setLoading(false);
//     }
//   };

//   useEffect(() => {
//     if (mode === 'create') {
//       setLoading(false);
//       form.resetFields();
//       fetchCustomers();
//       fetchUsers();
//       fetchContracts(); // 在创建模式下也获取合同列表

//       // 如果是非管理员，在创建时默认设置当前用户为负责人
//       if (!isAdmin && currentUser?.id) {
//         form.setFieldsValue({ assignedTo: currentUser.id });
//       }
//     } else {
//       fetchOrderDetail();
//       // 在编辑模式下也获取客户和用户列表
//       if (mode === 'edit') {
//         fetchCustomers();
//         fetchUsers();
//         fetchContracts(); // 在编辑模式下获取合同列表
        
//       }
//     }
//   }, [orderId, id, mode]);

//   const handleEdit = () => {
//     navigate(`/crm/orders/${orderId || id}/edit`);
//   };

//   const handleBack = () => {
//     if (onClose) {
//       onClose();
//     } else {
//       navigate('/crm/orders');
//     }
//   };

//   const handleSave = async () => {
//   try {
//     const values = await form.validateFields();
    
//     // 处理日期格式
//     const orderData: any = {
//       ...values,
//       orderDate: values.orderDate ? values.orderDate.format('YYYY-MM-DD') : undefined,
//       expectedDeliveryDate: values.expectedDeliveryDate ? values.expectedDeliveryDate.format('YYYY-MM-DD') : undefined,
//       // 确保contractId字段存在，即使是undefined
//       contractId: values.contractId
//     };
    
//     // 保留contractId字段，API拦截器会自动处理字段映射
//     // 这样可以确保类型转换时不会丢失字段
    
//     // 如果是非管理员，强制设置负责人字段为当前用户
//     if (!isAdmin && currentUser?.id) {
//       orderData.assignedTo = currentUser.id;
//     }

//     let updatedOrder;
//     if (mode === 'create') {
//       // 创建订单
//       updatedOrder = await orderService.createOrder(orderData as OrderCreate);
//       message.success('订单创建成功');
//     } else {
//       // 更新订单
//       const effectiveId = orderId || (id ? parseInt(id) : 0);
//       if (effectiveId) {
//         updatedOrder = await orderService.updateOrder(effectiveId, orderData as OrderUpdate);
//         message.success('订单信息更新成功');
//         // 更新本地order状态
//         setOrder(updatedOrder);
//       }
//     }
    
//     if (onSuccess) {
//       onSuccess();
//     }
    
//     if (onClose) {
//       onClose();
//     } else {
//       navigate('/crm/orders');
//     }
//   } catch (error) {
//     message.error(mode === 'create' ? '订单创建失败' : '订单更新失败');
//   }
// };

//   const handleDelete = async () => {
//     try {
//       const effectiveId = orderId || (id ? parseInt(id) : 0);
//       if (effectiveId) {
//         await orderService.deleteOrder(effectiveId);
//         message.success('订单删除成功');
//         if (onClose) {
//           onClose();
//         } else {
//           navigate('/crm/orders');
//         }
//       }
//     } catch (error) {
//       message.error('订单删除失败');
//     }
//   };

//   const getStatusTag = (status: string) => {
//     switch (status) {
//       case 'pending':
//         return <Tag color="default">待确认</Tag>;
//       case 'confirmed':
//         return <Tag color="blue">已确认</Tag>;
//       case 'processing':
//         return <Tag color="orange">处理中</Tag>;
//       case 'shipped':
//         return <Tag color="purple">已发货</Tag>;
//       case 'delivered':
//         return <Tag color="green">已交付</Tag>;
//       case 'cancelled':
//         return <Tag color="red">已取消</Tag>;
//       default:
//         return <Tag>{status}</Tag>;
//     }
//   };

//   if (loading && mode !== 'create') {
//     return (
//       <div style={{ textAlign: 'center', padding: '50px' }}>
//         <Spin size="large" />
//       </div>
//     );
//   }

//   // 在表单模式部分，添加合同字段
//   // 表单模式 (创建或编辑)
//   if (mode === 'create' || mode === 'edit') {
//     return (
//       <Card 
//         title={mode === 'create' ? "创建订单" : "编辑订单"}
//         extra={
//           <Space>
//             <Button icon={<CloseOutlined />} onClick={handleBack}>
//               取消
//             </Button>
//             <Button type="primary" icon={<SaveOutlined />} onClick={handleSave}>
//               保存
//             </Button>
//           </Space>
//         }
//       >
//         <Form
//           form={form}
//           layout="vertical"
//           onFinish={handleSave}
//         >
//           <Divider orientation="left">基本信息</Divider>
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="orderNumber"
//                 label="订单号"
//                 rules={[{ required: true, message: '请输入订单号' }]}
//               >
//                 <Input placeholder="请输入订单号" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="amount"
//                 label="订单金额"
//                 rules={[{ required: true, message: '请输入订单金额' }]}
//               >
//                 <InputNumber 
//                   style={{ width: '100%' }} 
//                   formatter={value => `¥ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
//                   parser={value => value ? parseFloat(value.replace(/¥\s?|(,*)/g, '')) : 0}
//                   addonAfter="元"
//                 />
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="customerId"
//                 label="客户"
//                 rules={[{ required: true, message: '请选择客户' }]}
//               >
//                 <Select 
//                   showSearch 
//                   placeholder="请选择客户" 
//                   loading={customersLoading}
//                   optionFilterProp="children"
//                   filterOption={(input, option) => 
//                     (option?.children as unknown as string).toLowerCase().includes(input.toLowerCase())
//                   }
//                 >
//                   {customers.map(customer => (
//                     <Option key={customer.id} value={customer.id}>
//                       {customer.customerName}
//                     </Option>
//                   ))}
//                 </Select>
//               </Form.Item>
//               {order?.customer && mode === 'edit' && (
//                 <div style={{ marginBottom: '24px', padding: '8px', backgroundColor: '#f5f5f5', borderRadius: '4px' }}>
//                   当前客户: {order.customer.customerName}
//                 </div>
//               )}
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="contractId"
//                 label="合同"
//               >
//                 <Select 
//                   showSearch 
//                   placeholder="请选择合同" 
//                   loading={contractsLoading}
//                   optionFilterProp="children"
//                   filterOption={(input, option) => 
//                     (option?.children as unknown as string).toLowerCase().includes(input.toLowerCase())
//                   }
//                 >
//                   {contracts.map(contract => (
//                     <Option key={contract.id} value={contract.id}>
//                       {contract.contractName}
//                     </Option>
//                   ))}
//                 </Select>
//               </Form.Item>
//               {order?.contract && mode === 'edit' && (
//                 <div style={{ marginBottom: '24px', padding: '8px', backgroundColor: '#f5f5f5', borderRadius: '4px' }}>
//                   当前合同: {order.contract.contractName}
//                 </div>
//               )}
//             </Col>
//           </Row>
          
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="status"
//                 label="状态"
//                 rules={[{ required: true, message: '请选择状态' }]}
//               >
//                 <Select placeholder="请选择状态">
//                   <Option value="pending">待处理</Option>
//                   <Option value="confirmed">已确认</Option>
//                   <Option value="processing">处理中</Option>
//                   <Option value="shipped">已发货</Option>
//                   <Option value="delivered">已交付</Option>
//                   <Option value="cancelled">已取消</Option>
//                 </Select>
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="orderDate"
//                 label="订单日期"
//                 rules={[{ required: true, message: '请选择订单日期' }]}
//               >
//                 <DatePicker style={{ width: '100%' }} />
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="expectedDeliveryDate"
//                 label="预计交付日期"
//               >
//                 <DatePicker style={{ width: '100%' }} />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="assignedTo"
//                 label="负责人"
//               >
//                 <Select 
//                   showSearch 
//                   placeholder="请选择负责人" 
//                   loading={usersLoading}
//                   optionFilterProp="children"
//                   filterOption={(input, option) => 
//                     (option?.children as unknown as string).toLowerCase().includes(input.toLowerCase())
//                   }
//                 >
//                   {users.map(user => (
//                     <Option key={user.id} value={user.id}>
//                       {user.username}
//                     </Option>
//                   ))}
//                 </Select>
//               </Form.Item>
//               {order?.assignedTo && mode === 'edit' && users.length > 0 && (
//                 <div style={{ marginBottom: '24px', padding: '8px', backgroundColor: '#f5f5f5', borderRadius: '4px' }}>
//                   当前负责人: {users.find(u => u.id === order.assignedTo)?.username || order.assignedTo}
//                 </div>
//               )}
//             </Col>
//           </Row>
          
//           <Form.Item
//             name="description"
//             label="备注"
//           >
//             <Input.TextArea rows={4} placeholder="请输入备注信息" />
//           </Form.Item>
//         </Form>
//       </Card>
//     );
//   }

//   // 查看模式
//   if (!order) {
//     return (
//       <Card title="订单详情">
//         <div style={{ textAlign: 'center', padding: '50px' }}>
//           未找到订单信息
//         </div>
//         <div style={{ textAlign: 'right', padding: '20px' }}>
//           <Space>
//             <Button icon={<ArrowLeftOutlined />} onClick={handleBack}>
//               返回
//             </Button>
//           </Space>
//         </div>
//       </Card>
//     );
//   }

//   return (
//   <Card 
//     title="订单详情"
//     extra={
//       <Space>
//         <Button icon={<ArrowLeftOutlined />} onClick={handleBack}>
//           返回
//         </Button>
//         <Button icon={<DeleteOutlined />} onClick={handleDelete} danger>
//           删除
//         </Button>
//         <Button type="primary" icon={<EditOutlined />} onClick={handleEdit}>
//           编辑
//         </Button>
//       </Space>
//     }
//   >
//     <Descriptions bordered column={1}>
//       <Descriptions.Item label="订单号">{order.orderNumber}</Descriptions.Item>
//       <Descriptions.Item label="客户">{order.customerName || order.customer?.customerName || '未指定'}</Descriptions.Item>
//       <Descriptions.Item label="合同">{order.contractName || order.contract?.contractName || '未指定'}</Descriptions.Item>
//       <Descriptions.Item label="金额">¥{order.amount.toLocaleString()}</Descriptions.Item>
//       <Descriptions.Item label="状态">{getStatusTag(order.status)}</Descriptions.Item>
//       <Descriptions.Item label="创建时间">{new Date(order.createdAt).toLocaleString()}</Descriptions.Item>
//       <Descriptions.Item label="订单日期">{order.orderDate}</Descriptions.Item>
//       <Descriptions.Item label="预计交付日期">{order.expectedDeliveryDate || '无'}</Descriptions.Item>
//       <Descriptions.Item label="负责人">{order.ownerUsername || order.assignedTo || '未分配'}</Descriptions.Item>
//       <Descriptions.Item label="备注">{order.description || '无'}</Descriptions.Item>
//     </Descriptions>
//   </Card>
// );
// };

// export default OrderDetail;















// import React, { useState, useEffect } from 'react';
// import { 
//   Button, 
//   Card, 
//   Descriptions, 
//   Tag, 
//   Space,
//   Spin,
//   message,
//   Form,
//   Input,
//   InputNumber,
//   Select,
//   DatePicker,
//   Row,
//   Col,
//   Divider
// } from 'antd';
// import { 
//   EditOutlined, 
//   ArrowLeftOutlined,
//   SaveOutlined,
//   CloseOutlined,
//   DeleteOutlined
// } from '@ant-design/icons';
// import { useNavigate, useParams } from 'react-router-dom';
// import dayjs from 'dayjs';

// const { Option } = Select;

// interface OrderDetailProps {
//   orderId?: number;
//   mode?: 'view' | 'edit' | 'create';
//   onClose?: () => void;
// }

// interface Order {
//   id: number;
//   order_number: string;
//   customer_id: number;
//   customer_name: string;
//   amount: number;
//   status: 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
//   created_at: string;
//   expected_delivery: string;
//   owner: string;
//   description?: string;
// }

// const OrderDetail: React.FC<OrderDetailProps> = ({ orderId, mode = 'view', onClose }) => {
//   const navigate = useNavigate();
//   const { id } = useParams<{ id: string }>();
//   const [order, setOrder] = useState<Order | null>(null);
//   const [loading, setLoading] = useState(true);
//   const [form] = Form.useForm();

//   // 模拟获取订单详情
//   const fetchOrderDetail = async () => {
//     setLoading(true);
//     try {
//       // 这里应该调用实际的API获取订单详情
//       const effectiveId = orderId || (id ? parseInt(id) : 1);
//       const mockOrder: Order = {
//         id: effectiveId,
//         order_number: 'ORD-2023001',
//         customer_id: 1,
//         customer_name: 'ABC公司',
//         amount: 50000,
//         status: 'confirmed',
//         created_at: '2023-06-15',
//         expected_delivery: '2023-06-30',
//         owner: '张三',
//         description: '重要客户订单，请优先处理'
//       };
//       setOrder(mockOrder);
      
//       // 设置表单值
//       if (mode !== 'create') {
//         form.setFieldsValue({
//           ...mockOrder,
//           expected_delivery: mockOrder.expected_delivery ? dayjs(mockOrder.expected_delivery) : null
//         });
//       }
//     } catch (error) {
//       message.error('获取订单详情失败');
//     } finally {
//       setLoading(false);
//     }
//   };

//   useEffect(() => {
//     if (mode === 'create') {
//       setLoading(false);
//       form.resetFields();
//     } else {
//       fetchOrderDetail();
//     }
//   }, [orderId, id, mode]);

//   const handleEdit = () => {
//     navigate(`/crm/orders/${orderId || id}/edit`);
//   };

//   const handleBack = () => {
//     if (onClose) {
//       onClose();
//     } else {
//       navigate('/crm/orders');
//     }
//   };

//   const handleSave = async () => {
//     try {
//       const values = await form.validateFields();
//       // 模拟保存操作
//       message.success(mode === 'create' ? '订单创建成功' : '订单信息更新成功');
//       if (mode === 'create') {
//         // 创建成功后跳转到列表页
//         if (onClose) {
//           onClose();
//         } else {
//           navigate('/crm/orders');
//         }
//       } else {
//         // 编辑完成后刷新详情
//         if (mode === 'edit' && onClose) {
//           onClose();
//         } else {
//           // 重新加载数据以反映更改
//           fetchOrderDetail();
//         }
//       }
//     } catch (error) {
//       message.error('请检查表单字段');
//     }
//   };

//   const handleDelete = () => {
//     // 模拟删除操作
//     message.success('订单删除成功');
//     if (onClose) {
//       onClose();
//     } else {
//       navigate('/crm/orders');
//     }
//   };

//   const getStatusTag = (status: string) => {
//     switch (status) {
//       case 'pending':
//         return <Tag color="default">待确认</Tag>;
//       case 'confirmed':
//         return <Tag color="blue">已确认</Tag>;
//       case 'processing':
//         return <Tag color="orange">处理中</Tag>;
//       case 'shipped':
//         return <Tag color="purple">已发货</Tag>;
//       case 'delivered':
//         return <Tag color="green">已交付</Tag>;
//       case 'cancelled':
//         return <Tag color="red">已取消</Tag>;
//       default:
//         return <Tag>{status}</Tag>;
//     }
//   };

//   if (loading && mode !== 'create') {
//     return (
//       <div style={{ textAlign: 'center', padding: '50px' }}>
//         <Spin size="large" />
//       </div>
//     );
//   }

//   // 表单模式 (创建或编辑)
//   if (mode === 'create' || mode === 'edit') {
//     return (
//       <Card 
//         title={mode === 'create' ? "创建订单" : "编辑订单"}
//         extra={
//           <Space>
//             <Button icon={<CloseOutlined />} onClick={handleBack}>
//               取消
//             </Button>
//             <Button type="primary" icon={<SaveOutlined />} onClick={handleSave}>
//               保存
//             </Button>
//           </Space>
//         }
//       >
//         <Form
//           form={form}
//           layout="vertical"
//           onFinish={handleSave}
//         >
//           <Divider orientation="left">基本信息</Divider>
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="customer_name"
//                 label="客户"
//                 rules={[{ required: true, message: '请选择客户' }]}
//               >
//                 <Select 
//                   showSearch 
//                   placeholder="请选择客户"
//                   optionFilterProp="children"
//                 >
//                   <Option value="ABC公司">ABC公司</Option>
//                   <Option value="XYZ公司">XYZ公司</Option>
//                   <Option value="DEF公司">DEF公司</Option>
//                 </Select>
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="amount"
//                 label="订单金额"
//                 rules={[{ required: true, message: '请输入订单金额' }]}
//               >
//                 <InputNumber 
//                   style={{ width: '100%' }} 
//                   formatter={value => `¥ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
//                   parser={value => value ? parseFloat(value.replace(/¥\s?|(,*)/g, '')) : 0}
//                   addonAfter="元"
//                 />
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="status"
//                 label="状态"
//                 rules={[{ required: true, message: '请选择状态' }]}
//               >
//                 <Select placeholder="请选择状态">
//                   <Option value="pending">待确认</Option>
//                   <Option value="confirmed">已确认</Option>
//                   <Option value="processing">处理中</Option>
//                   <Option value="shipped">已发货</Option>
//                   <Option value="delivered">已交付</Option>
//                   <Option value="cancelled">已取消</Option>
//                 </Select>
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="expected_delivery"
//                 label="预计交付日期"
//               >
//                 <DatePicker style={{ width: '100%' }} />
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Form.Item
//             name="owner"
//             label="负责人"
//           >
//             <Input placeholder="请输入负责人" />
//           </Form.Item>
          
//           <Form.Item
//             name="description"
//             label="备注"
//           >
//             <Input.TextArea rows={4} placeholder="请输入备注信息" />
//           </Form.Item>
//         </Form>
//       </Card>
//     );
//   }

//   // 查看模式
//   if (!order) {
//     return (
//       <Card title="订单详情">
//         <div style={{ textAlign: 'center', padding: '50px' }}>
//           未找到订单信息
//         </div>
//         <div style={{ textAlign: 'right', padding: '20px' }}>
//           <Space>
//             <Button icon={<ArrowLeftOutlined />} onClick={handleBack}>
//               返回
//             </Button>
//           </Space>
//         </div>
//       </Card>
//     );
//   }

//   return (
//     <Card 
//       title="订单详情"
//       extra={
//         <Space>
//           <Button icon={<ArrowLeftOutlined />} onClick={handleBack}>
//             返回
//           </Button>
//           <Button icon={<DeleteOutlined />} onClick={handleDelete} danger>
//             删除
//           </Button>
//           <Button type="primary" icon={<EditOutlined />} onClick={handleEdit}>
//             编辑
//           </Button>
//         </Space>
//       }
//     >
//       <Descriptions bordered column={1}>
//         <Descriptions.Item label="订单号">{order.order_number}</Descriptions.Item>
//         <Descriptions.Item label="客户">{order.customer_name}</Descriptions.Item>
//         <Descriptions.Item label="金额">¥{order.amount.toLocaleString()}</Descriptions.Item>
//         <Descriptions.Item label="状态">{getStatusTag(order.status)}</Descriptions.Item>
//         <Descriptions.Item label="创建时间">{order.created_at}</Descriptions.Item>
//         <Descriptions.Item label="预计交付日期">{order.expected_delivery}</Descriptions.Item>
//         <Descriptions.Item label="负责人">{order.owner}</Descriptions.Item>
//         <Descriptions.Item label="备注">{order.description || '无'}</Descriptions.Item>
//       </Descriptions>
//     </Card>
//   );
// };

// export default OrderDetail;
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
  Menu
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  MoreOutlined,
  EyeOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { Order, Contract, Invoice } from '@/types';
import { orderService, contractService, invoiceService, userService } from '@/services';
import { useOwnerField } from '@/hooks/useOwnerField';
import OwnerField from '@/components/common/OwnerField';

const { Option } = Select;

interface OrdersPanelProps {
  customerId?: number;
}

const OrdersPanel: React.FC<OrdersPanelProps> = ({ customerId }) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [viewingOrder, setViewingOrder] = useState<Order | null>(null);
  const [form] = Form.useForm();
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [contractsLoading, setContractsLoading] = useState(false);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [invoicesLoading, setInvoicesLoading] = useState(false);
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<number[]>([]);
  const [viewModalVisible, setViewModalVisible] = useState(false);
  const [users, setUsers] = useState<any[]>([]);
  const [viewingInvoices, setViewingInvoices] = useState<Invoice[]>([]);
  const { canSeeOwner } = useOwnerField();

  const getUserName = (userId: number | string) => {
    const user = users.find(u => Number(u.id) === Number(userId));
    return user ? (user.username || user.fullName || `用户${userId}`) : userId;
  };

  useEffect(() => {
    if (customerId) {
      const initData = async () => {
        await loadUsers();
        await loadContracts();
        await loadInvoices();
        await loadOrders();
      };
      initData();
    }
  }, [customerId]);

  const loadUsers = async () => {
    try {
      const data = await userService.getUsers();
      setUsers(data);
    } catch (error) {
      message.error('加载用户数据失败');
      console.error('Error loading users:', error);
    }
  };

  const loadInvoices = async () => {
    if (!customerId) return;
    
    setInvoicesLoading(true);
    try {
      const data = await invoiceService.getInvoicesByCustomer(customerId);
      setInvoices(data);
    } catch (error) {
      message.error('加载发票数据失败');
      console.error('Error loading invoices:', error);
      setInvoices([]);
    } finally {
      setInvoicesLoading(false);
    }
  };

  const loadContracts = async () => {
    if (!customerId) return;
    
    setContractsLoading(true);
    try {
      const data = await contractService.getContracts();
      const customerContracts = data.filter(c => c.customerId === customerId);
      setContracts(customerContracts);
    } catch (error) {
      message.error('加载合同数据失败');
      console.error('Error loading contracts:', error);
    } finally {
      setContractsLoading(false);
    }
  };

  const loadOrders = async () => {
    if (!customerId) return;
    
    setLoading(true);
    try {
      // 获取所有订单，然后过滤出当前客户的订单
      const data = await orderService.getOrders();
      const customerOrders = data.filter(o => o.customerId === customerId);
      setOrders(customerOrders);
    } catch (error) {
      message.error('加载订单数据失败');
      console.error('Error loading orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingOrder(null);
    form.resetFields();
    setSelectedInvoiceIds([]);
    setModalVisible(true);
  };

  const handleEdit = async (order: Order) => {
    setEditingOrder(order);
    
    // 处理日期字段，确保它们是 dayjs 对象
    const orderWithDayjsDates = {
      ...order,
      // 确保日期字段是 dayjs 对象
      orderDate: order.orderDate ? dayjs(order.orderDate) : undefined,
      expectedDeliveryDate: order.expectedDeliveryDate ? dayjs(order.expectedDeliveryDate) : undefined
    };
    
    form.setFieldsValue(orderWithDayjsDates);
    
    // 加载已关联的发票
    try {
      const data = await orderService.getOrderInvoices(order.id);
      setSelectedInvoiceIds(data.map((inv: any) => inv.id));
    } catch (error) {
      console.error('Error loading order invoices for edit:', error);
      setSelectedInvoiceIds([]);
    }
    
    setModalVisible(true);
  };

  const handleView = async (order: Order) => {
    setViewingOrder(order);
    setViewModalVisible(true);
    // 加载订单关联的发票
    try {
      const data = await orderService.getOrderInvoices(order.id);
      setViewingInvoices(data);
    } catch (error) {
      console.error('Error loading order invoices:', error);
      setViewingInvoices([]);
    }
  };

  const handleDelete = (id: number) => {
    Modal.confirm({
      title: '确认删除',
      content: '确定要删除这个订单吗？',
      onOk: async () => {
        try {
          await orderService.deleteOrder(id);
          setOrders(orders.filter(order => order.id !== id));
          message.success('订单删除成功');
        } catch (error) {
          message.error('删除订单失败');
          console.error('Error deleting order:', error);
        }
      }
    });
  };

  const handleFinish = async (values: any) => {
    // 处理日期格式，确保是精确的日期（零时间）
    const formattedValues = {
      ...values,
      // 格式化日期
      orderDate: values.orderDate ? values.orderDate.format('YYYY-MM-DD') : undefined,
      expectedDeliveryDate: values.expectedDeliveryDate ? values.expectedDeliveryDate.format('YYYY-MM-DD') : undefined
    };
    
    try {
      if (editingOrder) {
        // 编辑订单
        const data = await orderService.updateOrder(editingOrder.id, {
          ...formattedValues,
          customerId: customerId
        });
        
        // 更新订单关联发票
        await orderService.updateOrderInvoices(editingOrder.id, selectedInvoiceIds);
        
        setOrders(orders.map(order => 
          order.id === editingOrder.id ? data : order
        ));
        message.success('订单更新成功');
      } else {
        // 创建订单
        if (!customerId) {
          throw new Error('缺少客户ID');
        }
        
        const data = await orderService.createOrder({
          ...formattedValues,
          customerId: customerId,
          ...(formattedValues.orderNumber && { orderNumber: formattedValues.orderNumber }) // 用户填写了才传递，否则由后端自动生成
        });
        
        // 设置订单关联发票
        if (selectedInvoiceIds.length > 0) {
          await orderService.updateOrderInvoices(data.id, selectedInvoiceIds);
        }
        
        setOrders([data, ...orders]);
        message.success('订单创建成功');
      }
      setModalVisible(false);
    } catch (error) {
      message.error('操作失败');
      console.error('Error saving order:', error);
    }
  };

  const getStatusTag = (status: string) => {
    // 处理可能的空值或undefined
    if (!status) {
      return <Tag color="default">未知</Tag>;
    }
    
    // 统一转换为小写进行比较，以处理大小写不一致的情况
    const normalizedStatus = status.toLowerCase();
    
    switch (normalizedStatus) {
      case 'pending':
      case '待处理':
        return <Tag color="orange">待处理</Tag>;
      case 'confirmed':
      case '已确认':
        return <Tag color="blue">已确认</Tag>;
      case 'processing':
      case '处理中':
        return <Tag color="purple">处理中</Tag>;
      case 'shipped':
      case '已发货':
        return <Tag color="cyan">已发货</Tag>;
      case 'delivered':
      case '已交付':
        return <Tag color="green">已交付</Tag>;
      case 'cancelled':
      case '已取消':
        return <Tag color="red">已取消</Tag>;
      default:
        return <Tag color="default">未知</Tag>;
    }
  };

  const columns = [
    {
      title: '订单编号',
      dataIndex: 'orderNumber',
      key: 'orderNumber',
    },
    {
      title: '金额',
      dataIndex: 'amount',
      key: 'amount',
      render: (text: number, record: Order) => `${record.currency} ${text?.toLocaleString()}`,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => getStatusTag(status),
    },
    {
      title: '关联合同',
      dataIndex: 'contractId',
      key: 'contractId',
      render: (contractId: number) => {
        const contract = contracts.find(c => c.id === contractId);
        return contract ? contract.contractNumber : '无';
      },
    },
    {
      title: '下单日期',
      dataIndex: 'orderDate',
      key: 'orderDate',
    },
    {
      title: '预计交付日期',
      dataIndex: 'expectedDeliveryDate',
      key: 'expectedDeliveryDate',
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Order) => {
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
            <Menu.Item key="delete" onClick={() => handleDelete(record.id)} danger>
              <Space>
                <DeleteOutlined />
                <span>删除</span>
              </Space>
            </Menu.Item>
          </Menu>
        );
        
        return (
          <Dropdown overlay={menu} trigger={['click']}>
            <Button icon={<MoreOutlined />} />
          </Dropdown>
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
          新建订单
        </Button>
      </div>

      <Table
        columns={columns}
        dataSource={orders}
        loading={loading}
        rowKey="id"
        pagination={{ pageSize: 10 }}
      />

      <Modal
        title={editingOrder ? "编辑订单" : "新建订单"}
        visible={modalVisible}
        onCancel={() => setModalVisible(false)}
        onOk={() => form.submit()}
        width={600}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleFinish}
        >
          <Form.Item
            name="orderNumber"
            label="订单编号"
            rules={[{ required: false, message: '请输入订单编号' }]}
          >
            <Input placeholder="不填则自动生成订单编号" />
          </Form.Item>
          
          <Form.Item
            name="amount"
            label="订单金额"
            rules={[{ required: true, message: '请输入订单金额' }]}
          >
            <InputNumber
              style={{ width: '100%' }}
              formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={value => value!.replace(/,/g, '') as any}
              placeholder="请输入订单金额"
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
            rules={[{ required: true, message: '请选择订单状态' }]}
          >
            <Select placeholder="请选择订单状态">
              <Option value="pending">待处理</Option>
              <Option value="confirmed">已确认</Option>
              <Option value="processing">处理中</Option>
              <Option value="shipped">已发货</Option>
              <Option value="delivered">已交付</Option>
              <Option value="cancelled">已取消</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="orderDate"
            label="下单日期"
            rules={[{ required: true, message: '请选择下单日期' }]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            name="expectedDeliveryDate"
            label="预计交付日期"
            rules={[{ required: true, message: '请选择预计交付日期' }]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            name="contractId"
            label="关联合同"
            rules={[{ required: false, message: '请选择关联合同' }]}
          >
            <Select placeholder="请选择关联合同" loading={contractsLoading}>
              {contracts.map(contract => (
                <Option key={contract.id} value={contract.id}>
                  {contract.contractNumber} - {contract.name}
                </Option>
              ))}
            </Select>
          </Form.Item>

          {canSeeOwner() && (
            <OwnerField name="assignedTo" label="负责人" required={true} />
          )}
          
          <Form.Item
            label="关联发票"
            rules={[{ required: false, message: '请选择关联发票' }]}
          >
            <Select
              mode="multiple"
              placeholder="请选择关联发票"
              loading={invoicesLoading}
              value={selectedInvoiceIds}
              onChange={setSelectedInvoiceIds}
              style={{ width: '100%' }}
            >
              {invoices.map(invoice => (
                <Option key={invoice.id} value={invoice.id}>
                  {invoice.invoiceNumber || `发票${invoice.id}`} - ¥{invoice.amount.toLocaleString()}
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Modal>

      {/* 查看订单详情模态框 */}
      <Modal
        title="订单详情"
        visible={viewModalVisible}
        onCancel={() => setViewModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setViewModalVisible(false)}>
            关闭
          </Button>
        ]}
        width={600}
      >
        {viewingOrder && (
            <div>
              <Space direction="vertical" style={{ width: '100%' }}>
                <div><strong>订单编号:</strong> {viewingOrder.orderNumber}</div>
                <div><strong>金额:</strong> {viewingOrder.currency} {viewingOrder.amount?.toLocaleString()}</div>
                <div><strong>状态:</strong> {getStatusTag(viewingOrder.status)}</div>
                {canSeeOwner() && viewingOrder.assignedTo && (
                  <div><strong>负责人:</strong> {getUserName(viewingOrder.assignedTo)}</div>
                )}
                <div><strong>关联合同:</strong> {(() => {
                  const contract = contracts.find(c => c.id === viewingOrder.contractId);
                  return contract ? contract.contractNumber : '无';
                })()}</div>
                <div><strong>关联发票:</strong> {viewingInvoices.length > 0 ? viewingInvoices.map(i => (i.invoiceNumber || `发票${i.id}`)).join(', ') : '无'}</div>
                <div><strong>下单日期:</strong> {viewingOrder.orderDate || '无'}</div>
                <div><strong>预计交付日期:</strong> {viewingOrder.expectedDeliveryDate || '无'}</div>
              </Space>
            </div>
          )}
      </Modal>
    </div>
  );
};

export default OrdersPanel;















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
//   ShoppingCartOutlined
// } from '@ant-design/icons';
// import {Order} from '@/types'

// const { Option } = Select;



// const OrdersPanel: React.FC = () => {
//   const [orders, setOrders] = useState<Order[]>([
//     {
//       id: 1,
//       orderNumber: 'ORD-202305001',
//       amount: 250000,
//       status: 'delivered',
//       currency:'CNY',
//       orderDate: '2023-05-01',
//       customerId: 1,
//       expectedDeliveryDate: '2023-05-10',
//       assignedTo: 1,
//       createdAt: '2023-05-01',
//       updatedAt: '2023-05-01'
//     },
//     {
//       id: 2,
//       orderNumber: 'ORD-202306002',
//       amount: 800000,
//       status: 'processing',
//       currency:'CNY',
//       orderDate: '2023-05-01',
//       customerId: 1,
//       expectedDeliveryDate: '2023-06-25',
//       assignedTo: 2,
//       createdAt: '2023-06-15',
//       updatedAt: '2023-06-15'
//     }
//   ]);
  
//   const [loading] = useState(false);
//   const [modalVisible, setModalVisible] = useState(false);
//   const [editingOrder, setEditingOrder] = useState<Order | null>(null);
//   const [form] = Form.useForm();

//   const handleCreate = () => {
//     setEditingOrder(null);
//     form.resetFields();
//     setModalVisible(true);
//   };

//   const handleEdit = (order: Order) => {
//     setEditingOrder(order);
//     form.setFieldsValue(order);
//     setModalVisible(true);
//   };

//   const handleDelete = (id: number) => {
//     setOrders(orders.filter(order => order.id !== id));
//     message.success('订单删除成功');
//   };

//   const handleFinish = (values: any) => {
//     if (editingOrder) {
//       // 编辑订单
//       setOrders(orders.map(order => 
//         order.id === editingOrder.id 
//           ? { ...values, id: editingOrder.id } 
//           : order
//       ));
//       message.success('订单更新成功');
//     } else {
//       // 创建订单
//       const newOrder = {
//         ...values,
//         id: orders.length > 0 ? Math.max(...orders.map(c => c.id)) + 1 : 1,
//         order_number: `ORD-${new Date().getFullYear()}${String(orders.length + 1).padStart(4, '0')}`,
//         created_at: new Date().toISOString().split('T')[0]
//       };
//       setOrders([newOrder, ...orders]);
//       message.success('订单创建成功');
//     }
//     setModalVisible(false);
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
//         return <Tag color="default">未知</Tag>;
//     }
//   };

//   const columns = [
//     {
//       title: '订单号',
//       dataIndex: 'order_number',
//       key: 'order_number',
//     },
//     {
//       title: '订单金额',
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
//       title: '创建时间',
//       dataIndex: 'created_at',
//       key: 'created_at',
//     },
//     {
//       title: '预计交付日期',
//       dataIndex: 'expected_delivery',
//       key: 'expected_delivery',
//     },
//     {
//       title: '负责人',
//       dataIndex: 'owner',
//       key: 'owner',
//     },
//     {
//       title: '操作',
//       key: 'action',
//       render: (_: any, record: Order) => (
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
//             icon={<ShoppingCartOutlined />} 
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
//           新建订单
//         </Button>
//       </div>
      
//       <Table
//         dataSource={orders}
//         columns={columns}
//         loading={loading}
//         rowKey="id"
//         pagination={{
//           pageSize: 5,
//         }}
//       />

//       <Modal
//         title={editingOrder ? "编辑订单" : "新建订单"}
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
//             name="amount"
//             label="订单金额"
//             rules={[{ required: true, message: '请输入订单金额' }]}
//           >
//             <InputNumber 
//               placeholder="请输入订单金额" 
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
//               <Option value="pending">待确认</Option>
//               <Option value="confirmed">已确认</Option>
//               <Option value="processing">处理中</Option>
//               <Option value="shipped">已发货</Option>
//               <Option value="delivered">已交付</Option>
//               <Option value="cancelled">已取消</Option>
//             </Select>
//           </Form.Item>

//           <Form.Item
//             name="expected_delivery"
//             label="预计交付日期"
//             rules={[{ required: true, message: '请选择预计交付日期' }]}
//           >
//             <DatePicker style={{ width: '100%' }} placeholder="请选择预计交付日期" />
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

// export default OrdersPanel;
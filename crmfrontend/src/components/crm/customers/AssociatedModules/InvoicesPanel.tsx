import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Space,
  Tag,
  message,
  Empty,
  Spin,
  Modal,
  Form,
  Input,
  Select,
  InputNumber,
  DatePicker,
  Dropdown,
  Menu
} from 'antd';
import { EditOutlined, EyeOutlined, PlusOutlined, DeleteOutlined, MoreOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { invoiceService, orderService, userService } from '@/services';
import { Invoice } from '@/types';
import { useOwnerField } from '@/hooks/useOwnerField';
import OwnerField from '@/components/common/OwnerField';

interface InvoicesPanelProps {
  customerId: number;
}

const InvoicesPanel: React.FC<InvoicesPanelProps> = ({ customerId }) => {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [viewingInvoice, setViewingInvoice] = useState<Invoice | null>(null);
  const [form] = Form.useForm();
  const [orders, setOrders] = useState<any[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<number | undefined>(undefined);
  const [viewModalVisible, setViewModalVisible] = useState(false);
  const [users, setUsers] = useState<any[]>([]);
  const navigate = useNavigate();
  const { canSeeOwner } = useOwnerField();

  const getUserName = (userId: number | string) => {
    const user = users.find(u => Number(u.id) === Number(userId));
    return user ? (user.username || user.fullName || `用户${userId}`) : userId;
  };

  useEffect(() => {
    const initData = async () => {
      await loadUsers();
      fetchCustomerInvoices();
      if (customerId) {
        loadOrders();
      }
    };
    initData();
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

  const fetchCustomerInvoices = async () => {
    try {
      setLoading(true);
      const data = await invoiceService.getInvoicesByCustomer(customerId);
      setInvoices(data);
    } catch (error) {
      message.error('获取发票列表失败');
    } finally {
      setLoading(false);
    }
  };

  const loadOrders = async () => {
    if (!customerId) return;
    
    setOrdersLoading(true);
    try {
      // 获取指定客户的订单
      const customerOrders = await orderService.getOrdersByCustomer(customerId);
      setOrders(customerOrders);
    } catch (error) {
      message.error('加载订单数据失败');
      console.error('Error loading orders:', error);
      // 出错时设置为空数组，避免后续操作出错
      setOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingInvoice(null);
    form.resetFields();
    setSelectedOrderId(undefined);
    setModalVisible(true);
  };

  const handleEdit = (invoice: Invoice) => {
    setEditingInvoice(invoice);
    
    // 处理日期字段，确保它们是 dayjs 对象
    const invoiceWithDayjsDates = {
      ...invoice,
      // 确保日期字段是 dayjs 对象
      issueDate: invoice.issueDate ? dayjs(invoice.issueDate) : undefined,
      dueDate: invoice.dueDate ? dayjs(invoice.dueDate) : undefined
    };
    
    form.setFieldsValue(invoiceWithDayjsDates);
    
    // 加载发票关联的订单
    if (invoice.id) {
      try {
        // 设置发票关联的订单ID
        setSelectedOrderId(invoice.orderId);
      } catch (error) {
        message.error('获取发票关联订单失败');
        console.error('Error loading invoice orders:', error);
        setSelectedOrderId(undefined);
      }
    } else {
      setSelectedOrderId(undefined);
    }
    
    setModalVisible(true);
  };

  const handleView = (invoice: Invoice) => {
    setViewingInvoice(invoice);
    setViewModalVisible(true);
  };

  const handleFinish = async (values: any) => {
    // 处理日期格式，确保是精确的日期（零时间）
    const formattedValues = {
      ...values,
      // 格式化日期
      issueDate: values.issueDate ? values.issueDate.format('YYYY-MM-DD') : undefined,
      dueDate: values.dueDate ? values.dueDate.format('YYYY-MM-DD') : undefined,
      // 添加订单关联
      orderId: selectedOrderId
    };
    
    try {
      if (editingInvoice) {
        // 编辑发票
        const data = await invoiceService.updateInvoice(editingInvoice.id, {
          ...formattedValues,
          customerId: customerId
        });
        
        setInvoices(invoices.map(invoice => 
          invoice.id === editingInvoice.id ? data : invoice
        ));
        message.success('发票更新成功');
      } else {
        // 创建发票
        if (!customerId) {
          throw new Error('缺少客户ID');
        }
        
        const data = await invoiceService.createInvoice({
          ...formattedValues,
          customerId: customerId
        });
        
        setInvoices([data, ...invoices]);
        message.success('发票创建成功');
      }
      setModalVisible(false);
    } catch (error) {
      message.error('操作失败');
      console.error('Error saving invoice:', error);
    }
  };

  const getInvoiceTypeTag = (type: string) => {
    switch (type) {
      case 'normal':
        return <Tag color="default">普通发票</Tag>;
      case 'vat':
        return <Tag color="blue">增值税发票</Tag>;
      case 'electronic':
        return <Tag color="green">电子发票</Tag>;
      default:
        return <Tag color="default">{type}</Tag>;
    }
  };

  const getInvoiceStatusTag = (status: string) => {
    switch (status) {
      case 'draft':
        return <Tag color="default">草稿</Tag>;
      case 'issued':
        return <Tag color="blue">已开具</Tag>;
      case 'paid':
        return <Tag color="green">已支付</Tag>;
      case 'overdue':
        return <Tag color="orange">已逾期</Tag>;
      case 'cancelled':
        return <Tag color="red">已作废</Tag>;
      default:
        return <Tag color="default">{status}</Tag>;
    }
  };

  // 处理删除发票
  const handleDelete = (id: number) => {
    Modal.confirm({
      title: '确认删除',
      content: '确定要删除这个发票吗？',
      onOk: async () => {
        try {
          await invoiceService.deleteInvoice(id);
          setInvoices(invoices.filter(invoice => invoice.id !== id));
          message.success('发票删除成功');
        } catch (error) {
          message.error('删除发票失败');
          console.error('Error deleting invoice:', error);
        }
      }
    });
  };

  const columns = [
    {
      title: '发票编号',
      dataIndex: 'invoiceNumber',
      key: 'invoiceNumber',
    },
    {
      title: '金额',
      dataIndex: 'amount',
      key: 'amount',
      render: (text: number, record: Invoice) => `${record.currency} ${text?.toLocaleString()}`,
    },
    {
      title: '类型',
      dataIndex: 'invoiceType',
      key: 'invoiceType',
      render: (type: string) => getInvoiceTypeTag(type),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => getInvoiceStatusTag(status),
    },
    {
      title: '开票日期',
      dataIndex: 'issueDate',
      key: 'issueDate',
    },
    {
      title: '到期日期',
      dataIndex: 'dueDate',
      key: 'dueDate',
    },
    {
      title: '关联订单',
      dataIndex: 'orderId',
      key: 'orderId',
      render: (orderId: number) => {
        const order = orders.find(o => o.id === orderId);
        return order ? order.orderNumber : '无';
      },
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Invoice) => {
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
          新建发票
        </Button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 40 }}>
          <Spin size="large" />
        </div>
      ) : invoices.length > 0 ? (
        <Table
          columns={columns}
          dataSource={invoices}
          loading={loading}
          rowKey="id"
          pagination={{ pageSize: 10 }}
        />
      ) : (
        <Empty description="暂无发票" />
      )}
      
      <Modal
        title={editingInvoice ? "编辑发票" : "新建发票"}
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
            name="invoiceNumber"
            label="发票编号"
            rules={[{ required: true, message: '请输入发票编号' }]}
          >
            <Input placeholder="请输入发票编号" />
          </Form.Item>
          
          <Form.Item
            name="amount"
            label="发票金额"
            rules={[{ required: true, message: '请输入发票金额' }]}
          >
            <InputNumber
              style={{ width: '100%' }}
              formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={value => value!.replace(/,/g, '') as any}
              placeholder="请输入发票金额"
            />
          </Form.Item>

          <Form.Item
            name="currency"
            label="货币"
            rules={[{ required: true, message: '请选择货币类型' }]}
          >
            <Select placeholder="请选择货币类型">
              <Select.Option value="CNY">人民币 (CNY)</Select.Option>
              <Select.Option value="USD">美元 (USD)</Select.Option>
              <Select.Option value="EUR">欧元 (EUR)</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="invoiceType"
            label="发票类型"
            rules={[{ required: true, message: '请选择发票类型' }]}
          >
            <Select placeholder="请选择发票类型">
              <Select.Option value="normal">普通发票</Select.Option>
              <Select.Option value="vat">增值税发票</Select.Option>
              <Select.Option value="electronic">电子发票</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="status"
            label="状态"
            rules={[{ required: true, message: '请选择发票状态' }]}
          >
            <Select placeholder="请选择发票状态">
              <Select.Option value="draft">草稿</Select.Option>
              <Select.Option value="issued">已开具</Select.Option>
              <Select.Option value="paid">已支付</Select.Option>
              <Select.Option value="overdue">已逾期</Select.Option>
              <Select.Option value="cancelled">已作废</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="issueDate"
            label="开票日期"
            rules={[{ required: true, message: '请选择开票日期' }]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            name="dueDate"
            label="到期日期"
            rules={[{ required: true, message: '请选择到期日期' }]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            label="关联订单"
            rules={[{ required: false, message: '请选择关联订单' }]}
          >
            <Select
              placeholder="请选择关联订单"
              loading={ordersLoading}
              value={selectedOrderId}
              onChange={setSelectedOrderId}
              style={{ width: '100%' }}
            >
              {orders.map(order => (
                <Select.Option key={order.id} value={order.id}>
                  {order.orderNumber} - ¥{order.amount?.toLocaleString() || '0'}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          {canSeeOwner() && (
            <OwnerField name="assignedTo" label="负责人" required={true} />
          )}
        </Form>
      </Modal>

      {/* 查看发票详情模态框 */}
      <Modal
        title="发票详情"
        visible={viewModalVisible}
        onCancel={() => setViewModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setViewModalVisible(false)}>
            关闭
          </Button>
        ]}
        width={600}
      >
        {viewingInvoice && (
            <div>
              <Space direction="vertical" style={{ width: '100%' }}>
                <div><strong>发票编号:</strong> {viewingInvoice.invoiceNumber}</div>
                <div><strong>金额:</strong> {viewingInvoice.currency} {viewingInvoice.amount?.toLocaleString()}</div>
                <div><strong>类型:</strong> {getInvoiceTypeTag(viewingInvoice.invoiceType)}</div>
                <div><strong>状态:</strong> {getInvoiceStatusTag(viewingInvoice.status)}</div>
                {canSeeOwner() && viewingInvoice.assignedTo && (
                  <div><strong>负责人:</strong> {getUserName(viewingInvoice.assignedTo)}</div>
                )}
                <div><strong>开票日期:</strong> {viewingInvoice.issueDate || '无'}</div>
                <div><strong>到期日期:</strong> {viewingInvoice.dueDate || '无'}</div>
                <div><strong>关联订单:</strong> {viewingInvoice.orderId ? (
                  orders.find(o => o.id === viewingInvoice.orderId)?.orderNumber || `订单${viewingInvoice.orderId}`
                ) : '无'}</div>
                <div><strong>备注:</strong> {viewingInvoice.notes || '无'}</div>
              </Space>
            </div>
          )}
      </Modal>
    </div>
  );
};

export default InvoicesPanel;
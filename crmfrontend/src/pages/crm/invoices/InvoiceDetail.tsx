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
  Divider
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
import { invoiceService, customerService, contractService, userService, orderService } from '@/services';
import { Invoice, InvoiceCreate, InvoiceUpdate, Customer, Contract, User } from '@/types';
import { useAppSelector } from '@/hooks/redux';
import PageTransition from '@/components/common/PageTransition';
import { useOwnerField } from '@/hooks/useOwnerField';
import OwnerField from '@/components/common/OwnerField';



const { Option } = Select;

interface InvoiceDetailProps {
  invoiceId?: number;
  mode?: 'view' | 'edit' | 'create';
  onClose?: () => void;
  onSuccess: () => void;
  onEdit?: () => void;
}

const InvoiceDetail: React.FC<InvoiceDetailProps> = ({ invoiceId, mode = 'view', onClose, onEdit }) => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [form] = Form.useForm();
  // 关联数据状态
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [relatedDataLoading, setRelatedDataLoading] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<number | undefined>(undefined);

  // 获取当前用户信息
  // 当前用户与登录状态暂不使用，后续可按需调用
  // const { user: currentUser, isAuthenticated } = useAppSelector(state => state.auth);
  const { canSeeOwner } = useOwnerField();

  // 获取关联数据
  const fetchRelatedData = async () => {
    setRelatedDataLoading(true);
    try {
      const [customersData, contractsData, ordersData, usersData] = await Promise.all([
        customerService.getCustomers(),
        contractService.getContracts(),
        orderService.getOrders(),
        userService.getUsers(0, 1000)
      ]);
      setCustomers(customersData);
      setContracts(contractsData);
      setOrders(ordersData);
      setUsers(usersData);
    } catch (error) {
      message.error('获取关联数据失败');
    } finally {
      setRelatedDataLoading(false);
    }
  };

  // 获取发票详情
  const fetchInvoiceDetail = async () => {
    setLoading(true);
    try {
      const effectiveId = invoiceId || (id ? parseInt(id) : 0);
      if (effectiveId) {
        const data = await invoiceService.getInvoice(effectiveId);
        setInvoice(data);
        
        // 设置表单值
        if (mode !== 'create') {
          const formValues = {
            ...data,
            issueDate: data.issueDate ? dayjs(data.issueDate) : null,
            dueDate: data.dueDate ? dayjs(data.dueDate) : null
          };
          

          
          form.setFieldsValue(formValues);
          
          // 加载发票关联的订单
          if (data.orderId) {
            setSelectedOrderId(data.orderId);
          } else {
            setSelectedOrderId(undefined);
          }
        }
      }
    } catch (error) {
      message.error('获取发票详情失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRelatedData();
    
    if (mode === 'create') {
      setLoading(false);
      form.resetFields();
      setSelectedOrderId(undefined);

    } else {
      fetchInvoiceDetail();
    }
  }, [invoiceId, id, mode]);

  const handleEdit = () => {
    if (onEdit) {
      onEdit();
    } else if (onClose) {
      onClose();
    }
  };

  const handleBack = () => {
    if (onClose) {
      onClose();
    } else {
      navigate('/crm/invoices');
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      
      // 处理日期格式
      const payload: any = {
        ...values,
        issueDate: values.issueDate ? values.issueDate.format('YYYY-MM-DD') : undefined,
        dueDate: values.dueDate ? values.dueDate.format('YYYY-MM-DD') : undefined,
        orderId: selectedOrderId
      };
      
      if (mode === 'create') {
        // 创建发票
        const createData: any = {
          invoiceNumber: payload.invoiceNumber,
          amount: payload.amount,
          invoiceType: payload.invoiceType || 'normal',
          currency: payload.currency || 'CNY',
          issueDate: payload.issueDate,
          dueDate: payload.dueDate,
          customerId: payload.customerId,
          contractId: payload.contractId,
          orderId: payload.orderId,
          status: payload.status,
          notes: payload.description,
          assignedTo: payload.assignedTo
        };
        await invoiceService.createInvoice(createData);
        message.success('发票创建成功');
      } else {
        // 编辑发票
        const updateData: any = {
          invoiceNumber: payload.invoiceNumber,
          amount: payload.amount,
          invoiceType: payload.invoiceType || 'normal',
          currency: payload.currency,
          issueDate: payload.issueDate,
          dueDate: payload.dueDate,
          customerId: payload.customerId,
          contractId: payload.contractId,
          orderId: payload.orderId,
          status: payload.status,
          notes: payload.description,
          assignedTo: payload.assignedTo
        };
        const effectiveId = invoiceId || (id ? parseInt(id) : 0);
        if (effectiveId) {
          await invoiceService.updateInvoice(effectiveId, updateData);
          message.success('发票信息更新成功');
        }
      }
      
      if (onClose) {
        onClose();
      } else {
        navigate('/crm/invoices');
      }
    } catch (error) {
      message.error(mode === 'create' ? '发票创建失败' : '发票更新失败');
    }
  };

  const handleDelete = async () => {
    try {
      const effectiveId = invoiceId || (id ? parseInt(id) : 0);
      if (effectiveId) {
        await invoiceService.deleteInvoice(effectiveId);
        message.success('发票删除成功');
        if (onClose) {
          onClose();
        } else {
          navigate('/crm/invoices');
        }
      }
    } catch (error) {
      message.error('删除发票失败');
    }
  };

  const getStatusTag = (status: string) => {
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
        return <Tag>{status}</Tag>;
    }
  };

  const getTypeTag = (type: string) => {
      switch (type) {
        case 'vat':
          return <Tag color="blue">增值税发票</Tag>;
        case 'electronic':
          return <Tag color="purple">电子发票</Tag>;
        case 'normal':
        default:
          return <Tag color="green">普通发票</Tag>;
      }
    };

  // 根据ID获取客户名称
  const getCustomerName = (customerId: number | undefined) => {
    if (!customerId) return '未指定';
    const customer = customers.find(c => c.id === customerId);
    return customer ? customer.customerName : `客户${customerId}`;
  };

  // 根据ID获取合同名称
  const getContractName = (contractId: number | undefined) => {
    if (!contractId) return '未指定';
    const contract = contracts.find(c => c.id === contractId);
    return contract ? contract.contractName : `合同${contractId}`;
  };

  // 根据ID获取用户名称
  const getUserName = (userId: number | undefined) => {
    if (!userId) return '未指定';
    const user = users.find(u => u.id === userId);
    return user ? user.username : `用户${userId}`;
  };

  if ((loading || relatedDataLoading) && mode !== 'create') {
    return (
      <div style={{ textAlign: 'center', padding: '50px' }}>
        <Spin size="large" />
      </div>
    );
  }

  // 表单模式 (创建或编辑)
  if (mode === 'create' || mode === 'edit') {
    return (
      <PageTransition type="jelly">
        <Card 
          title={mode === 'create' ? "创建发票" : "编辑发票"}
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
                name="customerId"
                label="客户"
                rules={[{ required: true, message: '请选择客户' }]}
              >
                <Select 
                  showSearch 
                  placeholder="请选择客户"
                  optionFilterProp="children"
                  loading={relatedDataLoading}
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
                name="contractId"
                label="合同"
              >
                <Select 
                  showSearch 
                  placeholder="请选择合同"
                  optionFilterProp="children"
                  allowClear
                  loading={relatedDataLoading}
                >
                  {contracts.map(contract => (
                    <Option key={contract.id} value={contract.id}>
                      {contract.contractName}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label="关联订单"
              >
                <Select
                  showSearch
                  placeholder="请选择要关联的订单"
                  optionFilterProp="children"
                  loading={relatedDataLoading}
                  value={selectedOrderId}
                  onChange={setSelectedOrderId}
                  style={{ width: '100%' }}
                >
                  {orders.map(order => (
                    <Option key={order.id} value={order.id}>
                      {order.orderNumber} - ¥{order.amount?.toLocaleString() || '0'}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="amount"
                label="发票金额"
                rules={[{ required: true, message: '请输入发票金额' }]}
              >
                <InputNumber 
                  style={{ width: '100%' }} 
                  formatter={value => `¥ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                  parser={value => value ? parseFloat(value.replace(/¥\s?|(,*)/g, '')) : 0}
                  addonAfter="元"
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="invoiceType"
                label="发票类型"
                rules={[{ required: true, message: '请选择发票类型' }]}
              >
                <Select placeholder="请选择发票类型">
                  <Option value="normal">普通发票</Option>
                  <Option value="vat">增值税发票</Option>
                  <Option value="electronic">电子发票</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="status"
                label="状态"
                rules={[{ required: true, message: '请选择状态' }]}
              >
                <Select placeholder="请选择状态">
                  <Option value="draft">草稿</Option>
                  <Option value="issued">已开具</Option>
                  <Option value="paid">已支付</Option>
                  <Option value="overdue">已逾期</Option>
                  <Option value="cancelled">已作废</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
          
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="invoiceNumber"
                label="发票编号"
                rules={[{ required: true, message: '请输入发票编号' }]}
              >
                <Input placeholder="请输入发票编号" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <OwnerField name="assignedTo" label="负责人" required={false} />
            </Col>
          </Row>
          
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="issueDate"
                label="开票日期"
              >
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="dueDate"
                label="到期日期"
              >
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          
          <Form.Item
            name="description"
            label="备注"
          >
            <Input.TextArea rows={4} placeholder="请输入备注信息" />
          </Form.Item>
        </Form>
        </Card>
      </PageTransition>
    );
  }

  // 查看模式
  if (!invoice) {
    return (
      <PageTransition type="jelly">
        <Card title="发票详情">
          <div style={{ textAlign: 'center', padding: '50px' }}>
            未找到发票信息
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
        title="发票详情"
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
        <Descriptions.Item label="发票编号">{invoice.invoiceNumber}</Descriptions.Item>
        <Descriptions.Item label="客户">{getCustomerName(invoice.customerId)}</Descriptions.Item>
        <Descriptions.Item label="合同">{getContractName(invoice.contractId)}</Descriptions.Item>
        <Descriptions.Item label="关联订单">
          {invoice.orderId ? (
            <Space direction="vertical">
              {(invoice.orderId ? [invoice.orderId] : []).map((orderId: number) => {
                const order = orders.find(o => o.id === orderId);
                return order ? (
                  <div key={orderId}>{order.orderNumber} - ¥{order.amount?.toLocaleString() || '0'}</div>
                ) : (
                  <div key={orderId}>订单{orderId}</div>
                );
              })}
            </Space>
          ) : (
            '无'
          )}
        </Descriptions.Item>
        <Descriptions.Item label="金额">¥{invoice.amount.toLocaleString()}</Descriptions.Item>
        <Descriptions.Item label="类型">{getTypeTag(invoice.invoiceType)}</Descriptions.Item>
        <Descriptions.Item label="状态">{getStatusTag(invoice.status)}</Descriptions.Item>
        <Descriptions.Item label="开票日期">{invoice.issueDate}</Descriptions.Item>
        <Descriptions.Item label="到期日期">{invoice.dueDate || '无'}</Descriptions.Item>
        {canSeeOwner() && (
          <Descriptions.Item label="负责人">{getUserName(invoice.assignedTo)}</Descriptions.Item>
        )}
        <Descriptions.Item label="备注">{invoice.notes || '无'}</Descriptions.Item>
      </Descriptions>
        </Card>
      </PageTransition>
  );
};

export default InvoiceDetail;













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

// interface InvoiceDetailProps {
//   invoiceId?: number;
//   mode?: 'view' | 'edit' | 'create';
//   onClose?: () => void;
// }

// interface Invoice {
//   id: number;
//   invoice_number: string;
//   customer_id: number;
//   customer_name: string;
//   amount: number;
//   status: 'draft' | 'issued' | 'paid' | 'overdue' | 'cancelled';
//   invoice_date: string;
//   due_date: string;
//   owner: string;
//   description?: string;
// }

// const InvoiceDetail: React.FC<InvoiceDetailProps> = ({ invoiceId, mode = 'view', onClose }) => {
//   const navigate = useNavigate();
//   const { id } = useParams<{ id: string }>();
//   const [invoice, setInvoice] = useState<Invoice | null>(null);
//   const [loading, setLoading] = useState(true);
//   const [form] = Form.useForm();

//   // 获取发票详情
//   const fetchInvoiceDetail = async () => {
//     setLoading(true);
//     try {
//       // 这里应该调用实际的API获取发票详情
//       const effectiveId = invoiceId || (id ? parseInt(id) : 1);
//       const mockInvoice: Invoice = {
//         id: effectiveId,
//         invoice_number: 'INV-2023001',
//         customer_id: 1,
//         customer_name: 'ABC公司',
//         amount: 50000,
//         status: 'issued',
//         invoice_date: '2023-06-15',
//         due_date: '2023-07-15',
//         owner: '张三',
//         description: '重要客户发票，请及时跟进'
//       };
//       setInvoice(mockInvoice);
      
//       // 设置表单值
//       if (mode !== 'create') {
//         form.setFieldsValue({
//           ...mockInvoice,
//           invoice_date: mockInvoice.invoice_date ? dayjs(mockInvoice.invoice_date) : null,
//           due_date: mockInvoice.due_date ? dayjs(mockInvoice.due_date) : null
//         });
//       }
//     } catch (error) {
//       message.error('获取发票详情失败');
//     } finally {
//       setLoading(false);
//     }
//   };

//   useEffect(() => {
//     if (mode === 'create') {
//       setLoading(false);
//       form.resetFields();
//     } else {
//       fetchInvoiceDetail();
//     }
//   }, [invoiceId, id, mode]);

//   const handleEdit = () => {
//     navigate(`/crm/invoices/${invoiceId || id}/edit`);
//   };

//   const handleBack = () => {
//     if (onClose) {
//       onClose();
//     } else {
//       navigate('/crm/invoices');
//     }
//   };

//   const handleSave = async () => {
//     try {
//       const values = await form.validateFields();
//       // 模拟保存操作
//       message.success(mode === 'create' ? '发票创建成功' : '发票信息更新成功');
//       if (mode === 'create') {
//         // 创建成功后跳转到列表页
//         if (onClose) {
//           onClose();
//         } else {
//           navigate('/crm/invoices');
//         }
//       } else {
//         // 编辑完成后刷新详情
//         if (mode === 'edit' && onClose) {
//           onClose();
//         } else {
//           // 重新加载数据以反映更改
//           fetchInvoiceDetail();
//         }
//       }
//     } catch (error) {
//       message.error('请检查表单字段');
//     }
//   };

//   const handleDelete = () => {
//     // 模拟删除操作
//     message.success('发票删除成功');
//     if (onClose) {
//       onClose();
//     } else {
//       navigate('/crm/invoices');
//     }
//   };

//   const getStatusTag = (status: string) => {
//     switch (status) {
//       case 'draft':
//         return <Tag color="default">草稿</Tag>;
//       case 'issued':
//         return <Tag color="blue">已开具</Tag>;
//       case 'paid':
//         return <Tag color="green">已支付</Tag>;
//       case 'overdue':
//         return <Tag color="orange">已逾期</Tag>;
//       case 'cancelled':
//         return <Tag color="red">已作废</Tag>;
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
//         title={mode === 'create' ? "创建发票" : "编辑发票"}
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
//                 label="发票金额"
//                 rules={[{ required: true, message: '请输入发票金额' }]}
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
//                   <Option value="draft">草稿</Option>
//                   <Option value="issued">已开具</Option>
//                   <Option value="paid">已支付</Option>
//                   <Option value="overdue">已逾期</Option>
//                   <Option value="cancelled">已作废</Option>
//                 </Select>
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="invoice_number"
//                 label="发票编号"
//                 rules={[{ required: true, message: '请输入发票编号' }]}
//               >
//                 <Input placeholder="请输入发票编号" />
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="invoice_date"
//                 label="开票日期"
//               >
//                 <DatePicker style={{ width: '100%' }} />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="due_date"
//                 label="到期日期"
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
//   if (!invoice) {
//     return (
//       <Card title="发票详情">
//         <div style={{ textAlign: 'center', padding: '50px' }}>
//           未找到发票信息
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
//       title="发票详情"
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
//         <Descriptions.Item label="发票编号">{invoice.invoice_number}</Descriptions.Item>
//         <Descriptions.Item label="客户">{invoice.customer_name}</Descriptions.Item>
//         <Descriptions.Item label="金额">¥{invoice.amount.toLocaleString()}</Descriptions.Item>
//         <Descriptions.Item label="状态">{getStatusTag(invoice.status)}</Descriptions.Item>
//         <Descriptions.Item label="开票日期">{invoice.invoice_date}</Descriptions.Item>
//         <Descriptions.Item label="到期日期">{invoice.due_date}</Descriptions.Item>
//         <Descriptions.Item label="负责人">{invoice.owner}</Descriptions.Item>
//         <Descriptions.Item label="备注">{invoice.description || '无'}</Descriptions.Item>
//       </Descriptions>
//     </Card>
//   );
// };

// export default InvoiceDetail;
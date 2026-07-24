import React, { useEffect, useState, useCallback } from 'react';
import {
  Card,
  Typography,
  Form,
  Input,
  Select,
  Button,
  Space,
  message,
  Row,
  Col,
  Divider,
  Spin,
  Tabs,
  Table,
  Modal,
  Checkbox
} from 'antd';
import { useNavigate, useParams } from 'react-router-dom';
import {
  SaveOutlined,
  RollbackOutlined,
  ContactsOutlined,
  PlusOutlined,
  ProfileOutlined
} from '@ant-design/icons';
import { customerService } from '@/services/customerService';
import { Contact, User,CustomerFormValues,CustomerFormProps } from '@/types';
import { useAppSelector } from '@/hooks/redux';
import apiClient from '@/services/api';
import OwnerField from '@/components/common/OwnerField';

const { Title } = Typography;
const { Option } = Select;
const { TabPane } = Tabs;



const CustomerForm: React.FC<CustomerFormProps> = ({ type, onSuccess, onCancel }) => {
  const [form] = Form.useForm();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [loading, setLoading] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('basic');
  
  // 关联数据状态
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loadingRelated, setLoadingRelated] = useState(false);
  
  // 客户名称查重状态
  const [nameChecking, setNameChecking] = useState(false);
  const [nameExists, setNameExists] = useState(false);

  // 联系人创建弹窗状态
  const [contactModalVisible, setContactModalVisible] = useState(false);
  const [currentContact, setCurrentContact] = useState<Partial<Contact>>({});

  // 创建联系人表单
  const [contactForm] = Form.useForm();
  // 在组件内部添加以下状态和逻辑
  const { user } = useAppSelector(state => state.auth);
  const [users, setUsers] = useState<User[]>([]);

  const getTitle = () => {
    switch (type) {
      case 'create':
        return '创建客户';
      case 'edit':
        return '编辑客户';
      default:
        return '客户管理';
    }
  };


  // 获取用户列表的函数
  const fetchUsers = async () => {
  try {
    const response = await apiClient.get<User[]>('/crm/users');
    setUsers(response.data);
    
    // 如果是创建模式且当前用户不是管理员，设置默认负责人为当前用户
    if (type === 'create' && user && !user.isAdmin) {
      form.setFieldsValue({
        assignedTo: user.id
      });
    }
  } catch (error) {
    console.error('获取用户数据失败:', error);
  }
  };

  // 检查客户名称
  const checkCustomerName = useCallback(async (name: string, customerType: string) => {
    if (!name || customerType !== 'company') {
      setNameExists(false);
      return;
    }
    
    setNameChecking(true);
    try {
      const result = await customerService.checkCustomerName(
        name, 
        customerType, 
        type === 'edit' ? parseInt(id!) : undefined
      );
      setNameExists(result.exists);
    } catch (error) {
      console.error('检查客户名称失败:', error);
    } finally {
      setNameChecking(false);
    }
  }, [type, id]);
  
  // 加载关联数据
  const loadRelatedData = async (customerId: number) => {
    setLoadingRelated(true);
    try {
      const contactData = await customerService.getCustomerContacts(customerId);
      setContacts(contactData);
    } catch (error) {
      message.error('加载联系人数据失败');
    } finally {
      setLoadingRelated(false);
    }
  };

  // 如果是编辑模式，获取客户详情
  useEffect(() => {
    if (type === 'edit' && id) {
      setFormLoading(true);
      // 获取客户详情
      customerService.getCustomer(parseInt(id))
        .then(customer => {
          form.setFieldsValue(customer);
          setFormLoading(false);
          
          // 加载关联数据
          loadRelatedData(parseInt(id));
        })
        .catch(error => {
          console.error('获取客户信息失败:', error);
          message.error('获取客户信息失败');
          setFormLoading(false);
        });
    }
    
    // 获取用户列表
    fetchUsers();
  }, [type, id, form]);
  
  // 监听客户名称和类型变化
  useEffect(() => {
    const customerName = form.getFieldValue('customerName');
    const customerType = form.getFieldValue('customerType');
    if (customerName && customerType) {
      checkCustomerName(customerName, customerType);
    }
  }, [checkCustomerName]);

  // 监听表单字段变化
  const handleFormChange = () => {
    const customerName = form.getFieldValue('customerName');
    const customerType = form.getFieldValue('customerType');
    if (customerName && customerType) {
      checkCustomerName(customerName, customerType);
    }
  };

  const onFinish = async (values: CustomerFormValues) => {
    setLoading(true);
    try {
      if (type === 'create') {
        // 使用字段映射函数将前端字段映射为后端所需字段
        const customerData = values; // axios拦截器会自动映射
        const result = await customerService.createCustomer(customerData);
        
        // 将已创建的联系人关联到新创建的客户
        if (contacts.length > 0) {
          const contactPromises = contacts.map((contact) =>
            customerService.createCustomerContact(result.id, {
              ...contact,
            })
          );
          await Promise.all(contactPromises);
        }
        
        message.success('客户创建成功');
        if (onSuccess) {
          onSuccess();
        } else {
          navigate(`/crm/customers/${result.id}`);
        }
      } else if (type === 'edit' && id) {
        // 编辑时同样需要映射
        const customerData = values; // axios拦截器会自动映射
        await customerService.updateCustomer(parseInt(id), customerData);
        message.success('客户更新成功');
        if (onSuccess) {
          onSuccess();
        } else {
          navigate(`/crm/customers/${id}`);
        }
      } else {
        message.error('客户ID无效');
        setLoading(false);
        return;
      }
    } catch (error: any) {
      // 针对客户重名错误进行特殊处理
      if (error.response?.data?.detail && error.response.data.detail.includes('已存在')) {
        message.error('客户名称已存在，请更换名称后重试');
      } else {
        message.error(`${type === 'create' ? '创建' : '更新'}客户失败: ${error.message || error}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const industryOptions = [
    '互联网',
    '金融',
    '制造业',
    '教育',
    '医疗',
    '房地产',
    '零售',
    '交通运输',
    '能源',
    '政府',
    '其他'
  ];

  const sizeOptions = [
    '小型 (1-50人)',
    '中型 (51-200人)',
    '大型 (201-500人)',
    '超大型 (500人以上)'
  ];

  // 联系人表格列定义
  const contactColumns = [
    {
      title: '姓名',
      dataIndex: 'first_name',
      key: 'first_name',
    },
    {
      title: '职位',
      dataIndex: 'job_title',
      key: 'job_title',
    },
    {
      title: '电话',
      dataIndex: 'phone',
      key: 'phone',
    },
    {
      title: '邮箱',
      dataIndex: 'email',
      key: 'email',
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Contact) => (
        <Space size="middle">
          <a onClick={() => handleEditContact(record)}>编辑</a>
          <a onClick={() => handleDeleteContact(record.id)}>
            删除
          </a>
        </Space>
      ),
    },
  ];

  // 处理添加联系人
  const handleAddContact = () => {
    setCurrentContact({});
    setContactModalVisible(true);
  };

  // 处理编辑联系人
  const handleEditContact = (contact: Contact) => {
    setCurrentContact(contact);
    setContactModalVisible(true);
  };

  // 处理删除联系人
  const handleDeleteContact = async (contactId: number) => {
    Modal.confirm({
      title: '确认删除',
      content: '确定要删除这个联系人吗？',
      okText: '确定',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        try {
          // 检查是否为临时联系人（创建模式下添加的）
          const contactToDelete = contacts.find(c => c.id === contactId);
          
          if (type === 'edit' && id && contactToDelete && contactToDelete.id !== 0) {
            // 只有在编辑模式且不是临时联系人才调用API删除
            await customerService.deleteCustomerContact(parseInt(id), contactId);
          }
          
          // 从本地状态移除
          setContacts(contacts.filter(contact => contact.id !== contactId));
          message.success('联系人删除成功');
        } catch (error) {
          message.error('删除联系人失败');
        }
      },
    });
  };

  // 处理联系人保存
  const handleSaveContact = async () => {
    try {
      const values = await contactForm.validateFields();
      
      if (currentContact.id) {
        // 更新现有联系人 (编辑模式)
        if (type === 'edit' && id) {
          await customerService.updateCustomerContact(parseInt(id), currentContact.id, values);
          // 更新本地联系人列表
          setContacts(contacts.map(contact => 
            contact.id === currentContact.id ? { ...contact, ...values } : contact
          ));
          message.success('联系人更新成功');
        }
      } else {
        // 创建新联系人
        if (type === 'edit' && id) {
          // 在编辑模式下，直接创建联系人
          const newContact = await customerService.createCustomerContact(parseInt(id), values);
          setContacts([...contacts, newContact]);
          message.success('联系人创建成功');
        } else if (type === 'create') {
          // 在创建模式下，先将联系人保存在本地状态中，等客户创建后再提交
          const tempId = Date.now(); // 使用临时ID
          setContacts([...contacts, { ...values, id: tempId, customer_id: 0 }]);
          message.success('联系人已添加到列表');
        }
      }
      
      // 关闭弹窗
      setContactModalVisible(false);
      setCurrentContact({});
      contactForm.resetFields();
    } catch (error) {
      message.error('保存联系人失败');
    }
  };

  // 处理联系人取消
  const handleCancelContact = () => {
    setContactModalVisible(false);
    setCurrentContact({});
    contactForm.resetFields();
  };

  return (
    <div>
      {/* 只在非弹窗模式下显示标题 */}
      {!onSuccess && !onCancel && <Title level={2}>{getTitle()}</Title>}
      
      {/* 顶部操作栏 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div></div>
        <Space>
          <Button 
            type="primary" 
            htmlType="submit" 
            loading={loading}
            icon={<SaveOutlined />}
            onClick={() => form.submit()}
          >
            保存
          </Button>
          <Button 
            icon={<RollbackOutlined />} 
            onClick={() => {
              if (onCancel) {
                onCancel();
              } else if (type === 'edit') {
                navigate(`/crm/customers/${id}`);
              } else {
                navigate('/crm/customers');
              }
            }}
          >
            取消
          </Button>
        </Space>
      </div>

      <Spin spinning={formLoading}>
        <Card>
          <Tabs activeKey={activeTab} onChange={setActiveTab}>
            <TabPane tab={<span><ProfileOutlined />基本信息</span>} key="basic">
              <Form
                form={form}
                layout="vertical"
                onFinish={onFinish}
                autoComplete="off"
                onValuesChange={handleFormChange}
              >
                <Divider orientation="left">基本信息</Divider>
                <Row gutter={16}>
  <Col span={12}>
    <Form.Item
      name="customerName"
      label="客户名称"
      rules={[
        { required: true, message: '请输入客户名称' },
        {
          validator: async (_, value) => {
            const customerType = form.getFieldValue('customerType');
            if (value && customerType === 'company' && nameExists) {
              throw new Error('企业客户名称已存在');
            }
          }
        }
      ]}
      required
    >
      <Input 
        placeholder="请输入客户名称" 
        suffix={
          nameChecking ? 
            <Spin size="small" /> : 
            nameExists ? 
              <span style={{ color: 'red' }}>名称已存在</span> : 
              null
        }
      />
    </Form.Item>
  </Col>
            <Col span={12}>
                    <Form.Item
                      name="customerType"
                      label="客户类型"
                      rules={[{ required: true, message: '请选择客户类型' }]}
                      initialValue="company"
                      required
                    >
                      <Select placeholder="请选择客户类型">
                        <Option value="company">企业客户</Option>
                        <Option value="individual">个人客户</Option>
                      </Select>
                    </Form.Item>
                  </Col>
                </Row>

<Row gutter={16}>
  <Col span={12}>
    <Form.Item
      name="customerSubtype"
      label="客户子类型"
    >
      <Select placeholder="请选择客户子类型">
        <Option value="学校">学校</Option>
        <Option value="教研单位">教研单位</Option>
        <Option value="教育机构">教育机构</Option>
      </Select>
    </Form.Item>
  </Col>
  <Col span={12}>
    <Form.Item
      name="relationshipStatus"
      label="客情状态"
    >
      <Select placeholder="请选择客情状态">
        <Option value="优秀">优秀</Option>
        <Option value="良好">良好</Option>
        <Option value="一般">一般</Option>
        <Option value="未建联">未建联</Option>
      </Select>
    </Form.Item>
  </Col>
</Row>

<Row gutter={16}>
  <Col span={12}>
    <Form.Item
      name="industry"
      label="行业"
    >
      <Select placeholder="请选择行业">
        {industryOptions.map(industry => (
          <Option key={industry} value={industry}>
            {industry}
          </Option>
        ))}
      </Select>
    </Form.Item>
  </Col>
  <Col span={12}>
    <Form.Item
      name="totalSize"
      label="整体规模"
    >
      <Input placeholder="请输入整体规模" addonAfter="人" />
    </Form.Item>
  </Col>
</Row>

<Row gutter={16}>
  <Col span={12}>
    <Form.Item
      name="seniorThreeSize"
      label="高三人数规模"
    >
      <Input placeholder="请输入高三人数规模" addonAfter="人" />
    </Form.Item>
  </Col>
  <Col span={12}>
    <Form.Item
      name="companySize"
      label="规模级别"
    >
      <Select placeholder="请选择规模级别">
        {sizeOptions.map(size => (
          <Option key={size} value={size}>
            {size}
          </Option>
        ))}
      </Select>
    </Form.Item>
  </Col>
</Row>


{/*添加状态字段*/}
<Row gutter={16}>
  <Col span={12}>
    <Form.Item
      name="annualRevenue"
      label="年营业额"
    >
      <Input placeholder="请输入年营业额" addonAfter="万元" />
    </Form.Item>
  </Col>
  {/* <Col span={12}>
    <Form.Item
      name="status"
      label="状态"
      rules={[{ required: true, message: '请选择状态' }]}
      initialValue="active"
    >
      <Select placeholder="请选择状态">
        <Option value="active">活跃</Option>
        <Option value="inactive">非活跃</Option>
        <Option value="public">公开</Option>
      </Select>
    </Form.Item>
  </Col> */}
</Row>




{/* 联系方式部分*/}
<Row gutter={16}>
  <Col span={12}>
    <Form.Item
      name="website"
      label="网站"
    >
      <Input placeholder="请输入网站地址" />
    </Form.Item>
  </Col>
  <Col span={12}>
    <Form.Item
      name="phone"
      label="电话"
    >
      <Input placeholder="请输入联系电话" />
    </Form.Item>
  </Col>
</Row>

<Row gutter={16}>
  <Col span={12}>
    <Form.Item
      name="fax"
      label="传真"
    >
      <Input placeholder="请输入传真号码" />
    </Form.Item>
  </Col>
</Row>

<Row gutter={16}>
  <Col span={24}>
    <Form.Item
      name="address"
      label="地址"
      rules={[{ required: true, message: '请输入详细地址' }]}
      required
    >
      <Input placeholder="请输入详细地址" />
    </Form.Item>
  </Col>
</Row>
<Row gutter={16}>
  <Col span={12}>
    <OwnerField
      name="assignedTo"
      label="负责人"
      required={false}
    />
  </Col>
</Row>

<Divider orientation="left">客户描述</Divider>
<Row gutter={16}>
  <Col span={24}>
    <Form.Item
      name="description"
      label="描述"
    >
      <Input.TextArea 
        placeholder="请输入客户详细描述信息" 
        rows={6} 
      />
    </Form.Item>
  </Col>
</Row>

<Divider orientation="left">备注信息</Divider>
<Row gutter={16}>
  <Col span={24}>
    <Form.Item
      name="notes"
      label="备注"
    >
      <Input.TextArea 
        placeholder="请输入备注信息" 
        rows={4} 
      />
    </Form.Item>
  </Col>
</Row>


                <Form.Item>
                  <Space>
                    <Button 
                      type="primary" 
                      htmlType="submit" 
                      loading={loading}
                      icon={<SaveOutlined />}
                    >
                      保存
                    </Button>
                    <Button 
                      icon={<RollbackOutlined />} 
                      onClick={() => {
                        if (onCancel) {
                          onCancel();
                        } else if (type === 'edit') {
                          navigate(`/crm/customers/${id}`);
                        } else {
                          navigate('/crm/customers');
                        }
                      }}
                    >
                      取消
                    </Button>
                  </Space>
                </Form.Item>
              </Form>
            </TabPane>
            
            <TabPane tab={<span><ContactsOutlined />联系人</span>} key="contacts">
              <Spin spinning={loadingRelated}>
                <Table 
                  dataSource={contacts} 
                  columns={contactColumns} 
                  rowKey="id"
                  pagination={false}
                  locale={{ emptyText: '暂无联系人数据' }}
                />
                <div style={{ marginTop: 16, textAlign: 'right' }}>
                  <Button 
                    type="primary" 
                    icon={<PlusOutlined />} 
                    onClick={handleAddContact}
                  >
                    新增联系人
                  </Button>
                </div>
              </Spin>
            </TabPane>
          </Tabs>
        </Card>
      </Spin>

      {/* 联系人创建/编辑弹窗 */}
      <Modal
  open={contactModalVisible}
  onCancel={handleCancelContact}
  title={currentContact.id ? '编辑联系人' : '新增联系人'}
  footer={[
    <Button key="cancel" onClick={handleCancelContact}>
      取消
    </Button>,
    <Button 
      key="submit" 
      type="primary" 
      onClick={handleSaveContact}
      loading={loading}
    >
      保存
    </Button>,
  ]}
  width={600}
>
  <Form
    form={contactForm}
    layout="vertical"
    initialValues={currentContact}
  >
    <Row gutter={16}>
      <Col span={12}>
        <Form.Item
          name="name"
          label="姓名"
          rules={[{ required: true, message: '请输入姓名' }]}
        >
          <Input placeholder="请输入姓名" />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item
          name="job_title"
          label="职位"
        >
          <Input placeholder="请输入职位" />
        </Form.Item>
      </Col>
    </Row>

    <Row gutter={16}>
      <Col span={12}>
        <Form.Item
          name="phone"
          label="电话"
        >
          <Input placeholder="请输入电话" />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item
          name="email"
          label="邮箱"
          rules={[{ type: 'email', message: '请输入有效的邮箱地址' }]}
        >
          <Input placeholder="请输入邮箱" />
        </Form.Item>
      </Col>
    </Row>

    <Row gutter={16}>
      <Col span={12}>
        <Form.Item
          name="department"
          label="部门"
        >
          <Input placeholder="请输入部门" />
        </Form.Item>
      </Col>
      <Col span={12}>
        <Form.Item
          name="is_primary"
          label="主要联系人"
          valuePropName="checked"
        >
          <Checkbox>设为主要联系人</Checkbox>
        </Form.Item>
      </Col>
    </Row>
  </Form>
</Modal>
    </div>
  );
};

export default CustomerForm;
import React, { useEffect, useState } from 'react';
import {
  Card,
  Typography,
  Button,
  Space,
  Form,
  Input,
  Select,
  Checkbox,
  Divider,
  message,
  Spin,
   List, 
   Tag
} from 'antd';
import {
  EditOutlined,
  DeleteOutlined,
  CloseOutlined,
  SaveOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { contactService, customerService, opportunityService,userService } from '@/services';
// import { customerService } from '@/services/customerService'; // 引入客户服务
import { Contact, Customer, ContactDetailProps } from '@/types';
import { useContact } from '@/hooks/useContact'; // 使用新的状态管理
import OwnerField from '@/components/common/OwnerField';
import PageTransition from '@/components/common/PageTransition';


const { Title } = Typography;
const { Option } = Select;


const ContactDetail: React.FC<ContactDetailProps> = ({ contactId, mode = 'view', onClose, onSuccess, onEdit }) => {
  const navigate = useNavigate();
  const [users, setUsers] = useState<any[]>([]);
  const [contact, setContact] = useState<Contact | null>(null);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();
  const [customers, setCustomers] = useState<Customer[]>([]); // 存储客户列表
  const [customerLoading, setCustomerLoading] = useState(false);
  // 1. 在状态定义部分添加当前选中的客户ID
  // const [currentCustomerId, setCurrentCustomerId] = useState<number | undefined>(undefined); // 新增：当前选中的客户ID
  // 2. 在状态定义部分添加关联商机的状态
  const [opportunityContacts, setOpportunityContacts] = useState<any[]>([]); // 新增：联系人关联的商机列表
  const [opportunityLoading, setOpportunityLoading] = useState(false); // 新增：商机操作加载状态
  const [opportunities, setOpportunities] = useState<any[]>([]); // 新增：所有商机列表
  // 使用新的状态管理
  const { createContact, updateContact, deleteContact } = useContact();
  // 在状态定义部分添加缺失的状态变量
  const [selectedOpportunityIds, setSelectedOpportunityIds] = useState<number[]>([]); // 新增：选中的商机ID
  const [projectCategories, setProjectCategories] = useState<string[]>([]); // 新增：项目类型列表
  
  // 添加获取商机的函数
  const fetchOpportunitiesByCustomer = async (customerId: number) => {
    try {
      // 调用机会服务，根据客户ID获取相关商机
      const data = await opportunityService.getOpportunities({ customerId });
      setOpportunities(data);
    } catch (error) {
      message.error('获取项目数据失败');
    }
  };

  // 添加获取所有商机的函数
  const fetchOpportunities = async () => {
    try {
      const params: any = {};
      const customerId = form.getFieldValue('customerId');
      if (customerId) {
        params.customerId = customerId;
      }
      const data = await opportunityService.getOpportunities(params);
      setOpportunities(data);
    } catch (error) {
      message.error('获取项目列表失败');
    }
  };
  
  // 3. 在客户选择变化时，更新商机列表
  const handleCustomerChange = async (customerId: number) => {
    if (customerId) {
      // 根据客户ID获取相关商机
      await fetchOpportunitiesByCustomer(customerId);
      // 重置商机选择
      form.setFieldsValue({ opportunityId: undefined });
    } else {
      setOpportunities([]);
      form.setFieldsValue({ opportunityId: undefined });
    }
  };

  // 添加缺失的 fetchUsers 函数
  const fetchUsers = async () => {
    try {
      const data = await userService.getUsers(0, 100);
      setUsers(data);
    } catch (error) {
      message.error('获取用户数据失败');
    }
  };

  // 获取客户列表 - 移除手动映射调用
  const fetchCustomers = async () => {
    setCustomerLoading(true);
    try {
      // axios拦截器已自动处理字段映射
      const data = await customerService.getCustomers();
      
      // 直接使用已映射的数据
      // setCustomers(data.map(customer => ({
      //   value: customer.id,
      //   label: customer.customerName || customer.id, // 使用映射后的字段名
      //   ...customer
      // })));
      setCustomers(data);
    } catch (error) {
      message.error('获取客户列表失败');
    } finally {
      setCustomerLoading(false);
    }
  };

  // 根据ID查找客户名称
  const getCustomerName = (customerId?: number) => {
    if (!customerId) return '';
    const customer = customers.find(c => c.id === customerId);
    return customer ? customer.customerName : '';
  };

  //在 useEffect 中，移除对 currentCustomerId 的依赖，改为监听表单值变化
  useEffect(() => {
    // 加载客户、用户和联系人数据
    fetchCustomers();
    fetchUsers();
    // 初始获取商机数据
    fetchOpportunities();

    if (mode === 'create') {
      // 创建模式下，设置空数据
      setContact(null);
      form.resetFields();
      // 重置所有相关状态变量
      setOpportunityContacts([]);
      setSelectedOpportunityIds([]);
      setProjectCategories([]);
      fetchCustomers(); // 获取客户列表
    } else if (contactId) {
      // 查看或编辑模式下，加载联系人数据
      fetchContactDetail(contactId);
      // 新增：加载关联商机数据
      fetchOpportunitiesByContact(contactId);
    }
  }, [contactId, mode, form]);

  // 4. 添加获取关联商机的函数
  const fetchOpportunitiesByContact = async (contactId: number) => {
  try {
    setOpportunityLoading(true);
    
    // 获取所有商机
    const allOpportunities = await opportunityService.getOpportunities();
    
    // 过滤出与当前联系人关联的商机
    const relatedOpportunities = [];
    
    // 遍历所有商机，检查是否与当前联系人有关联
    for (const opportunity of allOpportunities) {
      // 获取该商机关联的联系人
      const contactIds = await opportunityService.getOpportunityContacts(opportunity.id);
      
      // 检查当前联系人是否在关联联系人列表中
      if (contactIds.some(contact => contact.id === contactId)) {
        relatedOpportunities.push({
          ...opportunity,
          isPrimary: contactIds.find(contact => contact.id === contactId)?.isPrimary || false
        });
      }
    }
    
    setOpportunityContacts(relatedOpportunities);
    // 更新项目类型列表
    updateProjectCategories();
  } catch (error) {
    message.error('获取商机数据失败');
  } finally {
    setOpportunityLoading(false);
  }
};

  // 6. 添加关联和移除商机的函数，确保使用正确的客户ID
  const associateOpportunitiesToContact = async () => {
    if (!contactId) {
      message.error('联系人ID未定义');
      return;
    }
    
    if (selectedOpportunityIds.length === 0) {
      message.warning('请选择要关联的项目');
      return;
    }
    
    try {
    setOpportunityLoading(true);
    
    // 遍历每个选中的商机ID，将当前联系人与每个商机关联
    for (const opportunityId of selectedOpportunityIds) {
      await opportunityService.associateContactsWithOpportunity(opportunityId, [contactId]);
    }
    
    message.success('项目关联成功');
    // 重新加载关联商机数据
    fetchOpportunitiesByContact(contactId);
  } catch (error) {
    message.error('项目关联失败');
  } finally {
    setOpportunityLoading(false);
  }
  };

  // 7. 更新项目类型列表
  const updateProjectCategories = () => {
    const categories = opportunityContacts
      .filter(opp => opp.projectCategory)
      .map(opp => opp.projectCategory!);
    // 去重
    const uniqueCategories = [...new Set(categories)];
    setProjectCategories(uniqueCategories);
  };

  const removeOpportunityFromContact = async (opportunityId: number) => {
    if (!contactId) {
      message.error('联系人ID未定义');
      return;
    }
    
    try {
    setOpportunityLoading(true);
    await opportunityService.removeContactFromOpportunity(opportunityId, [contactId]);
    message.success('项目移除成功');
    // 重新加载关联商机数据
    fetchOpportunitiesByContact(contactId);
  } catch (error) {
    message.error('项目移除失败');
  } finally {
    setOpportunityLoading(false);
  }
  };
  const fetchContactDetail = async (id: number) => {
    setLoading(true);
    try {
      const [data, customerData] = await Promise.all([
        contactService.getContact(id),
        customerService.getCustomers()
      ]);
      setContact(data);
      setCustomers(customerData);
      form.setFieldsValue({
        ...data,
        name: data.name
      });
      
      // 在编辑模式下，当页面加载时，根据已有的客户ID来筛选商机
      if (data.customerId) {
        await fetchOpportunitiesByCustomer(data.customerId);
      }
    } catch (error) {
      message.error('获取联系人详情失败: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      
      setLoading(true);
      
      if (mode === 'create') {
        const newContact = {
          ...values,
          // 不需要 first_name 和 last_name
        };
        // 检查是否选择了客户，如果是，则使用客户关联的创建接口
        if (newContact.customerId) {
          // 使用客户关联的创建接口
          await createContact({ ...newContact, customerId: newContact.customerId }); // 使用新的状态管理
        } else {
          // 使用直接创建接口
          await createContact(newContact); // 使用新的状态管理
        }
        message.success('联系人创建成功');
      } else if (contactId) {
        // 编辑模式下，需要处理customerId字段的更新逻辑
        // 只有当用户明确更改了客户选择时，才包含customerId字段
        const updatedContact: any = {};
        
        // 遍历所有表单值，只包含用户实际更改的字段
        Object.keys(values).forEach(key => {
          if (values[key] !== undefined && values[key] !== null) {
            // 如果是customerId字段，需要特别处理
            if (key === 'customerId') {
              updatedContact[key] = values[key];
            } else {
              updatedContact[key] = values[key];
            }
          }
        });
        await updateContact(contactId, updatedContact); // 使用新的状态管理
        message.success('联系人信息更新成功');
      }
      
      if (onSuccess) {
        onSuccess();
      } else if (onClose) {
        onClose();
      }
    } catch (error) {
      message.error((mode === 'create' ? '创建' : '更新') + '联系人失败: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!contactId) return;
    
    try {
      await deleteContact(contactId); // 使用新的状态管理
      message.success('联系人删除成功');
      if (onClose) onClose();
    } catch (error) {
      message.error('删除联系人失败: ' + (error as Error).message);
    }
  };

  return (
    <PageTransition type="jelly">
      <div>
      <div style={{ padding: '16px 24px', borderBottom: '1px solid #f0f0f0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Title level={3} style={{ margin: 0 }}>
            {mode === 'create' ? '创建联系人' : '联系人详情'}
          </Title>
          <Space>
            {mode !== 'view' && (
              <Button 
                type="primary" 
                icon={<SaveOutlined />} 
                onClick={handleSave}
                loading={loading}
              >
                保存
              </Button>
            )}
            {mode === 'view' && contactId && (
              <Button 
                type="primary" 
                icon={<EditOutlined />} 
                onClick={() => {
                  if (onEdit) {
                    onEdit();
                  } else {
                    navigate(`/crm/contacts/${contactId}/edit`);
                  }
                }}
              >
                编辑
              </Button>
            )}
            {mode === 'view' && contactId && (
              <Button 
                icon={<DeleteOutlined />} 
                danger
                onClick={handleDelete}
              >
                删除
              </Button>
            )}
            <Button 
              icon={<CloseOutlined />} 
              onClick={onClose}
            >
              关闭
            </Button>
          </Space>
        </div>
      </div>

      <Spin spinning={loading}>
        <div style={{ padding: 24 }}>
          <Card>
            <Form
      form={form}
      layout="vertical"
      disabled={mode === 'view'}
    >
      <Divider orientation="left">基本信息</Divider>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <Form.Item
          name="name"
          label="姓名"
          rules={[{ required: mode !== 'view', message: '请输入姓名' }]}
        >
          <Input placeholder="请输入姓名" />
        </Form.Item>

        {mode !== 'view' ? (
          <Form.Item
            name="customerId"
            label="客户"
            rules={[{ required: mode === 'edit', message: '请选择客户' }]}
          >
            <Select 
              placeholder="请选择客户" 
              showSearch
              loading={customerLoading}
              disabled={mode === 'create' && customers.length === 0}
              notFoundContent={customerLoading ? <Spin size="small" /> : '暂无客户数据'}
              optionFilterProp="children"
              filterOption={(input, option) =>
                (option?.label ?? '').toString().toLowerCase().includes(input.toLowerCase())
              }
              onChange={handleCustomerChange} // 添加 onChange 事件处理
            >
              {customers.map(customer => (
                <Option key={customer.id} value={customer.id} label={customer.customerName}>
                  {customer.customerName}
                </Option>
              ))}
            </Select>
          </Form.Item>
        ) : (
          <Form.Item
            label="客户"
          >
            <Input 
              value={getCustomerName(contact?.customerId)} 
              readOnly 
            />
          </Form.Item>
        )}
        <Form.Item
          name="jobTitle"
          label="职位"
        >
          <Input placeholder="请输入职位" />
        </Form.Item>

        <Form.Item
          name="department"
          label="部门"
        >
          <Input placeholder="请输入部门" />
        </Form.Item>

        <Form.Item
          name="phone"
          label="电话"
        >
          <Input placeholder="请输入电话" />
        </Form.Item>

        <Form.Item
          name="email"
          label="邮箱"
          rules={[{ type: 'email', message: '请输入有效的邮箱地址' }]}
        >
          <Input placeholder="请输入邮箱" />
        </Form.Item>

        {/* 使用统一的归属人字段组件 */}
        <Form.Item
          // name="assignedTo"
          // label="负责人"
        >
          <OwnerField
            name="assignedTo"
            label="负责人"
            required={false}
          />
        </Form.Item>
      </div>

      <Form.Item
        name="is_primary"
        label="主要联系人"
        valuePropName="checked"
      >
        <Checkbox>设为主要联系人</Checkbox>
      </Form.Item>

      {mode !== 'create' && contact?.createdAt && (
        <Form.Item
          name="createdAt"
          label="创建时间"
        >
          <Input value={new Date(contact.createdAt).toLocaleString()} readOnly />
        </Form.Item>
      )}
      
      <Form.Item
        name="notes"
        label="备注"
      >
        <Input.TextArea placeholder="请输入备注" />
      </Form.Item>
    </Form>
          </Card>
        </div>
      </Spin>


      {/* 新增：关联商机列表 - 在查看模式下显示 */}
    {mode === 'view' && contactId && (
      <>
        <Divider orientation="left">关联商机</Divider>
        <Card>
          <List
            loading={opportunityLoading}
            dataSource={opportunityContacts}
            renderItem={(opportunity) => (
              <List.Item>
                <List.Item.Meta
                  title={
                    <span>
                      {opportunity.opportunityName}
                      {opportunity.isPrimary && <Tag color="blue" style={{ marginLeft: 8 }}>主要项目</Tag>}
                    </span>
                  }
                  description={`金额: ${opportunity.amount} | 阶段: ${opportunity.opportunityStage} | 客户: ${opportunity.customerName}`}
                />
              </List.Item>
            )}
          />
        </Card>
        
        {/* 项目类型字段 */}
        <Divider orientation="left">项目类型</Divider>
        <Card>
          <div>
            {projectCategories.length > 0 ? (
              <Space wrap>
                {projectCategories.map((category, index) => (
                  <Tag key={index} color="blue">
                    {category}
                  </Tag>
                ))}
              </Space>
            ) : (
              <span style={{ color: '#999' }}>暂无项目类型</span>
            )}
          </div>
        </Card>
      </>
    )}

    {/* 新增：关联商机编辑区 - 在编辑模式下显示 */}
    {(mode === 'edit' || mode === 'create') && (
      <>
        <Divider orientation="left">关联商机</Divider>
        <Card>
          <div style={{ marginBottom: 16 }}>
            <Select
              mode="multiple"
              placeholder="选择要关联的项目"
              value={selectedOpportunityIds}
              onChange={(value) => setSelectedOpportunityIds(value as number[])}
              style={{ width: '100%' }}
              disabled={!form.getFieldValue('customerId')} // 根据表单中的客户ID判断是否禁用
              loading={opportunityLoading}
            >
              {opportunities
                .filter(opportunity => !opportunityContacts.some(oc => oc.id === opportunity.id)) // 过滤掉已关联的商机
                .map(opportunity => (
                  <Select.Option key={opportunity.id} value={opportunity.id}>
                    {opportunity.opportunityName} ({opportunity.amount})
                  </Select.Option>
                ))
              }
            </Select>
            <Button
              type="primary"
              style={{ marginLeft: 8 }}
              loading={opportunityLoading}
              disabled={!form.getFieldValue('customerId') || selectedOpportunityIds.length === 0} // 根据表单中的客户ID判断是否禁用
              onClick={() => associateOpportunitiesToContact()}
            >
              关联商机
            </Button>
          </div>
          
          <List
            loading={opportunityLoading}
            dataSource={opportunityContacts}
            renderItem={(opportunity) => (
              <List.Item
                actions={[
                  <Button 
                    type="link" 
                    danger
                    onClick={() => removeOpportunityFromContact(opportunity.id)}
                  >
                    移除
                  </Button>,
                ]}
              >
                <List.Item.Meta
                  title={
                    <span>
                      {opportunity.opportunityName}
                      {opportunity.isPrimary && <Tag color="blue" style={{ marginLeft: 8 }}>主要项目</Tag>}
                    </span>
                  }
                  description={`金额: ${opportunity.amount} | 阶段: ${opportunity.opportunityStage} | 客户: ${opportunity.customerName}`}
                />
              </List.Item>
            )}
          />
        </Card>
        
        {/* 项目类型字段 */}
        <Divider orientation="left">项目类型</Divider>
        <Card>
          <div>
            {projectCategories.length > 0 ? (
              <Space wrap>
                {projectCategories.map((category, index) => (
                  <Tag key={index} color="blue">
                    {category}
                  </Tag>
                ))}
              </Space>
            ) : (
              <span style={{ color: '#999' }}>暂无项目类型</span>
            )}
          </div>
        </Card>
      </>
    )}
      </div>
    </PageTransition>
  );
};

export default ContactDetail;
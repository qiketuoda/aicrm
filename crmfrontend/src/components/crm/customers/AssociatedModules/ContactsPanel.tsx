import React, { useState,useEffect } from 'react';
import {
  Table,
  Button,
  Space,
  Tag,
  Modal,
  Form,
  Input,
  message,
  Checkbox,
  Dropdown,
  Menu,
  Select,
  List
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  PhoneOutlined,
  MailOutlined,
  MoreOutlined,
  EyeOutlined
} from '@ant-design/icons';
import {Contact, User, Opportunity} from '@/types'
import { contactService, userService, opportunityService } from '@/services';
import { useOwnerField } from '@/hooks/useOwnerField';
import OwnerField from '@/components/common/OwnerField';


interface ContactsPanelProps {
  customerId?: number;
}

const ContactsPanel: React.FC<ContactsPanelProps> = ({ customerId }) => {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [viewingContact, setViewingContact] = useState<Contact | null>(null);
  const [form] = Form.useForm();
  const [viewModalVisible, setViewModalVisible] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [opportunityLoading, setOpportunityLoading] = useState(false);
  const [opportunityContacts, setOpportunityContacts] = useState<any[]>([]);
  const [selectedOpportunityIds, setSelectedOpportunityIds] = useState<number[]>([]);
  const [projectCategories, setProjectCategories] = useState<string[]>([]);
  const { canSeeOwner } = useOwnerField();

  useEffect(() => {
    if (customerId) {
      loadContacts();
      loadUsers();
      fetchOpportunitiesByCustomer();
    }
  }, [customerId]);

  const loadUsers = async () => {
    setUsersLoading(true);
    try {
      const data = await userService.getUsers(0, 1000);
      setUsers(data);
    } catch (error) {
      console.error('Error loading users:', error);
    } finally {
      setUsersLoading(false);
    }
  };

  const fetchOpportunitiesByCustomer = async () => {
    if (!customerId) return;
    
    setOpportunityLoading(true);
    try {
      const data = await opportunityService.getOpportunities({ customerId });
      setOpportunities(data);
    } catch (error) {
      message.error('获取项目数据失败');
      console.error('Error loading opportunities:', error);
    } finally {
      setOpportunityLoading(false);
    }
  };

  const fetchOpportunitiesByContact = async (contactId: number) => {
    if (!contactId) return;
    
    setOpportunityLoading(true);
    try {
      const data = await opportunityService.getOpportunitiesByContact(contactId);
      setOpportunityContacts(data);
      // 更新项目类型列表
      updateProjectCategories(data);
    } catch (error) {
      message.error('获取关联项目数据失败');
      console.error('Error loading contact opportunities:', error);
    } finally {
      setOpportunityLoading(false);
    }
  };

  const updateProjectCategories = (opportunities: Opportunity[]) => {
    const categories = opportunities
      .filter(opp => opp.projectCategory)
      .map(opp => opp.projectCategory!);
    // 去重
    const uniqueCategories = [...new Set(categories)];
    setProjectCategories(uniqueCategories);
  };

  const associateOpportunitiesToContact = async (contactId: number) => {
    if (!contactId || selectedOpportunityIds.length === 0) return;
    
    setOpportunityLoading(true);
    try {
      for (const opportunityId of selectedOpportunityIds) {
        await opportunityService.associateContactsWithOpportunity(opportunityId, [contactId]);
      }
      message.success('项目关联成功');
      // 重新加载关联商机数据
      fetchOpportunitiesByContact(contactId);
    } catch (error) {
      message.error('项目关联失败');
      console.error('Error associating opportunities:', error);
    } finally {
      setOpportunityLoading(false);
    }
  };

  const removeOpportunityFromContact = async (opportunityId: number, contactId: number) => {
    if (!opportunityId || !contactId) return;
    
    setOpportunityLoading(true);
    try {
      await opportunityService.removeContactFromOpportunity(opportunityId, [contactId]);
      message.success('项目移除成功');
      // 重新加载关联商机数据
      fetchOpportunitiesByContact(contactId);
    } catch (error) {
      message.error('项目移除失败');
      console.error('Error removing opportunity:', error);
    } finally {
      setOpportunityLoading(false);
    }
  };

  const getUserName = (userId?: number): string => {
    if (!userId) return '无';
    const user = users.find(u => u.id === userId);
    return user?.username || user?.fullName || `用户${userId}`;
  };

  const loadContacts = async () => {
    if (!customerId) return;
    
    setLoading(true);
    try {
      // Deleted: const response = await apiClient.get<Contact[]>(`/crm/contacts/customer/${customerId}`);
      // Deleted: setContacts(response.data);
      // TODO: 需要添加获取客户相关联系人的方法到contactService
      const data = await contactService.getContactsByCustomer(customerId as number);
      setContacts(data);
    } catch (error) {
      message.error('加载联系人数据失败');
      console.error('Error loading contacts:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingContact(null);
    form.resetFields();
    setOpportunityContacts([]);
    setSelectedOpportunityIds([]);
    setProjectCategories([]);
    setModalVisible(true);
  };

  const handleEdit = (contact: Contact) => {
    setEditingContact(contact);
    // 需要将contact数据映射为表单格式
    const formValues = {
      name: contact.name,
      jobTitle: contact.jobTitle,  // 将jobTitle映射到position表单项
      department: contact.department,
      phone: contact.phone,
      email: contact.email,
      is_primary: contact.isPrimary,  // 将isPrimary映射到is_primary表单项
    };
    form.setFieldsValue(formValues);
    // 加载关联商机数据
    fetchOpportunitiesByContact(contact.id);
    setSelectedOpportunityIds([]);
    setModalVisible(true);
  };

  const handleDelete = (id: number) => {
    Modal.confirm({
      title: '确认删除',
      content: '确定要删除这个联系人吗？',
      onOk: async () => {
        try {
          // 调用删除接口
          await contactService.deleteContact(id);
          setContacts(contacts.filter(contact => contact.id !== id));
          message.success('联系人删除成功');
        } catch (error) {
          message.error('删除联系人失败');
          console.error('Error deleting contact:', error);
        }
      }
    });
  };

  const handleView = (contact: Contact) => {
    setViewingContact(contact);
    // 加载关联商机数据
    fetchOpportunitiesByContact(contact.id);
    setViewModalVisible(true);
  };

  const handleFinish = async (values: any) => {
    try {
      let contactId: number;

      if (editingContact) {
        // 编辑联系人
        const data = await contactService.updateContact(editingContact.id, values);
        setContacts(contacts.map(contact => 
          contact.id === editingContact.id ? data : contact
        ));
        contactId = editingContact.id;
        message.success('联系人更新成功');
      } else {
        // 创建联系人
        if (!customerId) {
          throw new Error('缺少客户ID');
        }
        
        const data = await contactService.createContactForCustomer(customerId, values);
        setContacts([data, ...contacts]);
        contactId = data.id;
        message.success('联系人创建成功');
      }
      
      // 关联商机
      if (selectedOpportunityIds.length > 0) {
        await associateOpportunitiesToContact(contactId);
      }
      
      setModalVisible(false);
    } catch (error) {
      message.error(editingContact ? '更新联系人失败' : '创建联系人失败');
      console.error('Error saving contact:', error);
    }
  };

  const columns = [
    {
      title: '姓名',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record: Contact) => (
        <Space>
          {text}
          {record.isPrimary && <Tag color="blue">主要联系人</Tag>}
        </Space>
      )
    },
    {
      title: '职位',
      dataIndex: 'jobTitle',
      key: 'jobTitle',
    },
    {
      title: '部门',
      dataIndex: 'department',
      key: 'department',
    },
    {
      title: '电话',
      dataIndex: 'phone',
      key: 'phone',
      render: (phone: string) => (
        <Space>
          <PhoneOutlined />
          {phone}
        </Space>
      )
    },
    {
      title: '邮箱',
      dataIndex: 'email',
      key: 'email',
      render: (email: string) => (
        <Space>
          <MailOutlined />
          {email}
        </Space>
      )
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Contact) => {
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
          新建联系人
        </Button>
      </div>
      
      <Table
        dataSource={contacts}
        columns={columns}
        loading={loading}
        rowKey="id"
        pagination={false}
      />

      <Modal
        title={editingContact ? "编辑联系人" : "新建联系人"}
        visible={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleFinish}
        >
          <Form.Item
            name="name"
            label="姓名"
            rules={[{ required: true, message: '请输入姓名' }]}
          >
            <Input placeholder="请输入姓名" />
          </Form.Item>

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

          {canSeeOwner() && (
            <OwnerField name="assignedTo" label="负责人" required={false} />
          )}

          <Form.Item
            name="is_primary"
            label="主要联系人"
            valuePropName="checked"
          >
            <Checkbox>设为主要联系人</Checkbox>
          </Form.Item>

          {/* 关联商机 */}
          <Form.Item
            label="关联商机"
          >
            <div style={{ marginBottom: 16 }}>
              <Select
                mode="multiple"
                placeholder="选择要关联的项目"
                value={selectedOpportunityIds}
                onChange={(value) => setSelectedOpportunityIds(value as number[])}
                style={{ width: '100%' }}
                disabled={!customerId}
                loading={opportunityLoading}
              >
                {opportunities
                  .filter(opportunity => !opportunityContacts.some(oc => oc.id === opportunity.id))
                  .map(opportunity => (
                    <Select.Option key={opportunity.id} value={opportunity.id}>
                      {opportunity.opportunityName} ({opportunity.amount})
                    </Select.Option>
                  ))
                }
              </Select>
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
                      onClick={() => removeOpportunityFromContact(opportunity.id, editingContact?.id || 0)}
                    >
                      移除
                    </Button>,
                  ]}
                >
                  <List.Item.Meta
                    title={
                      <span>
                        {opportunity.opportunityName}
                      </span>
                    }
                    description={`金额: ${opportunity.amount} | 阶段: ${opportunity.opportunityStage}`}
                  />
                </List.Item>
              )}
            />
          </Form.Item>

          {/* 项目类型 */}
          <Form.Item
            label="项目类型"
          >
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
          </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                保存
              </Button>
              <Button onClick={() => setModalVisible(false)}>
                取消
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* 查看联系人详情模态框 */}
      <Modal
        title="联系人详情"
        visible={viewModalVisible}
        onCancel={() => setViewModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setViewModalVisible(false)}>
            关闭
          </Button>
        ]}
        width={600}
      >
        {viewingContact && (
            <div>
              <Space direction="vertical" style={{ width: '100%' }}>
                <div><strong>姓名:</strong> {viewingContact.name}</div>
                <div><strong>主要联系人:</strong> {viewingContact.isPrimary ? <Tag color="blue">是</Tag> : <Tag color="default">否</Tag>}</div>
                <div><strong>职位:</strong> {viewingContact.jobTitle || '无'}</div>
                <div><strong>部门:</strong> {viewingContact.department || '无'}</div>
                <div><strong>电话:</strong> {viewingContact.phone || '无'}</div>
                <div><strong>邮箱:</strong> {viewingContact.email || '无'}</div>
                {canSeeOwner() && (
                  <div><strong>负责人:</strong> {getUserName(viewingContact.assignedTo)}</div>
                )}
              </Space>
              
              {/* 关联商机 */}
              <div style={{ marginTop: 24 }}>
                <h4 style={{ marginBottom: 12 }}>关联商机</h4>
                <List
                  loading={opportunityLoading}
                  dataSource={opportunityContacts}
                  renderItem={(opportunity) => (
                    <List.Item>
                      <List.Item.Meta
                        title={
                          <span>
                            {opportunity.opportunityName}
                          </span>
                        }
                        description={`金额: ${opportunity.amount} | 阶段: ${opportunity.opportunityStage} | 项目类型: ${opportunity.projectCategory || '无'}`}
                      />
                    </List.Item>
                  )}
                />
              </div>
              
              {/* 项目类型 */}
              <div style={{ marginTop: 24 }}>
                <h4 style={{ marginBottom: 12 }}>项目类型</h4>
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
              </div>
            </div>
          )}
      </Modal>
    </div>
  );
};

export default ContactsPanel;
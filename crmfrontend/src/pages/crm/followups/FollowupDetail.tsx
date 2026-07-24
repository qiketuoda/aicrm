import React, { useEffect, useState } from 'react';
import {
  Card,
  Typography,
  Button,
  Tag,
  Space,
  Form,
  Input,
  Select,
  DatePicker,
  Radio,
  Divider,
  message,
  Spin,
  List,
  Switch
} from 'antd';
import {
  EditOutlined,
  DeleteOutlined,
  CloseOutlined,
  SaveOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { followUpService, customerService, contactService,userService } from '@/services';
import { FollowUp, FollowUpCreate, FollowUpUpdate, Customer, Contact,User } from '@/types';
import { useAppSelector } from '@/hooks/redux';
import OwnerField from '@/components/common/OwnerField';
import PageTransition from '@/components/common/PageTransition';


const { Title } = Typography;
const { Option } = Select;
const { TextArea } = Input;

interface FollowupDetailProps {
  followupId?: number;
  mode?: 'view' | 'edit' | 'create';
  onClose?: () => void;
  onSuccess?: () => void;
  onEdit?: () => void;
}

const FollowupDetail: React.FC<FollowupDetailProps> = ({ followupId, mode = 'view', onClose, onSuccess, onEdit }) => {
  const navigate = useNavigate();
  const currentUser = useAppSelector(state => state.auth.user); // 获取当前登录用户
  const [followup, setFollowup] = useState<FollowUp | null>(null);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [followupContacts, setFollowupContacts] = useState<Contact[]>([]);
  const [users, setUsers] = useState<User[]>([]); // 添加用户列表状态
  const [customerLoading, setCustomerLoading] = useState(false);
  const [contactLoading, setContactLoading] = useState(false);
  const [userLoading, setUserLoading] = useState(false); // 添加用户加载状态
  const [selectedContactIds, setSelectedContactIds] = useState<number[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [syncToWechatWork, setSyncToWechatWork] = useState(false);
  const [pushStrategy, setPushStrategy] = useState('self_and_leader');
  const [selectedPushUserIds, setSelectedPushUserIds] = useState<number[]>([]);

  // 获取客户列表
  const fetchCustomers = async () => {
    setCustomerLoading(true);
    try {
      const data = await customerService.getCustomers();
      setCustomers(data);
    } catch (error) {
      message.error('获取客户列表失败: ' + (error as Error).message);
    } finally {
      setCustomerLoading(false);
    }
  };

  // 获取联系人列表
  const fetchContacts = async () => {
    setContactLoading(true);
    try {
      const data = await contactService.getContacts();
      setContacts(data);
    } catch (error) {
      message.error('获取联系人列表失败: ' + (error as Error).message);
    } finally {
      setContactLoading(false);
    }
  };

  // 根据客户ID获取联系人列表
  const fetchContactsByCustomer = async (customerId: number) => {
    setContactLoading(true);
    try {
      const data = await contactService.getContactsByCustomer(customerId);
      setContacts(data);
    } catch (error) {
      message.error('获取联系人列表失败: ' + (error as Error).message);
    } finally {
      setContactLoading(false);
    }
  };

  // 获取跟进记录关联的联系人
  const fetchFollowupContacts = async (followupId: number) => {
    setContactLoading(true);
    try {
      const data = await followUpService.getFollowupContacts(followupId);
      setFollowupContacts(data);
    } catch (error) {
      message.error('获取跟进记录关联联系人失败');
      console.error('Error loading followup contacts:', error);
    } finally {
      setContactLoading(false);
    }
  };

  // 关联联系人到跟进记录
  const associateContactsToFollowup = async (followupId: number, contactIds: number[]) => {
    if (!followupId) {
      message.error('跟进记录ID未定义');
      return;
    }

    if (!contactIds || contactIds.length === 0) {
      message.warning('请选择要关联的联系人');
      return;
    }

    try {
      setContactLoading(true);
      await followUpService.associateContactsWithFollowup(followupId, contactIds);
      message.success('联系人关联成功');
      // 重新加载关联的联系人
      await fetchFollowupContacts(followupId);
      // 重置选择
      setSelectedContactIds([]);
    } catch (error) {
      message.error('联系人关联失败');
      console.error('Error associating contacts:', error);
    } finally {
      setContactLoading(false);
    }
  };

  // 从跟进记录移除联系人
  const removeContactFromFollowup = async (followupId: number, contactId: number) => {
    if (!followupId) {
      message.error('跟进记录ID未定义');
      return;
    }
    
    try {
      setContactLoading(true);
      await followUpService.removeContactFromFollowup(followupId, [contactId]);
      message.success('联系人移除成功');
      // 重新加载关联的联系人
      await fetchFollowupContacts(followupId);
    } catch (error) {
      message.error('联系人移除失败');
      console.error('Error removing contact:', error);
    } finally {
      setContactLoading(false);
    }
  };


  // 获取用户列表
  const fetchUsers = async () => {
    setUserLoading(true);
    try {
      const data = await userService.getUsers(0, 1000);
      setUsers(data);
    } catch (error) {
      message.error('获取用户列表失败: ' + (error as Error).message);
    } finally {
      setUserLoading(false);
    }
  };

  // 根据ID查找客户名称
  const getCustomerName = (customerId?: number) => {
    if (!customerId) return '';
    const customer = customers.find(c => c.id === customerId);
    return customer ? customer.customerName : '';
  };

  // 根据ID查找联系人名称
  const getContactName = (contactId?: number) => {
    if (!contactId) return '';
    const contact = contacts.find(c => c.id === contactId);
    return contact ? contact.name : '';
  };

  // 根据ID查找用户名称
  const getUserName = (userId?: number) => {
    if (!userId) return '';
    const user = users.find(u => u.id === userId);
    return user ? user.username : '';
  };

  useEffect(() => {
    if (mode === 'create') {
      // 创建模式下，设置空数据
      setFollowup(null);
      form.resetFields();
      // 获取客户和联系人列表
      fetchCustomers();
      fetchContacts();
      fetchUsers();
    } else if (followupId) {
      // 查看或编辑模式下，加载跟进记录数据
      setLoading(true);
      Promise.all([
        followUpService.getFollowUp(followupId),
        customerService.getCustomers(),
        contactService.getContacts(),
        userService.getUsers(0, 1000) // 获取所有用户
      ])
        .then(async ([followupData, customersData, contactsData, usersData]) => {
          setFollowup(followupData);
          setCustomers(customersData);
          setUsers(usersData);
          setSelectedCustomerId(followupData.customerId || null);
          
          // 根据客户ID获取对应的联系人列表
          if (followupData.customerId) {
            await fetchContactsByCustomer(followupData.customerId);
          } else {
            setContacts(contactsData);
          }
          
          // 恢复企微同步设置
          setSyncToWechatWork(followupData.syncToWechatWork || false);
          setPushStrategy(followupData.pushStrategy || 'self_and_leader');
          setSelectedPushUserIds(followupData.pushUserIds || []);
          
          form.setFieldsValue({
            ...followupData,
            scheduledTime: followupData.scheduledTime ? dayjs(followupData.scheduledTime) : null
          });
          // 加载关联的联系人
          if (followupId) {
            fetchFollowupContacts(followupId);
          }
        })
        .catch(error => {
          message.error('获取跟进记录详情失败: ' + error.message);
        })
        .finally(() => {
          setLoading(false);
        });
    } else {
      form.resetFields();
    }
  }, [followupId, mode, form]);

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      
      setLoading(true);
      
      // 准备提交的数据
      const submitData: any = {
        ...values,
        scheduledTime: values.scheduledTime ? values.scheduledTime.format('YYYY-MM-DD HH:mm:ss') : null,
        // 确保customerId被正确传递
        customerId: values.customerId,
        syncToWechatWork,
        pushStrategy,
        pushUserIds: selectedPushUserIds
      };
      
      let createdFollowupId: number | undefined;
      
      if (mode === 'create') {
        // 创建新记录
        const createData: any = {};
        Object.keys(submitData).forEach(key => {
          if (submitData[key] !== undefined && submitData[key] !== null) {
            createData[key] = submitData[key];
          }
        });
        
        const result = await followUpService.createFollowUp(createData);
        createdFollowupId = result.id;
        message.success('跟进记录创建成功');
      } else {
        // 更新现有记录
        const updateData: any = {};
        Object.keys(submitData).forEach(key => {
          if (submitData[key] !== undefined && submitData[key] !== null) {
            updateData[key] = submitData[key];
          }
        });
        
        // 保留原跟进人或使用当前用户
        if (!updateData.assignedTo) {
          updateData.assignedTo = followup?.assignedTo || currentUser?.id;
        }

        if (followupId) {
          await followUpService.updateFollowUp(followupId, updateData);
          message.success('跟进记录信息更新成功');
        }
      }
      
      // 关联联系人
      if (selectedContactIds.length > 0) {
        const targetFollowupId = createdFollowupId || followupId;
        if (targetFollowupId) {
          await followUpService.associateContactsWithFollowup(targetFollowupId, selectedContactIds);
        }
      }
      
      if (onSuccess) {
        onSuccess();
      } else if (onClose) {
        onClose();
      }
    } catch (error) {
      message.error((mode === 'create' ? '创建' : '更新') + '跟进记录失败: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!followupId) return;
    
    try {
      await followUpService.deleteFollowUp(followupId);
      message.success('跟进记录删除成功');
      if (onClose) onClose();
    } catch (error) {
      message.error('删除跟进记录失败: ' + (error as Error).message);
    }
  };

  // 保存企微同步设置
  const handleSaveWechatSync = async () => {
    if (!followupId) {
      message.error('跟进记录ID未定义');
      return;
    }

    try {
      setLoading(true);
      await followUpService.toggleWechatSync(
        followupId,
        syncToWechatWork,
        pushStrategy,
        selectedPushUserIds
      );
      message.success('企微同步设置保存成功');
      
      // 刷新跟进记录数据
      if (followupId) {
        const followupData = await followUpService.getFollowUp(followupId);
        setFollowup(followupData);
      }
    } catch (error) {
      message.error('保存企微同步设置失败: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  // 立即同步到企微
  const handlePushToWechat = async () => {
    if (!followupId) {
      message.error('跟进记录ID未定义');
      return;
    }

    if (!syncToWechatWork) {
      message.warning('请先开启企微同步');
      return;
    }

    try {
      setLoading(true);
      await followUpService.pushFollowupToWechat(followupId);
      message.success('同步到企微成功');
      
      // 刷新跟进记录数据
      if (followupId) {
        const followupData = await followUpService.getFollowUp(followupId);
        setFollowup(followupData);
      }
    } catch (error) {
      message.error('同步到企微失败: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const getStatusTag = (status: string) => {
    switch (status) {
      case 'planned':
        return <Tag color="blue">计划中</Tag>;
      case 'completed':
        return <Tag color="green">已完成</Tag>;
      case 'cancelled':
        return <Tag color="red">已取消</Tag>;
      default:
        return <Tag>{status}</Tag>;
    }
  };

  const getTypeTag = (type: string) => {
    switch (type) {
      case 'call':
        return <Tag>电话</Tag>;
      case 'visit':
        return <Tag>拜访</Tag>;
      case 'email':
        return <Tag>邮件</Tag>;
      case 'meeting':
        return <Tag>会议</Tag>;
      case 'other':
        return <Tag>其他</Tag>;
      default:
        return <Tag>{type}</Tag>;
    }
  };

  return (
    <div>
      <div style={{ padding: '16px 24px', borderBottom: '1px solid #f0f0f0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Title level={3} style={{ margin: 0 }}>
            {mode === 'create' ? '创建跟进记录' : '跟进记录详情'}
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
            {mode === 'view' && (
              <Button 
                type="primary" 
                icon={<EditOutlined />} 
                onClick={() => {
                  if (onEdit) {
                    onEdit();
                  } else {
                    navigate(`/crm/followups/${followup?.id}/edit`);
                  }
                }}
              >
                编辑
              </Button>
            )}
            {mode === 'view' && (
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
        <PageTransition type="jelly">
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
                  name="customerId"
                  label="客户"
                  rules={[{ required: mode !== 'view', message: '请选择客户' }]}
                >
                  <Select 
                    placeholder="请选择客户" 
                    showSearch
                    loading={customerLoading}
                    notFoundContent={customerLoading ? <Spin size="small" /> : '暂无客户数据'}
                    optionFilterProp="children"
                    filterOption={(input, option) =>
                      (option?.label ?? '').toString().toLowerCase().includes(input.toLowerCase())
                    }
                    disabled={mode === 'view'}
                    onChange={(value) => {
                      setSelectedCustomerId(value);
                      if (value) {
                        fetchContactsByCustomer(value);
                      }
                    }}
                  >
                    {customers.map(customer => (
                      <Option key={customer.id} value={customer.id} label={customer.customerName}>
                        {customer.customerName}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>

                <Form.Item
                  name="subject"
                  label="主题"
                  rules={[{ required: mode !== 'view', message: '请输入主题' }]}
                >
                  <Input placeholder="请输入主题" />
                </Form.Item>

                <Form.Item
                  name="followUpType"
                  label="跟进类型"
                  rules={[{ required: mode !== 'view', message: '请选择跟进类型' }]}
                >
                  <Select placeholder="请选择跟进类型">
                    <Option value="call">电话</Option>
                    <Option value="visit">拜访</Option>
                    <Option value="email">邮件</Option>
                    <Option value="meeting">会议</Option>
                    <Option value="other">其他</Option>
                  </Select>
                </Form.Item>

                <Form.Item
                  name="followUpStatus"
                  label="状态"
                  rules={[{ required: mode !== 'view', message: '请选择状态' }]}
                >
                  <Radio.Group>
                    <Radio value="planned">计划中</Radio>
                    <Radio value="completed">已完成</Radio>
                    <Radio value="cancelled">已取消</Radio>
                  </Radio.Group>
                </Form.Item>

                <Form.Item
                  name="scheduledTime"
                  label="跟进时间"
                >
                  <DatePicker showTime placeholder="请选择跟进时间" style={{ width: '100%' }} />
                </Form.Item>
              </div>

              <Form.Item
                name="content"
                label="跟进内容"
              >
                <TextArea rows={4} placeholder="请输入跟进内容" />
              </Form.Item>

              {/* 关联联系人 */}
              <Form.Item
                label="关联联系人"
                rules={[{ 
                  required: mode !== 'view', 
                  validator: (_, value) => {
                    if (followupContacts.length === 0 && selectedContactIds.length === 0) {
                      return Promise.reject(new Error('请至少关联一个联系人'));
                    }
                    return Promise.resolve();
                  }
                }]}
              >
                <div style={{ marginBottom: 16 }}>
                  <Select
                    mode="multiple"
                    placeholder="选择要关联的联系人"
                    style={{ width: '70%' }}
                    loading={contactLoading}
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
                      .filter(contact => !followupContacts.some(fc => fc.id === contact.id))
                      .map(contact => (
                        <Select.Option key={contact.id} value={contact.id}>
                          {contact.name} ({contact.email || '无邮箱'})
                        </Select.Option>
                      ))
                    }
                  </Select>
                  <Button
                    type="primary"
                    style={{ marginLeft: 8 }}
                    loading={contactLoading}
                    disabled={selectedContactIds.length === 0}
                    onClick={() => {
                      if (followupId) {
                        associateContactsToFollowup(followupId, selectedContactIds);
                      }
                    }}
                  >
                    关联联系人
                  </Button>
                </div>
                
                {/* 已关联的联系人 */}
                <div>
                  <h4 style={{ marginBottom: 8 }}>已关联的联系人</h4>
                  <List
                    loading={contactLoading}
                    dataSource={followupContacts}
                    renderItem={(contact) => (
                      <List.Item
                        actions={[
                          <Button 
                            type="link" 
                            danger
                            onClick={() => {
                              if (followupId) {
                                removeContactFromFollowup(followupId, contact.id);
                              }
                            }}
                          >
                            移除
                          </Button>,
                        ]}
                      >
                        <List.Item.Meta
                          title={contact.name}
                          description={`邮箱: ${contact.email} | 电话: ${contact.phone || '未填写'}`}
                        />
                      </List.Item>
                    )}
                  />
                </div>
              </Form.Item>

              {/* 使用统一的归属人字段组件 */}
              <OwnerField
                name="assignedTo"
                label="跟进人"
                required={mode !== 'view'}
              />

              {/* 企微同步设置 */}
              <Divider orientation="left">企微同步设置</Divider>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <Form.Item label="同步到企微">
                  <Switch 
                    checked={syncToWechatWork}
                    onChange={(checked) => setSyncToWechatWork(checked)}
                  />
                  <span style={{ marginLeft: 8 }}>{syncToWechatWork ? '已开启' : '已关闭'}</span>
                </Form.Item>
              </div>

              {syncToWechatWork && (
                <>
                  <Form.Item label="推送策略">
                    <Select
                      value={pushStrategy}
                      onChange={(value) => setPushStrategy(value)}
                      style={{ width: '100%' }}
                    >
                      <Option value="self_only">仅本人</Option>
                      <Option value="self_and_leader">本人+直属领导</Option>
                      <Option value="self_leader_team">本人+领导+团队</Option>
                      <Option value="custom">自定义推送</Option>
                    </Select>
                  </Form.Item>

                  {pushStrategy === 'custom' && (
                    <Form.Item label="自定义推送用户">
                      <Select
                        mode="multiple"
                        placeholder="请选择接收消息的用户"
                        style={{ width: '100%' }}
                        loading={userLoading}
                        value={selectedPushUserIds}
                        onChange={(value) => {
                          const numberValues = value ? value.map(id => Number(id)) : [];
                          setSelectedPushUserIds(numberValues);
                        }}
                        filterOption={(input, option) =>
                          (option?.children?.toString() || '').toLowerCase().includes(input.toLowerCase())
                        }
                      >
                        {users.map(user => (
                          <Select.Option key={user.id} value={user.id}>
                            {user.username} ({user.fullName || user.username})
                          </Select.Option>
                        ))}
                      </Select>
                    </Form.Item>
                  )}
                </>
              )}

              {/* 企微同步操作按钮 */}
              <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
                <Button
                  type="primary"
                  onClick={handleSaveWechatSync}
                  loading={loading}
                >
                  保存企微同步设置
                </Button>
                {syncToWechatWork && (
                  <Button
                    type="default"
                    onClick={handlePushToWechat}
                    loading={loading}
                  >
                    立即同步到企微
                  </Button>
                )}
              </div>
            </Form>
            {/* 在编辑/创建模式下不显示此区域 */}
            {mode === 'view' && followup && (
              <div style={{ marginTop: 24 }}>
                <Divider orientation="left">详细信息</Divider>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <div>
                    <Typography.Text strong>客户:</Typography.Text>
                    <div style={{ marginTop: 4 }}>
                      {getCustomerName(followup.customerId)}
                    </div>
                  </div>
                  
                  <div style={{ gridColumn: '1 / -1' }}>
                    <Typography.Text strong>关联联系人:</Typography.Text>
                    <div style={{ marginTop: 4 }}>
                      {followupContacts.length > 0 ? (
                        <div>
                          {followupContacts.map(contact => (
                            <div key={contact.id} style={{ marginBottom: 4 }}>
                              {contact.name} (邮箱: {contact.email || '未填写'} | 电话: {contact.phone || '未填写'})
                            </div>
                          ))}
                        </div>
                      ) : (
                        '无关联联系人'
                      )}
                    </div>
                  </div>
                  
                  <div>
                    <Typography.Text strong>跟进类型:</Typography.Text>
                    <div style={{ marginTop: 4 }}>{getTypeTag(followup.followUpType)}</div>
                  </div>
                  
                  <div>
                    <Typography.Text strong>状态:</Typography.Text>
                    <div style={{ marginTop: 4 }}>{getStatusTag(followup.followUpStatus)}</div>
                  </div>
                  
                  <div>
                    <Typography.Text strong>创建时间:</Typography.Text>
                    <div style={{ marginTop: 4 }}>
                      {followup.createdAt ? new Date(followup.createdAt).toLocaleString() : ''}
                    </div>
                  </div>
                  
                  <div>
                    <Typography.Text strong>跟进时间:</Typography.Text>
                    <div style={{ marginTop: 4 }}>
                      {followup.scheduledTime ? new Date(followup.scheduledTime).toLocaleString() : '未设定'}
                    </div>
                  </div>
                  
                  {followup.completedTime && (
                    <div>
                      <Typography.Text strong>完成时间:</Typography.Text>
                      <div style={{ marginTop: 4 }}>
                        {new Date(followup.completedTime).toLocaleString()}
                      </div>
                    </div>
                  )}

                  <div>
                    <Typography.Text strong>跟进人:</Typography.Text>
                    <div style={{ marginTop: 4 }}>
                      {getUserName(followup.assignedTo)}
                    </div>
                  </div>

                  <div>
                    <Typography.Text strong>同步企微:</Typography.Text>
                    <div style={{ marginTop: 4 }}>
                      {followup.syncToWechatWork ? (
                        <Tag color={followup.syncStatus === 'success' ? 'green' : followup.syncStatus === 'failed' ? 'red' : 'blue'}>
                          {followup.syncStatus === 'success' ? '已同步' : followup.syncStatus === 'failed' ? '同步失败' : '待同步'}
                        </Tag>
                      ) : (
                        <Tag color="default">未开启</Tag>
                      )}
                    </div>
                  </div>

                  {followup.syncToWechatWork && (
                    <div style={{ gridColumn: '1 / -1' }}>
                      <Typography.Text strong>推送策略:</Typography.Text>
                      <div style={{ marginTop: 4 }}>
                        {followup.pushStrategy === 'self_only' && '仅本人'}
                        {followup.pushStrategy === 'self_and_leader' && '本人+直属领导'}
                        {followup.pushStrategy === 'self_leader_team' && '本人+领导+团队'}
                        {followup.pushStrategy === 'custom' && '自定义推送'}
                        {!followup.pushStrategy && '-'}
                      </div>
                    </div>
                  )}

                  {followup.syncToWechatWork && followup.lastSyncedAt && (
                    <div>
                      <Typography.Text strong>最后同步时间:</Typography.Text>
                      <div style={{ marginTop: 4 }}>
                        {new Date(followup.lastSyncedAt).toLocaleString()}
                      </div>
                    </div>
                  )}

                  {followup.syncToWechatWork && followup.syncErrorMessage && (
                    <div style={{ gridColumn: '1 / -1' }}>
                      <Typography.Text strong>同步错误:</Typography.Text>
                      <div style={{ marginTop: 4, color: '#ff4d4f' }}>
                        {followup.syncErrorMessage}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
            </Card>
          </div>
        </PageTransition>
      </Spin>
    </div>
  );
};

export default FollowupDetail;










// import React, { useEffect, useState } from 'react';
// import {
//   Card,
//   Typography,
//   Button,
//   Tag,
//   Space,
//   Form,
//   Input,
//   Select,
//   DatePicker,
//   Radio,
//   Divider,
//   message,
//   Spin
// } from 'antd';
// import {
//   EditOutlined,
//   DeleteOutlined,
//   CloseOutlined,
//   SaveOutlined
// } from '@ant-design/icons';
// import { useNavigate } from 'react-router-dom';
// import dayjs from 'dayjs'; // 添加dayjs导入

// const { Title } = Typography;
// const { Option } = Select;
// const { TextArea } = Input;

// // 跟进记录数据类型
// interface Followup {
//   id: number;
//   customer_id?: number;
//   customer_name?: string;
//   contact_id?: number;
//   contact_name?: string;
//   title: string;
//   content?: string;
//   type: 'call' | 'visit' | 'email' | 'meeting' | 'other';
//   status: 'planned' | 'completed' | 'cancelled';
//   scheduled_at: string; // 修改为字符串类型
//   creator?: string;
//   created_at?: string;
// }

// interface FollowupDetailProps {
//   followupId?: number;
//   mode?: 'view' | 'edit' | 'create';
//   onClose?: () => void;
//   onSuccess?: () => void;
// }

// const FollowupDetail: React.FC<FollowupDetailProps> = ({ followupId, mode = 'view', onClose, onSuccess }) => {
//   const navigate = useNavigate();
//   const [followup, setFollowup] = useState<Followup | null>(null);
//   const [loading, setLoading] = useState(false);
//   const [form] = Form.useForm();

//   useEffect(() => {
//     if (mode === 'create') {
//       // 创建模式下，设置空数据
//       setFollowup(null);
//       form.resetFields();
//     } else if (followupId) {
//       // 查看或编辑模式下，加载跟进记录数据
//       setLoading(true);
//       // 模拟获取跟进记录详情
//       setTimeout(() => {
//         const mockFollowup: Followup = {
//           id: followupId,
//           customer_name: followupId === 1 ? '阿里巴巴集团' : followupId === 2 ? '腾讯科技' : '字节跳动',
//           customer_id: followupId,
//           contact_name: followupId === 1 ? '张三' : followupId === 2 ? '李四' : '王五',
//           contact_id: followupId,
//           title: followupId === 1 ? '电话沟通产品需求' : followupId === 2 ? '现场拜访' : '合同条款确认',
//           content: '详细沟通了产品需求，客户对功能比较满意，希望尽快看到演示版本',
//           type: followupId === 1 ? 'call' : followupId === 2 ? 'visit' : 'meeting',
//           status: followupId === 1 ? 'completed' : followupId === 2 ? 'planned' : 'cancelled',
//           scheduled_at: '2023-06-15 10:00', // 保持字符串格式
//           creator: '销售经理',
//           created_at: '2023-06-15'
//         };
//         setFollowup(mockFollowup);
//         // 使用dayjs处理日期
//         form.setFieldsValue({
//           ...mockFollowup,
//           scheduled_at: mockFollowup.scheduled_at ? dayjs(mockFollowup.scheduled_at) : null
//         });
//         setLoading(false);
//       }, 500);
//     } else {
//       form.resetFields();
//     }
//   }, [followupId, mode, form]);

//   const handleSave = async () => {
//     try {
//       const values = await form.validateFields();
//       // 处理日期格式
//       const submitData = {
//         ...values,
//         scheduled_at: values.scheduled_at ? values.scheduled_at.format('YYYY-MM-DD HH:mm') : null
//       };
//       // 模拟保存操作
//       setLoading(true);
//       setTimeout(() => {
//         setLoading(false);
//         message.success(mode === 'create' ? '跟进记录创建成功' : '跟进记录信息更新成功');
//         if (onSuccess) {
//           onSuccess();
//         } else if (onClose) {
//           onClose();
//         }
//       }, 500);
//     } catch (error) {
//       message.error('请检查表单字段');
//     }
//   };

//   const handleDelete = () => {
//     // 模拟删除操作
//     message.success('跟进记录删除成功');
//     if (onClose) onClose();
//   };

//   const getStatusTag = (status: string) => {
//     switch (status) {
//       case 'planned':
//         return <Tag color="blue">计划中</Tag>;
//       case 'completed':
//         return <Tag color="green">已完成</Tag>;
//       case 'cancelled':
//         return <Tag color="red">已取消</Tag>;
//       default:
//         return <Tag>{status}</Tag>;
//     }
//   };

//   const getTypeTag = (type: string) => {
//     switch (type) {
//       case 'call':
//         return <Tag>电话</Tag>;
//       case 'visit':
//         return <Tag>拜访</Tag>;
//       case 'email':
//         return <Tag>邮件</Tag>;
//       case 'meeting':
//         return <Tag>会议</Tag>;
//       case 'other':
//         return <Tag>其他</Tag>;
//       default:
//         return <Tag>{type}</Tag>;
//     }
//   };

//   return (
//     <div>
//       <div style={{ padding: '16px 24px', borderBottom: '1px solid #f0f0f0' }}>
//         <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
//           <Title level={3} style={{ margin: 0 }}>
//             {mode === 'create' ? '创建跟进记录' : '跟进记录详情'}
//           </Title>
//           <Space>
//             {mode !== 'view' && (
//               <Button 
//                 type="primary" 
//                 icon={<SaveOutlined />} 
//                 onClick={handleSave}
//                 loading={loading}
//               >
//                 保存
//               </Button>
//             )}
//             {mode === 'view' && (
//               <Button 
//                 type="primary" 
//                 icon={<EditOutlined />} 
//                 onClick={() => navigate(`/crm/followups/${followup?.id}/edit`)}
//               >
//                 编辑
//               </Button>
//             )}
//             {mode === 'view' && (
//               <Button 
//                 icon={<DeleteOutlined />} 
//                 danger
//                 onClick={handleDelete}
//               >
//                 删除
//               </Button>
//             )}
//             <Button 
//               icon={<CloseOutlined />} 
//               onClick={onClose}
//             >
//               关闭
//             </Button>
//           </Space>
//         </div>
//       </div>

//       <Spin spinning={loading}>
//         <div style={{ padding: 24 }}>
//           <Card>
//             <Form
//               form={form}
//               layout="vertical"
//               disabled={mode === 'view'}
//             >
//               <Divider orientation="left">基本信息</Divider>
//               <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
//                 <Form.Item
//                   name="customer_name"
//                   label="客户"
//                   rules={[{ required: mode !== 'view', message: '请选择客户' }]}
//                 >
//                   <Select 
//                     placeholder="请选择客户" 
//                     showSearch
//                     disabled={mode === 'create'}
//                   >
//                     <Option value="1">阿里巴巴集团</Option>
//                     <Option value="2">腾讯科技</Option>
//                     <Option value="3">字节跳动</Option>
//                   </Select>
//                 </Form.Item>

//                 <Form.Item
//                   name="contact_name"
//                   label="联系人"
//                 >
//                   <Select 
//                     placeholder="请选择联系人" 
//                     showSearch
//                     disabled={mode === 'create'}
//                   >
//                     <Option value="1">张三</Option>
//                     <Option value="2">李四</Option>
//                     <Option value="3">王五</Option>
//                   </Select>
//                 </Form.Item>

//                 <Form.Item
//                   name="title"
//                   label="主题"
//                   rules={[{ required: mode !== 'view', message: '请输入主题' }]}
//                 >
//                   <Input placeholder="请输入主题" />
//                 </Form.Item>

//                 <Form.Item
//                   name="type"
//                   label="跟进类型"
//                   rules={[{ required: mode !== 'view', message: '请选择跟进类型' }]}
//                 >
//                   <Select placeholder="请选择跟进类型">
//                     <Option value="call">电话</Option>
//                     <Option value="visit">拜访</Option>
//                     <Option value="email">邮件</Option>
//                     <Option value="meeting">会议</Option>
//                     <Option value="other">其他</Option>
//                   </Select>
//                 </Form.Item>

//                 <Form.Item
//                   name="status"
//                   label="状态"
//                   rules={[{ required: mode !== 'view', message: '请选择状态' }]}
//                 >
//                   <Radio.Group>
//                     <Radio value="planned">计划中</Radio>
//                     <Radio value="completed">已完成</Radio>
//                     <Radio value="cancelled">已取消</Radio>
//                   </Radio.Group>
//                 </Form.Item>

//                 <Form.Item
//                   name="scheduled_at"
//                   label="计划时间"
//                   rules={[{ required: mode !== 'view', message: '请选择计划时间' }]}
//                 >
//                   <DatePicker showTime placeholder="请选择计划时间" style={{ width: '100%' }} />
//                 </Form.Item>
//               </div>

//               <Form.Item
//                 name="content"
//                 label="跟进内容"
//               >
//                 <TextArea rows={4} placeholder="请输入跟进内容" />
//               </Form.Item>
//             </Form>
//           </Card>
//         </div>
//       </Spin>
//     </div>
//   );
// };

// export default FollowupDetail;
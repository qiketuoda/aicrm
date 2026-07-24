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
  DatePicker,
  message,
  List,
  Dropdown,
  Menu,
  Switch,
  Divider
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  CalendarOutlined,
  UserOutlined,
  MailOutlined,
  PhoneOutlined,
  MoreOutlined,
  EyeOutlined
} from '@ant-design/icons';
import { FollowUp,Contact,User } from '@/types';
import { followUpService,contactService } from '@/services';
import { useOwnerField } from '@/hooks/useOwnerField';
import OwnerField from '@/components/common/OwnerField';
import apiClient from '@/services/api';

const { Option } = Select;
const { TextArea } = Input;

interface FollowupsPanelProps {
  customerId?: number;
  valueFormat?: string;
}

const FollowupsPanel: React.FC<FollowupsPanelProps> = ({ customerId, valueFormat = 'YYYY-MM-DD HH:mm:ss' }) => {
  const [followups, setFollowups] = useState<any[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [followupContacts, setFollowupContacts] = useState<Contact[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [contactsLoading, setContactsLoading] = useState(false);
  const [usersLoading, setUsersLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingFollowup, setEditingFollowup] = useState<any | null>(null);
  const [viewingFollowup, setViewingFollowup] = useState<any | null>(null);
  const [selectedContactIds, setSelectedContactIds] = useState<number[]>([]);
  const [syncToWechatWork, setSyncToWechatWork] = useState(false);
  const [pushStrategy, setPushStrategy] = useState('self_and_leader');
  const [selectedPushUserIds, setSelectedPushUserIds] = useState<number[]>([]);
  const [form] = Form.useForm();
  const [viewModalVisible, setViewModalVisible] = useState(false);
  const { canSeeOwner } = useOwnerField();


  useEffect(() => {
  if (customerId) {
    // 先加载联系人，再加载跟进记录
    const initData = async () => {
      await loadContacts();
      await loadFollowups();
    };
    initData();
  }
  // 加载用户列表
  fetchUsers();
}, [customerId]);

  const loadContacts = async () => {
  if (!customerId) return [];
  
  setContactsLoading(true);
  try {
    console.log('开始加载联系人，客户 ID:', customerId);
    // 直接使用 getContactsByCustomer 方法获取指定客户的联系人
    const customerContacts = await contactService.getContactsByCustomer(customerId);
    console.log('获取到的客户联系人:', customerContacts);
    setContacts(customerContacts);
    // 返回获取到的联系人数据
    return customerContacts;
  } catch (error) {
    message.error('加载联系人失败');
    console.error('Error loading contacts:', error);
    // 出错时设置为空数组，避免后续操作出错
    setContacts([]);
    return [];
  } finally {
    setContactsLoading(false);
  }
};

const loadFollowups = async () => {
  if (!customerId) return;
  
  setLoading(true);
  try {
    console.log('开始加载跟进记录，客户 ID:', customerId);
    
    // 确保联系人已加载
    let currentContacts = contacts;
    if (currentContacts.length === 0) {
      console.log('联系人列表为空，开始加载联系人');
      currentContacts = await loadContacts();
      console.log('联系人加载完成，获取到的联系人:', currentContacts);
    }
    
    const data = await followUpService.getFollowUps();
    // 同时检查 customerId 和 customer_id 字段进行过滤
    const customerFollowups = data.filter((f: any) => {
      return Number(f.customerId) === Number(customerId) || Number(f.customer_id) === Number(customerId);
    });
    
    console.log('加载到的跟进记录:', customerFollowups);
    
    // 处理字段映射，确保前端使用的字段名正确
    const processedFollowups = customerFollowups.map((followup: any) => {
      // 处理日期值，确保格式一致
      const formatDateDisplay = (dateString: string | null) => {
        if (!dateString) return null;
        try {
          const date = new Date(dateString);
          return date.toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
          });
        } catch (error) {
          return dateString;
        }
      };
      
      return {
        ...followup,
        customerId: followup.customerId || followup.customer_id,
        leadId: followup.leadId || followup.lead_id,
        opportunityId: followup.opportunityId || followup.opportunity_id,
        assignedTo: followup.assignedTo || followup.assigned_to,
        followUpType: followup.followUpType || followup.follow_up_type,
        followUpStatus: followup.followUpStatus || followup.follow_up_status,
        scheduledTime: formatDateDisplay(followup.scheduledTime || followup.scheduled_time),
        completedTime: formatDateDisplay(followup.completedTime || followup.completed_time),
        createdAt: formatDateDisplay(followup.createdAt || followup.created_at),
        updatedAt: formatDateDisplay(followup.updatedAt || followup.updated_at),
        extraData: followup.extraData || followup.extra_data
      };
    });
    
    console.log('处理后的跟进记录:', processedFollowups);
    setFollowups(processedFollowups);
  } catch (error) {
    message.error('加载跟进记录失败');
    console.error('Error loading followups:', error);
  } finally {
    setLoading(false);
  }
};

  // 获取用户列表的函数
  const fetchUsers = async () => {
    try {
      setUsersLoading(true);
      const response = await apiClient.get<User[]>('/crm/users');
      setUsers(response.data);
    } catch (error) {
      console.error('获取用户数据失败:', error);
    } finally {
      setUsersLoading(false);
    }
  };

  // 获取用户名的辅助函数
  const getUserName = (userId?: number): string => {
    if (!userId) return '无';
    const user = users.find(u => u.id === userId);
    return user?.username || user?.fullName || `用户${userId}`;
  };

  const handleCreate = () => {
    setEditingFollowup(null);
    form.resetFields();
    setSyncToWechatWork(false);
    setPushStrategy('self_and_leader');
    setSelectedPushUserIds([]);
    setModalVisible(true);
  };

  const handleEdit = async (followup: any) => {
  try {
    console.log('开始编辑跟进记录:', followup.id);
    setEditingFollowup(followup);
    
    // 加载联系人列表
    if (customerId && contacts.length === 0) {
      await loadContacts();
    }
    
    // 加载跟进记录关联的联系人
    if (followup.id) {
      await fetchFollowupContacts(followup.id);
    }
    
    // 只设置必要的字段，避免日期类型错误
    const formValues: any = {
      subject: followup.subject || '',
      content: followup.content || '',
      followUpType: followup.followUpType || followup.follow_up_type,
      followUpStatus: followup.followUpStatus || followup.follow_up_status
    };
    
    // 恢复企微同步设置
    setSyncToWechatWork(followup.syncToWechatWork || false);
    setPushStrategy(followup.pushStrategy || 'self_and_leader');
    setSelectedPushUserIds(followup.pushUserIds || []);
    
    console.log('设置表单值:', formValues);
    form.setFieldsValue(formValues);
    setSelectedContactIds([]);
    setModalVisible(true);
    console.log('模态框已打开');
  } catch (error) {
    console.error('编辑跟进记录失败:', error);
    message.error('编辑操作失败');
    // 确保即使出错也不会导致跳转
  }
};

 const handleFinish = async (values: any) => {
  try {
    if (editingFollowup) {
      // 编辑跟进记录
      const data = await followUpService.updateFollowUp(editingFollowup.id, {
        ...values,
        customerId: customerId,
        syncToWechatWork,
        pushStrategy,
        pushUserIds: selectedPushUserIds
      });

      // 处理字段映射
      const updatedFollowup = {
        ...data,
        createdAt: data.createdAt ,
        updatedAt: data.updatedAt ,
        extraData: data.extraData ,
        syncToWechatWork,
        pushStrategy,
        pushUserIds: selectedPushUserIds
      };

      // 关联联系人
      if (selectedContactIds.length > 0) {
        await associateContactsToFollowup(editingFollowup.id, selectedContactIds);
      }

      setFollowups(followups.map(followup => 
        followup.id === editingFollowup.id ? updatedFollowup : followup
      ));
      message.success('跟进记录更新成功');
    } else {
      // 创建跟进记录
      if (!customerId) {
        throw new Error('缺少客户ID');
      }
      
      const data = await followUpService.createFollowUp({
        ...values,
        customerId: customerId,
        syncToWechatWork,
        pushStrategy,
        pushUserIds: selectedPushUserIds
      });
      
      // 处理字段映射
      const newFollowup = {
        ...data,
        createdAt: data.createdAt ,
        updatedAt: data.updatedAt ,
        extraData: data.extraData ,
        syncToWechatWork,
        pushStrategy,
        pushUserIds: selectedPushUserIds
      };
      
      // 关联联系人
      if (selectedContactIds.length > 0) {
        await associateContactsToFollowup(data.id, selectedContactIds);
      }
      
      setFollowups([newFollowup, ...followups]);
      message.success('跟进记录创建成功');
    }
    setModalVisible(false);
  } catch (error) {
    message.error('操作失败');
    console.error('Error saving followup:', error);
  }
};

  const handleDelete = async (id: number) => {
  Modal.confirm({
    title: '确认删除',
    content: '确定要删除这个跟进记录吗？',
    onOk: async () => {
      try {
        await followUpService.deleteFollowUp(id);
        setFollowups(followups.filter(followup => followup.id !== id));
        message.success('跟进记录删除成功');
      } catch (error) {
        message.error('删除跟进记录失败');
        console.error('Error deleting followup:', error);
      }
    }
  });
};

const handleView = (followup: any) => {
  setViewingFollowup(followup);
  setViewModalVisible(true);
};

  const getTypeTag = (type: string) => {
    switch (type) {
      case 'call':
        return <Tag icon={<PhoneOutlined />} color="blue">电话</Tag>;
      case 'visit':
        return <Tag icon={<UserOutlined />} color="green">拜访</Tag>;
      case 'email':
        return <Tag icon={<MailOutlined />} color="orange">邮件</Tag>;
      case 'meeting':
        return <Tag icon={<CalendarOutlined />} color="purple">会议</Tag>;
      default:
        return <Tag color="default">其他</Tag>;
    }
  };

  const getStatusTag = (status: string) => {
    switch (status) {
      case 'planned':
        return <Tag color="orange">计划中</Tag>;
      case 'completed':
        return <Tag color="green">已完成</Tag>;
      case 'cancelled':
        return <Tag color="red">已取消</Tag>;
      default:
        return <Tag color="default">未知</Tag>;
    }
  };

  const columns = [
    {
      title: '主题',
      dataIndex: 'subject',
      key: 'subject',
    },
    {
      title: '类型',
      dataIndex: 'followUpType',
      key: 'followUpType',
      render: (type: string) => getTypeTag(type),
    },
    {
      title: '状态',
      dataIndex: 'followUpStatus',
      key: 'followUpStatus',
      render: (status: string) => getStatusTag(status),
    },
    {
      title: '跟进时间',
      dataIndex: 'scheduledTime',
      key: 'scheduledTime',
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: FollowUp) => {
        const menu = (
          <Menu>
            <Menu.Item key="view" onClick={async (e) => {
              e.domEvent.stopPropagation();
              handleView(record);
            }}>
              <Space>
                <EyeOutlined />
                <span>查看</span>
              </Space>
            </Menu.Item>
            <Menu.Item key="edit" onClick={async (e) => {
              e.domEvent.stopPropagation();
              e.domEvent.preventDefault();
              await handleEdit(record);
            }}>
              <Space>
                <EditOutlined />
                <span>编辑</span>
              </Space>
            </Menu.Item>
            <Menu.Item key="delete" onClick={async (e) => {
              e.domEvent.stopPropagation();
              await handleDelete(record.id);
            }} danger>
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

  // 获取跟进记录关联的联系人
  const fetchFollowupContacts = async (followupId: number) => {
    try {
      setContactsLoading(true);
      const data = await followUpService.getFollowupContacts(followupId);
      setFollowupContacts(data);
    } catch (error) {
      message.error('获取跟进记录关联联系人失败');
      console.error('Error loading followup contacts:', error);
    } finally {
      setContactsLoading(false);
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
      setContactsLoading(true);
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
      setContactsLoading(false);
    }
  };

  // 从跟进记录移除联系人
  const removeContactFromFollowup = async (followupId: number, contactId: number) => {
    if (!followupId) {
      message.error('跟进记录ID未定义');
      return;
    }
    
    try {
      setContactsLoading(true);
      await followUpService.removeContactFromFollowup(followupId, [contactId]);
      message.success('联系人移除成功');
      // 重新加载关联的联系人
      await fetchFollowupContacts(followupId);
    } catch (error) {
      message.error('联系人移除失败');
      console.error('Error removing contact:', error);
    } finally {
      setContactsLoading(false);
    }
  };

  // 保存企微同步设置
  const handleSaveWechatSync = async (followupId: number) => {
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
      
      // 刷新跟进记录列表
      await loadFollowups();
      
      // 如果正在查看，也更新查看的记录
      if (viewingFollowup && viewingFollowup.id === followupId) {
        const followupData = await followUpService.getFollowUp(followupId);
        setViewingFollowup(followupData);
      }
    } catch (error) {
      message.error('保存企微同步设置失败: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  // 立即同步到企微
  const handlePushToWechat = async (followupId: number) => {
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
      
      // 刷新跟进记录列表
      await loadFollowups();
    } catch (error) {
      message.error('同步到企微失败: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 16, textAlign: 'right' }}>
        <Button 
          type="primary" 
          icon={<PlusOutlined />} 
          onClick={handleCreate}
        >
          新建跟进记录
        </Button>
      </div>

      <Table
        columns={columns}
        dataSource={followups}
        loading={loading}
        rowKey="id"
        pagination={{ pageSize: 10 }}
      />

      <Modal
        title={editingFollowup ? "编辑跟进记录" : "新建跟进记录"}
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
            name="subject"
            label="主题"
            rules={[{ required: true, message: '请输入主题' }]}
          >
            <Input placeholder="请输入跟进主题" />
          </Form.Item>

          <Form.Item
            name="followUpType"
            label="跟进类型"
            rules={[{ required: true, message: '请选择跟进类型' }]}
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
            rules={[{ required: true, message: '请选择状态' }]}
          >
            <Select placeholder="请选择状态">
              <Option value="planned">计划中</Option>
              <Option value="completed">已完成</Option>
              <Option value="cancelled">已取消</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="scheduledTime"
            label="跟进时间"
            rules={[{ required: true, message: '请选择跟进时间' }]}
          >
            <DatePicker showTime style={{ width: '100%' }}
            format="YYYY-MM-DD HH:mm:ss"
            placeholder="请选择跟进时间"
            />
          </Form.Item>

          {canSeeOwner() && (
            <OwnerField name="assignedTo" label="负责人" required={false} />
          )}

          <Form.Item
            label="创建时间"
          >
            <Input 
              value={editingFollowup?.created_at || ''} 
              readOnly 
              disabled 
            />
          </Form.Item>

          <Form.Item
            name="content"
            label="内容"
          >
            <TextArea rows={4} placeholder="请输入跟进内容" />
          </Form.Item>

          <Divider orientation="left">同步到企微</Divider>
          
          <Form.Item label="同步到企业微信">
            <Space>
              <Switch
                checked={syncToWechatWork}
                onChange={(checked) => setSyncToWechatWork(checked)}
              />
              <span>{syncToWechatWork ? '已开启' : '已关闭'}</span>
            </Space>
          </Form.Item>

          {syncToWechatWork && (
            <>
              <Form.Item label="推送策略">
                <Select
                  value={pushStrategy}
                  onChange={(value) => setPushStrategy(value)}
                  style={{ width: '100%' }}
                >
                  <Option value="self_only">仅本人</Option>
                  <Option value="self_and_leader">本人 + 团队领导</Option>
                  <Option value="self_leader_team">本人 + 团队领导 + 整个团队</Option>
                  <Option value="custom">自定义选择</Option>
                </Select>
              </Form.Item>

              {pushStrategy === 'custom' && (
                <Form.Item label="选择接收人">
                  <Select
                    mode="multiple"
                    placeholder="请选择接收消息的用户"
                    style={{ width: '100%' }}
                    loading={usersLoading}
                    value={selectedPushUserIds}
                    onChange={(value) => {
                      const numberValues = value ? value.map(id => Number(id)) : [];
                      setSelectedPushUserIds(numberValues);
                    }}
                  >
                    {users.map(user => (
                      <Select.Option key={user.id} value={user.id}>
                        {user.username} ({user.email || '无邮箱'})
                      </Select.Option>
                    ))}
                  </Select>
                </Form.Item>
              )}
            </>
          )}

          {/* 企微同步操作按钮 */}
          {editingFollowup && (
            <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
              <Button
                type="primary"
                onClick={() => handleSaveWechatSync(editingFollowup.id)}
                loading={loading}
              >
                保存企微同步设置
              </Button>
              {syncToWechatWork && (
                <Button
                  type="default"
                  onClick={() => handlePushToWechat(editingFollowup.id)}
                  loading={loading}
                >
                  立即同步到企微
                </Button>
              )}
            </div>
          )}

          {/* 关联联系人 */}
          <Form.Item
            label="关联联系人"
            rules={[{ 
              required: true, 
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
                loading={contactsLoading}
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
                loading={contactsLoading}
                disabled={selectedContactIds.length === 0}
                onClick={() => {
                  if (editingFollowup) {
                    associateContactsToFollowup(editingFollowup.id, selectedContactIds);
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
                loading={contactsLoading}
                dataSource={followupContacts}
                renderItem={(contact) => (
                  <List.Item
                    actions={[
                      <Button 
                        type="link" 
                        danger
                        onClick={() => {
                          if (editingFollowup) {
                            removeContactFromFollowup(editingFollowup.id, contact.id);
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

          
        </Form>
      </Modal>

      {/* 查看跟进记录详情模态框 */}
      <Modal
        title="跟进记录详情"
        visible={viewModalVisible}
        onCancel={() => setViewModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setViewModalVisible(false)}>
            关闭
          </Button>
        ]}
        width={600}
      >
        {viewingFollowup && (
            <div>
              <Space direction="vertical" style={{ width: '100%' }}>
                <div><strong>主题:</strong> {viewingFollowup.subject}</div>
                <div><strong>类型:</strong> {getTypeTag(viewingFollowup.followUpType || viewingFollowup.follow_up_type)}</div>
                <div><strong>状态:</strong> {getStatusTag(viewingFollowup.followUpStatus || viewingFollowup.follow_up_status)}</div>
                <div><strong>跟进时间:</strong> {viewingFollowup.scheduledTime || '无'}</div>
                <div><strong>创建时间:</strong> {(() => {
                  const dateStr = viewingFollowup.createdAt || viewingFollowup.created_at;
                  if (!dateStr) return '无';
                  try {
                    const date = new Date(dateStr);
                    return date.toLocaleString('zh-CN', {
                      year: 'numeric',
                      month: '2-digit',
                      day: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit'
                    });
                  } catch {
                    return dateStr;
                  }
                })()}</div>
                {canSeeOwner() && (
                  <div><strong>负责人:</strong> {getUserName(viewingFollowup.assignedTo)}</div>
                )}
                <div><strong>内容:</strong> {viewingFollowup.content || '无'}</div>
                <div><strong>关联联系人:</strong> {followupContacts.length > 0 ? (
                  <List
                    dataSource={followupContacts}
                    renderItem={(contact) => (
                      <List.Item>
                        <List.Item.Meta
                          title={contact.name}
                          description={`邮箱: ${contact.email} | 电话: ${contact.phone || '未填写'}`}
                        />
                      </List.Item>
                    )}
                  />
                ) : '无'}</div>
                
                <Divider orientation="left">企微同步设置</Divider>
                <div>
                  <div style={{ marginBottom: 12 }}>
                    <Space>
                      <strong>同步到企业微信:</strong>
                      <Switch
                        checked={viewingFollowup.syncToWechatWork || syncToWechatWork}
                        onChange={(checked) => {
                          setSyncToWechatWork(checked);
                        }}
                      />
                      <span>{(viewingFollowup.syncToWechatWork || syncToWechatWork) ? '已开启' : '已关闭'}</span>
                    </Space>
                  </div>
                  
                  {(viewingFollowup.syncToWechatWork || syncToWechatWork) && (
                    <>
                      <div style={{ marginBottom: 12 }}>
                        <strong>推送策略:</strong>
                        <Select
                          value={viewingFollowup.pushStrategy || pushStrategy}
                          onChange={(value) => setPushStrategy(value)}
                          style={{ width: '100%', marginTop: 8 }}
                        >
                          <Option value="self_only">仅本人</Option>
                          <Option value="self_and_leader">本人 + 团队领导</Option>
                          <Option value="self_leader_team">本人 + 团队领导 + 整个团队</Option>
                          <Option value="custom">自定义选择</Option>
                        </Select>
                      </div>
                      
                      {((viewingFollowup.pushStrategy || pushStrategy) === 'custom') && (
                        <div style={{ marginBottom: 12 }}>
                          <strong>选择接收人:</strong>
                          <Select
                            mode="multiple"
                            placeholder="请选择接收消息的用户"
                            style={{ width: '100%', marginTop: 8 }}
                            loading={usersLoading}
                            value={viewingFollowup.pushUserIds || selectedPushUserIds}
                            onChange={(value) => {
                              const numberValues = value ? value.map((id: string | number) => Number(id)) : [];
                              setSelectedPushUserIds(numberValues);
                            }}
                          >
                            {users.map(user => (
                              <Select.Option key={user.id} value={user.id}>
                                {user.username} ({user.email || '无邮箱'})
                              </Select.Option>
                            ))}
                          </Select>
                        </div>
                      )}
                    </>
                  )}
                  
                  <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
                    <Button
                      type="primary"
                      onClick={() => handleSaveWechatSync(viewingFollowup.id)}
                      loading={loading}
                    >
                      保存企微同步设置
                    </Button>
                    {(viewingFollowup.syncToWechatWork || syncToWechatWork) && (
                      <Button
                        type="default"
                        onClick={() => handlePushToWechat(viewingFollowup.id)}
                        loading={loading}
                      >
                        立即同步到企微
                      </Button>
                    )}
                  </div>
                </div>
              </Space>
            </div>
          )}
      </Modal>
    </div>
  );
};

export default FollowupsPanel;
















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
//   DatePicker,
//   message
// } from 'antd';
// import {
//   PlusOutlined,
//   EditOutlined,
//   DeleteOutlined,
//   CalendarOutlined,
//   UserOutlined,
//   MailOutlined,
//   PhoneOutlined
// } from '@ant-design/icons';
// import {FollowUp} from '@/types'

// const { Option } = Select;
// const { TextArea } = Input;
// // const { Text } = Typography;

// // interface Followup {
// //   id: number;
// //   title: string;
// //   content: string;
// //   type: 'call' | 'visit' | 'email' | 'meeting' | 'other';
// //   status: 'planned' | 'completed' | 'cancelled';
// //   scheduled_at: string;
// //   created_at: string;
// //   creator: string;
// // }

// const FollowupsPanel: React.FC = () => {
//   const [followups, setFollowups] = useState<FollowUp[]>([
//     {
//       id: 1,
//       subject: '电话回访',
//       content: '了解客户对产品的使用情况，收集反馈意见',
//       followUpType: 'call',
//       followUpStatus: 'completed',
//       scheduledTime: '2023-05-15 10:00',
//       assignedTo: 1,
//       createdAt: '2023-05-15',
//       updatedAt: '2023-05-15'
//     },
//     {
//       id: 2,
//       subject: '现场拜访',
//       content: '向客户介绍新产品功能',
//       followUpType: 'visit',
//       followUpStatus: 'planned',
//       scheduledTime: '2023-06-20 14:00',
//       assignedTo: 2,
//       createdAt: '2023-06-10',
//       updatedAt: '2023-06-10'
//     },
//     {
//       id: 3,
//       subject: '邮件咨询',
//       content: '了解客户对产品的优势和功能',
//       followUpType: 'email',
//       followUpStatus: 'planned',
//       scheduledTime: '2023-07-05 10:00',
//       assignedTo: 3,
//       createdAt: '2023-07-01',
//       updatedAt: '2023-07-01'
//     }
//   ]);
  
//   const [loading] = useState(false);
//   const [modalVisible, setModalVisible] = useState(false);
//   const [editingFollowup, setEditingFollowup] = useState<FollowUp | null>(null);
//   const [form] = Form.useForm();

//   const handleCreate = () => {
//     setEditingFollowup(null);
//     form.resetFields();
//     setModalVisible(true);
//   };

//   const handleEdit = (followup: FollowUp) => {
//     setEditingFollowup(followup);
//     form.setFieldsValue(followup);
//     setModalVisible(true);
//   };

//   const handleDelete = (id: number) => {
//     setFollowups(followups.filter(followup => followup.id !== id));
//     message.success('跟进记录删除成功');
//   };

//   const handleFinish = (values: any) => {
//     if (editingFollowup) {
//       // 编辑跟进记录
//       setFollowups(followups.map(followup => 
//         followup.id === editingFollowup.id 
//           ? { ...values, id: editingFollowup.id } 
//           : followup
//       ));
//       message.success('跟进记录更新成功');
//     } else {
//       // 创建跟进记录
//       const newFollowup = {
//         ...values,
//         id: followups.length > 0 ? Math.max(...followups.map(c => c.id)) + 1 : 1,
//         created_at: new Date().toISOString().split('T')[0]
//       };
//       setFollowups([newFollowup, ...followups]);
//       message.success('跟进记录创建成功');
//     }
//     setModalVisible(false);
//   };

//   const getTypeTag = (type: string) => {
//     switch (type) {
//       case 'call':
//         return <Tag icon={<PhoneOutlined />} color="blue">电话</Tag>;
//       case 'visit':
//         return <Tag icon={<UserOutlined />} color="green">拜访</Tag>;
//       case 'email':
//         return <Tag icon={<MailOutlined />} color="orange">邮件</Tag>;
//       case 'meeting':
//         return <Tag icon={<CalendarOutlined />} color="purple">会议</Tag>;
//       default:
//         return <Tag color="default">其他</Tag>;
//     }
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
//         return <Tag color="default">未知</Tag>;
//     }
//   };

//   const columns = [
//     {
//       title: '主题',
//       dataIndex: 'title',
//       key: 'title',
//     },
//     {
//       title: '类型',
//       dataIndex: 'type',
//       key: 'type',
//       render: (type: string) => getTypeTag(type),
//     },
//     {
//       title: '状态',
//       dataIndex: 'status',
//       key: 'status',
//       render: (status: string) => getStatusTag(status),
//     },
//     {
//       title: '计划时间',
//       dataIndex: 'scheduled_at',
//       key: 'scheduled_at',
//     },
//     {
//       title: '创建人',
//       dataIndex: 'creator',
//       key: 'creator',
//     },
//     {
//       title: '创建时间',
//       dataIndex: 'created_at',
//       key: 'created_at',
//     },
//     {
//       title: '操作',
//       key: 'action',
//       render: (_: any, record: FollowUp) => (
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
//           新建跟进
//         </Button>
//       </div>
      
//       <Table
//         dataSource={followups}
//         columns={columns}
//         loading={loading}
//         rowKey="id"
//         pagination={{
//           pageSize: 5,
//         }}
//       />

//       <Modal
//         title={editingFollowup ? "编辑跟进记录" : "新建跟进记录"}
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
//             name="title"
//             label="主题"
//             rules={[{ required: true, message: '请输入跟进主题' }]}
//           >
//             <Input placeholder="请输入跟进主题" />
//           </Form.Item>

//           <Form.Item
//             name="type"
//             label="跟进方式"
//             rules={[{ required: true, message: '请选择跟进方式' }]}
//           >
//             <Select placeholder="请选择跟进方式">
//               <Option value="call">电话</Option>
//               <Option value="visit">拜访</Option>
//               <Option value="email">邮件</Option>
//               <Option value="meeting">会议</Option>
//               <Option value="other">其他</Option>
//             </Select>
//           </Form.Item>

//           <Form.Item
//             name="status"
//             label="状态"
//             rules={[{ required: true, message: '请选择状态' }]}
//           >
//             <Select placeholder="请选择状态">
//               <Option value="planned">计划中</Option>
//               <Option value="completed">已完成</Option>
//               <Option value="cancelled">已取消</Option>
//             </Select>
//           </Form.Item>

//           <Form.Item
//             name="scheduled_at"
//             label="计划时间"
//             rules={[{ required: true, message: '请选择计划时间' }]}
//           >
//             <DatePicker showTime placeholder="请选择计划时间" style={{ width: '100%' }} />
//           </Form.Item>

//           <Form.Item
//             name="content"
//             label="跟进内容"
//             rules={[{ required: true, message: '请输入跟进内容' }]}
//           >
//             <TextArea placeholder="请输入跟进内容" rows={4} />
//           </Form.Item>

//           <Form.Item
//             name="creator"
//             label="创建人"
//             rules={[{ required: true, message: '请输入创建人' }]}
//           >
//             <Input placeholder="请输入创建人" />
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

// export default FollowupsPanel;
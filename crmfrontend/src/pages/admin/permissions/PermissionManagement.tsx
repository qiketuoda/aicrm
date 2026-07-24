import React, { useEffect, useState } from 'react';
import {
  Table,
  Button,
  Space,
  Modal,
  Form,
  Input,
  Switch,
  Select,
  message,
  Card,
  Row,
  Col,
  Typography,
  Popconfirm,
  Tag,
  Modal as AntModal
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined
} from '@ant-design/icons';
import { useAppSelector, useAppDispatch } from '@/hooks/redux';
import { Permission } from '@/types';
import api from '@/services/api';
import { fetchMenuItems } from '@/store/slices/menuSlice';

// 预设资源列表
const RESOURCE_OPTIONS = [
  // 业务资源
  { value: 'customer', label: '客户' },
  { value: 'contact', label: '联系人' },
  { value: 'opportunity', label: '商机' },
  { value: 'contract', label: '合同' },
  { value: 'order', label: '订单' },
  { value: 'product', label: '产品' },
  { value: 'invoice', label: '发票' },
  
  // 数据统计和分析资源
  { value: 'dashboard', label: '统计综合看板' },
  { value: 'customer_analysis', label: '客户数据分析' },
  { value: 'opportunity_analysis', label: '商机数据分析' },
  { value: 'performance_ranking', label: '业绩排行' },
  { value: 'project_analysis', label: '项目分析' },
  
  // 系统管理资源
  { value: 'user', label: '用户' },
  { value: 'role', label: '角色' },
  { value: 'permission', label: '权限' },
  { value: 'department', label: '部门' },
  { value: 'menu', label: '菜单' },
  { value: 'log', label: '操作日志' },
  { value: 'system', label: '系统配置' },
];

// 系统管理相关资源
const SYSTEM_RESOURCES = ['user', 'role', 'permission', 'department', 'menu', 'log', 'system'];

// 业务资源
const BUSINESS_RESOURCES = ['customer', 'contact', 'opportunity', 'contract', 'order', 'product', 'invoice', 'dashboard', 'customer_analysis', 'opportunity_analysis', 'performance_ranking', 'project_analysis'];

const { Title } = Typography;

const PermissionManagement: React.FC = () => {
  const [createForm] = Form.useForm();
  const [editForm] = Form.useForm();
  const [isCreateModalVisible, setIsCreateModalVisible] = useState(false);
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [editingPermission, setEditingPermission] = useState<Permission | null>(null);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(false);

  const dispatch = useAppDispatch();
  const { user } = useAppSelector(state => state.auth);
  
  // 判断是否为超级管理员
  const isSuperAdmin = user?.isSuperuser || false;
  
  // 根据用户类型过滤权限列表
  const filteredPermissions = permissions.filter(permission => {
    if (isSuperAdmin) {
      return true; // 超级管理员可以查看所有权限
    }
    // 普通管理员只能查看非系统管理相关的权限
    return !SYSTEM_RESOURCES.includes(permission.resource);
  });
  
  // 获取用户类型对应的资源选项
  const getAvailableResources = () => {
    if (isSuperAdmin) {
      return RESOURCE_OPTIONS;
    }
    // 普通管理员只能选择业务资源
    return RESOURCE_OPTIONS.filter(option => BUSINESS_RESOURCES.includes(option.value));
  };

  // 获取权限列表
  const fetchPermissions = async () => {
    setLoading(true);
    try {
      const response = await api.get('/admin/permissions/roles');
      setPermissions(response.data);
    } catch (error: any) {
      message.error('获取权限列表失败: ' + (error.response?.data?.detail || error.message));
    } finally {
      setLoading(false);
    }
  };
  


  useEffect(() => {
    fetchPermissions();
    
    // 如果用户已登录，获取菜单项
    if (user) {
      const userType = user.is_admin ? 'admin' : 'user';
      dispatch(fetchMenuItems(userType));
    }
  }, [user, dispatch]);

  const showCreateModal = () => {
    createForm.resetFields();
    setIsCreateModalVisible(true);
  };

  const showEditModal = (permission: Permission) => {
    setEditingPermission(permission);
    editForm.setFieldsValue(permission);
    setIsEditModalVisible(true);
  };

  const handleCreateCancel = () => {
    setIsCreateModalVisible(false);
    createForm.resetFields();
  };

  const handleEditCancel = () => {
    setIsEditModalVisible(false);
    setEditingPermission(null);
    editForm.resetFields();
  };

  const onCreateFinish = async (values: any) => {
    try {
      const { resources, code, name, ...commonValues } = values;
      
      // 为每个选择的资源创建一个权限
      const creationPromises = resources.map((resource: string) => {
        // 为每个资源生成唯一的权限代码和名称
        const uniqueCode = `${code}_${resource}`;
        const uniqueName = `${name}-${RESOURCE_OPTIONS.find(r => r.value === resource)?.label || resource}`;
        
        return api.post('/admin/permissions/roles', {
          ...commonValues,
          resource,
          code: uniqueCode,
          name: uniqueName
        }, {
          params: {
            upsert: true  // 启用 upsert 模式，存在则更新，不存在则创建
          }
        });
      });
      
      await Promise.all(creationPromises);
      
      message.success(`成功创建 ${resources.length} 个权限`);
      setIsCreateModalVisible(false);
      createForm.resetFields();
      fetchPermissions();
    } catch (error: any) {
      message.error('权限创建失败: ' + (error.response?.data?.detail || error.message));
    }
  };

  const onEditFinish = async (values: any) => {
    try {
      if (editingPermission) {
        await api.put(`/admin/permissions/roles/${editingPermission.id}`, values);
        
        message.success('权限更新成功');
        setIsEditModalVisible(false);
        setEditingPermission(null);
        editForm.resetFields();
        fetchPermissions();
      }
    } catch (error: any) {
      message.error('权限更新失败: ' + (error.response?.data?.detail || error.message));
    }
  };

  const handleDelete = async (permission: Permission) => {
    try {
      // 尝试删除权限
      try {
        await api.delete(`/admin/permissions/roles/${permission.id}`);
        message.success('权限删除成功');
        fetchPermissions();
      } catch (error: any) {
        // 检查是否是因为权限被角色使用导致的错误
        if (error.response?.status === 400 && error.response?.data?.detail?.includes('该权限已分配给')) {
          // 提取使用数量
          const detail = error.response.data.detail;
          const usageCountMatch = detail.match(/该权限已分配给 (\d+) 个角色/);
          const usageCount = usageCountMatch ? parseInt(usageCountMatch[1], 10) : 0;
          
          // 显示确认对话框
          AntModal.confirm({
            title: '确认删除',
            content: `该权限已分配给 ${usageCount} 个角色，删除后将自动解除所有关联。确定要删除吗？`,
            okText: '确定删除',
            cancelText: '取消',
            onOk: async () => {
              try {
                // 强制删除权限
                await api.delete(`/admin/permissions/roles/${permission.id}?force=true`);
                message.success('权限删除成功');
                fetchPermissions();
              } catch (forceError: any) {
                message.error('强制删除失败: ' + (forceError.response?.data?.detail || forceError.message));
              }
            }
          });
        } else {
          // 其他错误
          message.error('权限删除失败: ' + (error.response?.data?.detail || error.message));
        }
      }
    } catch (error: any) {
      message.error('权限删除失败: ' + (error.response?.data?.detail || error.message));
    }
  };

  const columns = [
    {
      title: 'ID',
      dataIndex: 'id',
      key: 'id',
      width: 80,
    },
    {
      title: '权限名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '权限代码',
      dataIndex: 'code',
      key: 'code',
    },
    {
      title: '资源',
      dataIndex: 'resource',
      key: 'resource',
      render: (resource: string) => {
        const resourceOption = RESOURCE_OPTIONS.find(option => option.value === resource);
        return resourceOption?.label || resource;
      }
    },
    {
      title: '操作',
      dataIndex: 'action',
      key: 'action',
    },
    {
      title: '数据范围',
      dataIndex: 'data_scope',
      key: 'data_scope',
      render: (data_scope: string) => {
        const scopeMap = {
          'all': '全部数据',
          'department': '部门数据',
          'self': '个人数据'
        };
        return scopeMap[data_scope as keyof typeof scopeMap] || data_scope;
      }
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
    },
    {
      title: '状态',
      dataIndex: 'is_active',
      key: 'is_active',
      render: (is_active: boolean) => (
        <Tag color={is_active ? 'success' : 'error'}>
          {is_active ? '启用' : '禁用'}
        </Tag>
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (created_at: string) => new Date(created_at).toLocaleDateString(),
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Permission) => {
        // 普通管理员不能编辑/删除系统管理相关的权限
        const isSystemResource = SYSTEM_RESOURCES.includes(record.resource);
        if (!isSuperAdmin && isSystemResource) {
          return null;
        }
        
        return (
          <Space size="middle">
            <Button 
              icon={<EditOutlined />} 
              size="small"
              onClick={() => showEditModal(record)}
            >
              编辑
            </Button>
            <Popconfirm
              title="确认删除"
              description={`确定要删除权限"${record.name}"吗？`}
              onConfirm={() => handleDelete(record)}
              okText="确认"
              cancelText="取消"
            >
              <Button danger icon={<DeleteOutlined />} size="small">
                删除
              </Button>
            </Popconfirm>
          </Space>
        );
      },
    },
  ];

  return (
    <div>
      <Card>
        <Row justify="space-between" align="middle" className="mb-4">
          <Col>
            <Title level={3} className="!mb-0">权限管理</Title>
          </Col>
          <Col>
            <Button 
              type="primary" 
              icon={<PlusOutlined />}
              onClick={showCreateModal}
            >
              创建权限
            </Button>
          </Col>
        </Row>

        <Table
          dataSource={filteredPermissions}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={false}
        />
      </Card>

      {/* 创建权限模态框 */}
      <Modal
        title="创建权限"
        open={isCreateModalVisible}
        onCancel={handleCreateCancel}
        footer={null}
        width={600}
      >
        <Form
          form={createForm}
          layout="vertical"
          onFinish={onCreateFinish}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="name"
                label="权限名称"
                rules={[{ required: true, message: '请输入权限名称' }]}
              >
                <Input placeholder="请输入权限名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="code"
                label="权限代码"
                rules={[{ required: true, message: '请输入权限代码' }]}
              >
                <Input placeholder="请输入权限代码" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="resources"
                label="资源"
                rules={[{ required: true, message: '请选择资源' }]}
              >
                <Select 
                  placeholder="请选择资源" 
                  mode="multiple"
                  allowClear
                  style={{ width: '100%' }}
                >
                  {getAvailableResources().map(option => (
                    <Select.Option key={option.value} value={option.value}>
                      {option.label}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="action"
                label="操作"
                rules={[{ required: true, message: '请选择操作' }]}
              >
                <Select placeholder="请选择操作">
                  <Select.Option value="read">读取</Select.Option>
                  <Select.Option value="create">创建</Select.Option>
                  <Select.Option value="update">更新</Select.Option>
                  <Select.Option value="delete">删除</Select.Option>
                  <Select.Option value="manage">管理</Select.Option>
                  <Select.Option value="export">导出</Select.Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="data_scope"
                label="数据范围"
                initialValue="self"
              >
                <Select placeholder="请选择数据范围">
                  <Select.Option value="all">全部数据</Select.Option>
                  <Select.Option value="department">部门数据</Select.Option>
                  <Select.Option value="self">个人数据</Select.Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="description"
            label="描述"
          >
            <Input.TextArea placeholder="请输入描述" rows={3} />
          </Form.Item>

          <Form.Item
            name="is_active"
            label="状态"
            valuePropName="checked"
            initialValue={true}
          >
            <Switch checkedChildren="启用" unCheckedChildren="禁用" />
          </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                创建
              </Button>
              <Button onClick={handleCreateCancel}>取消</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* 编辑权限模态框 */}
      <Modal
        title="编辑权限"
        open={isEditModalVisible}
        onCancel={handleEditCancel}
        footer={null}
        width={600}
      >
        <Form
          form={editForm}
          layout="vertical"
          onFinish={onEditFinish}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="name"
                label="权限名称"
                rules={[{ required: true, message: '请输入权限名称' }]}
              >
                <Input placeholder="请输入权限名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="code"
                label="权限代码"
                rules={[{ required: true, message: '请输入权限代码' }]}
              >
                <Input placeholder="请输入权限代码" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="resource"
                label="资源"
                rules={[{ required: true, message: '请选择资源' }]}
              >
                <Select placeholder="请选择资源">
                  {getAvailableResources().map(option => (
                    <Select.Option key={option.value} value={option.value}>
                      {option.label}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="action"
                label="操作"
                rules={[{ required: true, message: '请选择操作' }]}
              >
                <Select placeholder="请选择操作">
                  <Select.Option value="read">读取</Select.Option>
                  <Select.Option value="create">创建</Select.Option>
                  <Select.Option value="update">更新</Select.Option>
                  <Select.Option value="delete">删除</Select.Option>
                  <Select.Option value="manage">管理</Select.Option>
                  <Select.Option value="export">导出</Select.Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="description"
            label="描述"
          >
            <Input.TextArea placeholder="请输入描述" rows={3} />
          </Form.Item>

          <Form.Item
            name="is_active"
            label="状态"
            valuePropName="checked"
          >
            <Switch checkedChildren="启用" unCheckedChildren="禁用" />
          </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                更新
              </Button>
              <Button onClick={handleEditCancel}>取消</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default PermissionManagement;
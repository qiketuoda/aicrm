import React, { useEffect, useState } from 'react';
import {
  Table,
  Button,
  Space,
  Modal,
  Form,
  Input,
  Switch,
  message,
  Card,
  Row,
  Col,
  Typography,
  Popconfirm,
  Tag,
  Spin
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  KeyOutlined,
  SyncOutlined
} from '@ant-design/icons';
import { useAppSelector, useAppDispatch } from '@/hooks/redux';
import { Role, Permission } from '@/types';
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

const RoleManagement: React.FC = () => {
  const [createForm] = Form.useForm();
  const [editForm] = Form.useForm();
  const [isCreateModalVisible, setIsCreateModalVisible] = useState(false);
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [isPermissionModalVisible, setIsPermissionModalVisible] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [assigningRole, setAssigningRole] = useState<Role | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [rolePermissions, setRolePermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncLoading, setSyncLoading] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [editLoading, setEditLoading] = useState(false);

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

  // 获取角色列表
  const fetchRoles = async () => {
    setLoading(true);
    try {
      const response = await api.get('/admin/roles');
      setRoles(response.data);
    } catch (error) {
      message.error('获取角色列表失败');
    } finally {
      setLoading(false);
    }
  };

  // 获取权限列表
  const fetchPermissions = async () => {
    try {
      const response = await api.get('/admin/permissions/roles');
      setPermissions(response.data);
    } catch (error) {
      message.error('获取权限列表失败');
    }
  };

  // 获取角色的权限
  const fetchRolePermissions = async (roleId: number) => {
    try {
      console.log('开始获取角色权限:', roleId);
      // 从角色详情中获取权限
      const roleResponse = await api.get(`/admin/roles/${roleId}`);
      console.log('获取角色详情响应:', roleResponse.data);
      // 确保 permissions 是数组
      const permissionsList = Array.isArray(roleResponse.data.permissions) ? roleResponse.data.permissions : [];
      console.log('处理后的权限列表:', permissionsList);
      setRolePermissions(permissionsList);
      // 强制重新渲染
      setTimeout(() => {
        setRolePermissions([...permissionsList]);
        console.log('权限列表已更新');
      }, 0);
    } catch (error: any) {
      console.error('获取角色权限失败:', error);
      message.error('获取角色权限失败: ' + (error.response?.data?.detail || error.message));
      setRolePermissions([]);
    }
  };

  useEffect(() => {
    fetchRoles();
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

  const showEditModal = (role: Role) => {
    setEditingRole(role);
    editForm.setFieldsValue(role);
    setIsEditModalVisible(true);
  };

  const showPermissionModal = async (role: Role) => {
    setAssigningRole(role);
    await fetchRolePermissions(role.id);
    setIsPermissionModalVisible(true);
  };

  const handleCreateCancel = () => {
    setIsCreateModalVisible(false);
    createForm.resetFields();
  };

  const handleEditCancel = () => {
    setIsEditModalVisible(false);
    setEditingRole(null);
    editForm.resetFields();
  };

  const handlePermissionCancel = () => {
    setIsPermissionModalVisible(false);
    setAssigningRole(null);
    setRolePermissions([]);
  };

  const onCreateFinish = async (values: any) => {
    if (createLoading) return; // 防止重复提交
    
    setCreateLoading(true);
    try {
      await api.post('/admin/roles', values);
      
      message.success('角色创建成功');
      setIsCreateModalVisible(false);
      createForm.resetFields();
      fetchRoles();
    } catch (error: any) {
      message.error('角色创建失败: ' + (error.response?.data?.detail || error.message));
    } finally {
      setCreateLoading(false);
    }
  };

  const onEditFinish = async (values: any) => {
    if (editLoading || !editingRole) return; // 防止重复提交
    
    setEditLoading(true);
    try {
      await api.put(`/admin/roles/${editingRole.id}`, values);
      
      message.success('角色更新成功');
      setIsEditModalVisible(false);
      setEditingRole(null);
      editForm.resetFields();
      fetchRoles();
    } catch (error: any) {
      message.error('角色更新失败: ' + (error.response?.data?.detail || error.message));
    } finally {
      setEditLoading(false);
    }
  };

  const handleDelete = async (role: Role) => {
    try {
      await api.delete(`/admin/roles/${role.id}`);
      
      message.success('角色删除成功');
      fetchRoles();
    } catch (error: any) {
      message.error('角色删除失败: ' + (error.response?.data?.detail || error.message));
    }
  };

  const handlePermissionChange = async (permissionId: number, checked: boolean) => {
    if (!assigningRole) {
      message.error('未选择角色');
      return;
    }

    try {
      // 获取权限详情，检查是否为系统管理相关权限
      const permission = permissions.find(p => p.id === permissionId);
      if (permission && SYSTEM_RESOURCES.includes(permission.resource) && !isSuperAdmin) {
        message.error('普通管理员不能操作系统管理相关权限');
        return;
      }

      if (checked) {
        // 分配权限
        await api.post(`/admin/roles/${assigningRole.id}/permissions/${permissionId}`);
        message.success('权限分配成功');
        
        // 立即更新本地状态，确保开关按钮状态同步
        const updatedPermissions = [...rolePermissions, permission!];
        setRolePermissions(updatedPermissions);
      } else {
        // 移除权限
        await api.delete(`/admin/roles/${assigningRole.id}/permissions/${permissionId}`);
        message.success('权限移除成功');
        
        // 立即更新本地状态，确保开关按钮状态同步
        const updatedPermissions = rolePermissions.filter(p => p.id !== permissionId);
        setRolePermissions(updatedPermissions);
      }
      
      // 重新获取角色权限列表，确保数据与服务器一致
      setTimeout(async () => {
        await fetchRolePermissions(assigningRole.id);
      }, 0);
      
    } catch (error: any) {
      message.error('权限操作失败: ' + (error.response?.data?.detail || error.message));
      // 操作失败时，重新获取权限列表以恢复正确状态
      await fetchRolePermissions(assigningRole.id);
    }
  };

  const syncRolesWithCasbin = async () => {
    setSyncLoading(true);
    try {
      await api.post('/admin/casbin/sync');
      message.success('角色权限已同步到角色中心');
    } catch (error: any) {
      message.error('同步到 角色中心 失败: ' + (error.response?.data?.detail || error.message));
    } finally {
      setSyncLoading(false);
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
      title: '角色名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '角色代码',
      dataIndex: 'code',
      key: 'code',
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
      render: (_: any, record: Role) => (
        <Space size="middle">
          <Button 
            type="primary" 
            icon={<KeyOutlined />} 
            size="small"
            onClick={() => showPermissionModal(record)}
          >
            权限
          </Button>
          <Button 
            icon={<EditOutlined />} 
            size="small"
            onClick={() => showEditModal(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确认删除"
            description={`确定要删除角色"${record.name}"吗？`}
            onConfirm={() => handleDelete(record)}
            okText="确认"
            cancelText="取消"
          >
            <Button danger icon={<DeleteOutlined />} size="small">
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Card>
        <Row justify="space-between" align="middle" className="mb-4">
          <Col>
            <Title level={3} className="!mb-0">角色管理</Title>
          </Col>
          <Col>
            <Space>
              <Button 
                type="primary" 
                icon={<PlusOutlined />}
                onClick={showCreateModal}
              >
                创建角色
              </Button>
              <Button 
                icon={<SyncOutlined />}
                loading={syncLoading}
                onClick={syncRolesWithCasbin}
              >
                同步到 角色中心
              </Button>
            </Space>
          </Col>
        </Row>

        <Table
          dataSource={roles}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={false}
        />
      </Card>

      {/* 创建角色模态框 */}
      <Modal
        title="创建角色"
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
                label="角色名称"
                rules={[{ required: true, message: '请输入角色名称' }]}
              >
                <Input placeholder="请输入角色名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="code"
                label="角色代码"
                rules={[{ required: true, message: '请输入角色代码' }]}
              >
                <Input placeholder="请输入角色代码" />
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
              <Button type="primary" htmlType="submit" loading={createLoading}>
                创建
              </Button>
              <Button onClick={handleCreateCancel} disabled={createLoading}>取消</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* 编辑角色模态框 */}
      <Modal
        title="编辑角色"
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
                label="角色名称"
                rules={[{ required: true, message: '请输入角色名称' }]}
              >
                <Input placeholder="请输入角色名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="code"
                label="角色代码"
                rules={[{ required: true, message: '请输入角色代码' }]}
              >
                <Input placeholder="请输入角色代码" />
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
              <Button type="primary" htmlType="submit" loading={editLoading}>
                更新
              </Button>
              <Button onClick={handleEditCancel} disabled={editLoading}>取消</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* 权限分配模态框 */}
      <Modal
        title={`权限分配 - ${assigningRole?.name}`}
        open={isPermissionModalVisible}
        onCancel={handlePermissionCancel}
        footer={null}
        width={800}
      >
        <Table
          dataSource={filteredPermissions}
          columns={[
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
              title: '分配',
              key: 'assign',
              render: (_, record: Permission) => {
                // 检查当前角色是否已拥有该权限
                const hasPermission = rolePermissions.some(p => p.id === record.id);
                
                // 普通管理员不能操作系统管理相关权限
                const isSystemResource = SYSTEM_RESOURCES.includes(record.resource);
                const disabled = isSystemResource && !isSuperAdmin;
                
                return (
                  <Switch
                    checked={hasPermission}
                    onChange={(checked) => handlePermissionChange(record.id, checked)}
                    disabled={disabled}
                  />
                );
              },
            },
          ]}
          rowKey="id"
          pagination={false}
        />
      </Modal>
    </div>
  );
};

export default RoleManagement;
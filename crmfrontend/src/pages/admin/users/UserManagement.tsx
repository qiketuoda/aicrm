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
  Tabs,
  Tag,
  Popconfirm
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { TabsProps } from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  UploadOutlined
} from '@ant-design/icons';
import { useAppSelector, useAppDispatch } from '@/hooks/redux';
import { fetchUsers, createUser, updateUser, deleteUser } from '@/store/slices/usersSlice';
import { User } from '@/types';
import { getUserTypeFromIsAdmin, getIsAdminFromUserType } from '@/utils/mapping';
import BatchImportModal from '@/components/common/BatchImportModal';

const { Title } = Typography;
const { Option } = Select;

const UserManagement: React.FC = () => {
  const [form] = Form.useForm();
  const [editForm] = Form.useForm();
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [userType, setUserType] = useState<'admin' | 'crm'>('admin');
  const [activeTab, setActiveTab] = useState<'all' | 'admin' | 'crm'>('all');
  const [importModalVisible, setImportModalVisible] = useState(false);
  
  const dispatch = useAppDispatch();
  const { users, loading, error } = useAppSelector(state => state.users);

  useEffect(() => {
    dispatch(fetchUsers());
  }, [dispatch]);

  useEffect(() => {
    if (error) {
      message.error(error);
    }
  }, [error]);

  const showModal = () => {
    form.resetFields();
    setIsModalVisible(true);
  };

  const showEditModal = (user: User) => {
  setEditingUser(user);
  // 根据is_admin字段确定用户类型
  const userTypeValue = getUserTypeFromIsAdmin({
    is_admin: user.isAdmin,
    user_type: user.userType
  });
  setUserType(userTypeValue);
  
  // 设置表单值
  editForm.setFieldsValue({
    ...user,
    password: '',
    user_type: userTypeValue
  });
  
  setIsEditModalVisible(true);
};

  const handleCancel = () => {
    setIsModalVisible(false);
    form.resetFields();
  };

  const handleEditCancel = () => {
    setIsEditModalVisible(false);
    setEditingUser(null);
    editForm.resetFields();
  };

  const onFinish = async (values: any) => {
    try {
      // 创建用户时，确保传递所有必需的字段
      const userData = {
        ...values,
        password: values.password,  // 确保密码字段被传递
        user_type: userType,
        is_admin: userType === 'admin',
        is_active: values.is_active !== undefined ? values.is_active : true,
        is_superuser: values.is_superuser !== undefined ? values.is_superuser : false
      };
      
      await dispatch(createUser(userData)).unwrap();
      message.success('用户创建成功');
      setIsModalVisible(false);
      form.resetFields();
      dispatch(fetchUsers());
    } catch (err: any) {
      message.error(err.message || '创建失败');
    }
  };

  const onEditFinish = async (values: any) => {
    try {
      if (editingUser) {
        // 更新用户类型时，需要同步更新is_admin字段
      const updatedData = {
        ...values,
        password: values.password || undefined,
        is_admin: getIsAdminFromUserType(values.userType)
      };
        await dispatch(updateUser({ 
          id: editingUser.id, 
          data: updatedData 
        })).unwrap();
        message.success('用户更新成功');
        setIsEditModalVisible(false);
        setEditingUser(null);
        editForm.resetFields();
        dispatch(fetchUsers());
      }
    } catch (err: any) {
      message.error(err.message || '更新失败');
    }
  };

  const handleDelete = async (user: User) => {
    try {
      await dispatch(deleteUser(user.id)).unwrap();
      message.success('用户删除成功');
      dispatch(fetchUsers());
    } catch (err: any) {
      message.error(err.message || '删除失败');
    }
  };
  
  const handleImportSuccess = () => {
    dispatch(fetchUsers());
    setImportModalVisible(false);
  };

  const getUserTypeTag = (user: User) => {
    if (user.userType === 'admin') {
      return <Tag color="blue">管理员</Tag>;
    } else {
      return <Tag color="green">CRM用户</Tag>;
    }
  };

  const getRoleDisplay = (user: User) => {
    if (user.userType === 'admin') {
      return user.isSuperuser ? '超级管理员' : '普通管理员';
    } else {
      return 'CRM用户';
    }
  };

  const columns: ColumnsType<User> = [
    {
      title: 'ID',
      dataIndex: 'id',
      key: 'id',
    },
    {
      title: '用户名',
      dataIndex: 'username',
      key: 'username',
    },
    {
      title: '手机号',
      dataIndex: 'phone',
      key: 'phone',
    },
    {
      title: '邮箱',
      dataIndex: 'email',
      key: 'email',
    },
    
    {
      title: '是/否超管',
      key: 'roles',
      render: (_: any, record: User) => getRoleDisplay(record),
    },
    {
      title: '类型',
      key: 'userType',
      render: (_: any, record: User) => getUserTypeTag(record),
    },
    {
      title: '状态',
      dataIndex: 'isActive',
      key: 'isActive',
      render: (is_active: boolean) => (
        is_active ? <Tag color="success">启用</Tag> : <Tag color="error">禁用</Tag>
      )
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (created_at: string) => new Date(created_at).toLocaleDateString(),
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: User) => (
        <Space size="middle">
          <Button 
            type="primary" 
            icon={<EditOutlined />} 
            size="small"
            onClick={() => showEditModal(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确认删除"
            description={`确定要删除用户"${record.username}"吗？`}
            onConfirm={() => handleDelete(record)}
            okText="确认"
            cancelText="取消"
          >
            <Button 
              danger 
              icon={<DeleteOutlined />} 
              size="small"
            >
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // 根据标签页筛选用户
  const filteredUsers = users.filter(user => {
    if (activeTab === 'all') return true;
    if (activeTab === 'admin') {
      return user.userType === 'admin';
    } else if (activeTab === 'crm') {
      return user.userType === 'crm';
    }
    return true;
  });

  const items: TabsProps['items'] = [
    {
      key: 'all',
      label: '全部用户',
    },
    {
      key: 'admin',
      label: '管理员用户',
    },
    {
      key: 'crm',
      label: 'CRM用户',
    },
  ];

  return (
    <div>
      <Card>
        <Row justify="space-between" align="middle">
          <Col>
            <Title level={3}>用户管理</Title>
          </Col>
          <Col>
            <Space>
              <Button 
                type="primary" 
                icon={<UploadOutlined />} 
                onClick={() => setImportModalVisible(true)}
              >
                批量导入
              </Button>
              <Button 
                type="primary" 
                icon={<PlusOutlined />} 
                onClick={showModal}
              >
                新建用户
              </Button>
            </Space>
          </Col>
        </Row>

        <Tabs 
          activeKey={activeTab} 
          onChange={(key) => setActiveTab(key as 'all' | 'admin' | 'crm')}
          className="mb-4"
          items={items}
        />

        <Table
          columns={columns}
          dataSource={filteredUsers}
          loading={loading}
          rowKey="id"
          pagination={{
            pageSize: 10,
          }}
        />
      </Card>

      {/* 创建用户模态框 */}
      <Modal
        title="创建用户"
        open={isModalVisible}
        onCancel={handleCancel}
        footer={null}
        width={800}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={onFinish}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="username"
                label="用户名"
                rules={[{ required: true, message: '请输入用户名' }]}
              >
                <Input placeholder="请输入用户名" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="phone"
                label="手机号"
                rules={[{ required: true, message: '请输入手机号' }]}
              >
                <Input placeholder="请输入手机号" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            
            <Col span={12}>
              <Form.Item
                name="password"
                label="密码"
                rules={[{ required: true, message: '请输入密码' }]}
              >
                <Input.Password placeholder="请输入密码" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="email"
                label="邮箱"
                rules={[{ required: false, message: '请输入邮箱' }]}
              >
                <Input placeholder="请输入邮箱" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            
            <Col span={12}>
              <Form.Item
                name="user_type"
                label="用户类型"
                rules={[{ required: true, message: '请选择用户类型' }]}
              >
                <Select 
                  placeholder="请选择用户类型"
                  onChange={(value) => setUserType(value)}
                >
                  <Option value="admin">管理员</Option>
                  <Option value="crm">CRM用户</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="is_active"
            label="状态"
            valuePropName="checked"
          >
            <Switch 
              checkedChildren="启用" 
              unCheckedChildren="禁用" 
              defaultChecked 
            />
          </Form.Item>

          {userType === 'admin' && (
            <Form.Item
              name="is_superuser"
              label="超级管理员"
              valuePropName="checked"
            >
              <Switch 
                checkedChildren="是" 
                unCheckedChildren="否" 
              />
            </Form.Item>
          )}

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                创建
              </Button>
              <Button onClick={handleCancel}>取消</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* 编辑用户模态框 */}
      <Modal
        title="编辑用户"
        open={isEditModalVisible}
        onCancel={handleEditCancel}
        footer={null}
        width={800}
      >
        <Form
          form={editForm}
          layout="vertical"
          onFinish={onEditFinish}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="username"
                label="用户名"
                rules={[{ required: true, message: '请输入用户名' }]}
              >
                <Input placeholder="请输入用户名" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="phone"
                label="手机号"
                rules={[{ required: true, message: '请输入手机号' }]}
              >
                <Input placeholder="请输入手机号" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="password"
                label="密码 (留空表示不更改)"
              >
                <Input.Password placeholder="请输入新密码" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="email"
                label="邮箱"
              >
                <Input placeholder="请输入邮箱" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="userType"
                label="用户类型"
                rules={[{ required: true, message: '请选择用户类型' }]}
              >
                <Select placeholder="请选择用户类型">
                  <Option value="admin">管理员</Option>
                  <Option value="crm">CRM用户</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="isActive"
                label="状态"
                valuePropName="checked"
              >
                <Switch 
                  checkedChildren="启用" 
                  unCheckedChildren="禁用" 
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) => prevValues.userType !== currentValues.userType}
          >
            {({ getFieldValue }) =>
              getFieldValue('userType') === 'admin' ? (
                <Form.Item
                  name="isSuperuser"
                  label="超级管理员"
                  valuePropName="checked"
                >
                  <Switch 
                    checkedChildren="是" 
                    unCheckedChildren="否" 
                  />
                </Form.Item>
              ) : null
            }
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
      
      {/* 批量导入模态框 */}
      <BatchImportModal
        visible={importModalVisible}
        onCancel={() => setImportModalVisible(false)}
        onSuccess={handleImportSuccess}
        entityType="user"
        title="用户批量导入"
      />
    </div>
  );
};

export default UserManagement;










// import React, { useEffect, useState } from 'react';
// import {
//   Table,
//   Button,
//   Space,
//   Modal,
//   Form,
//   Input,
//   Switch,
//   Select,
//   message,
//   Card,
//   Row,
//   Col,
//   Typography,
//   Tabs,
//   Tag,
//   Popconfirm
// } from 'antd';
// import type { ColumnsType } from 'antd/es/table';
// import type { TabsProps } from 'antd';
// import {
//   PlusOutlined,
//   EditOutlined,
//   DeleteOutlined
// } from '@ant-design/icons';
// import { useAppSelector, useAppDispatch } from '@/hooks/redux';
// import { fetchUsers, createUser, updateUser, deleteUser } from '@/store/slices/usersSlice';
// import { User } from '@/types';
// import { getUserTypeFromIsAdmin, getIsAdminFromUserType } from '@/utils/mapping';

// const { Title } = Typography;
// const { Option } = Select;

// const UserManagement: React.FC = () => {
//   const [form] = Form.useForm();
//   const [editForm] = Form.useForm();
//   const [isModalVisible, setIsModalVisible] = useState(false);
//   const [isEditModalVisible, setIsEditModalVisible] = useState(false);
//   const [editingUser, setEditingUser] = useState<User | null>(null);
//   const [userType, setUserType] = useState<'admin' | 'crm'>('admin');
//   const [activeTab, setActiveTab] = useState<'all' | 'admin' | 'crm'>('all');
  
//   const dispatch = useAppDispatch();
//   const { users, loading, error } = useAppSelector(state => state.users);

//   useEffect(() => {
//     dispatch(fetchUsers());
//   }, [dispatch]);

//   useEffect(() => {
//     if (error) {
//       message.error(error);
//     }
//   }, [error]);

//   const showModal = () => {
//     form.resetFields();
//     setIsModalVisible(true);
//   };

//   const showEditModal = (user: User) => {
//   setEditingUser(user);
//   // 根据is_admin字段确定用户类型
//   const userTypeValue = getUserTypeFromIsAdmin({
//     is_admin: user.isAdmin,
//     user_type: user.userType
//   });
//   setUserType(userTypeValue);
  
//   // 设置表单值
//   editForm.setFieldsValue({
//     ...user,
//     password: '',
//     user_type: userTypeValue
//   });
  
//   setIsEditModalVisible(true);
// };

//   const handleCancel = () => {
//     setIsModalVisible(false);
//     form.resetFields();
//   };

//   const handleEditCancel = () => {
//     setIsEditModalVisible(false);
//     setEditingUser(null);
//     editForm.resetFields();
//   };

//   const onFinish = async (values: any) => {
//     try {
//       // 创建用户时，确保传递所有必需的字段
//       const userData = {
//         ...values,
//         password: values.password,  // 确保密码字段被传递
//         user_type: userType,
//         is_admin: userType === 'admin',
//         is_active: values.is_active !== undefined ? values.is_active : true,
//         is_superuser: values.is_superuser !== undefined ? values.is_superuser : false
//       };
      
//       await dispatch(createUser(userData)).unwrap();
//       message.success('用户创建成功');
//       setIsModalVisible(false);
//       form.resetFields();
//       dispatch(fetchUsers());
//     } catch (err: any) {
//       message.error(err.message || '创建失败');
//     }
//   };

//   const onEditFinish = async (values: any) => {
//     try {
//       if (editingUser) {
//         // 更新用户类型时，需要同步更新is_admin字段
//       const updatedData = {
//         ...values,
//         password: values.password || undefined,
//         is_admin: getIsAdminFromUserType(values.userType)
//       };
//         await dispatch(updateUser({ 
//           id: editingUser.id, 
//           data: updatedData 
//         })).unwrap();
//         message.success('用户更新成功');
//         setIsEditModalVisible(false);
//         setEditingUser(null);
//         editForm.resetFields();
//         dispatch(fetchUsers());
//       }
//     } catch (err: any) {
//       message.error(err.message || '更新失败');
//     }
//   };

//   const handleDelete = async (user: User) => {
//     try {
//       await dispatch(deleteUser(user.id)).unwrap();
//       message.success('用户删除成功');
//       dispatch(fetchUsers());
//     } catch (err: any) {
//       message.error(err.message || '删除失败');
//     }
//   };
//   const getUserTypeTag = (user: User) => {
//     if (user.userType === 'admin') {
//       return <Tag color="blue">管理员</Tag>;
//     } else {
//       return <Tag color="green">CRM用户</Tag>;
//     }
//   };

//   const getRoleDisplay = (user: User) => {
//     if (user.userType === 'admin') {
//       return user.isSuperuser ? '超级管理员' : '普通管理员';
//     } else {
//       return 'CRM用户';
//     }
//   };

//   const columns: ColumnsType<User> = [
//     {
//       title: 'ID',
//       dataIndex: 'id',
//       key: 'id',
//     },
//     {
//       title: '用户名',
//       dataIndex: 'username',
//       key: 'username',
//     },
//     {
//       title: '手机号',
//       dataIndex: 'phone',
//       key: 'phone',
//     },
//     {
//       title: '邮箱',
//       dataIndex: 'email',
//       key: 'email',
//     },
    
//     {
//       title: '角色/权限',
//       key: 'roles',
//       render: (_: any, record: User) => getRoleDisplay(record),
//     },
//     {
//       title: '类型',
//       key: 'userType',
//       render: (_: any, record: User) => getUserTypeTag(record),
//     },
//     {
//       title: '状态',
//       dataIndex: 'isActive',
//       key: 'isActive',
//       render: (is_active: boolean) => (
//         is_active ? <Tag color="success">启用</Tag> : <Tag color="error">禁用</Tag>
//       )
//     },
//     {
//       title: '创建时间',
//       dataIndex: 'createdAt',
//       key: 'createdAt',
//       render: (created_at: string) => new Date(created_at).toLocaleDateString(),
//     },
//     {
//       title: '操作',
//       key: 'action',
//       render: (_: any, record: User) => (
//         <Space size="middle">
//           <Button 
//             type="primary" 
//             icon={<EditOutlined />} 
//             size="small"
//             onClick={() => showEditModal(record)}
//           >
//             编辑
//           </Button>
//           <Popconfirm
//             title="确认删除"
//             description={`确定要删除用户"${record.username}"吗？`}
//             onConfirm={() => handleDelete(record)}
//             okText="确认"
//             cancelText="取消"
//           >
//             <Button 
//               danger 
//               icon={<DeleteOutlined />} 
//               size="small"
//             >
//               删除
//             </Button>
//           </Popconfirm>
//         </Space>
//       ),
//     },
//   ];

//   // 根据标签页筛选用户
//   const filteredUsers = users.filter(user => {
//     if (activeTab === 'all') return true;
//     if (activeTab === 'admin') {
//       return user.userType === 'admin';
//     } else if (activeTab === 'crm') {
//       return user.userType === 'crm';
//     }
//     return true;
//   });

//   const items: TabsProps['items'] = [
//     {
//       key: 'all',
//       label: '全部用户',
//     },
//     {
//       key: 'admin',
//       label: '管理员用户',
//     },
//     {
//       key: 'crm',
//       label: 'CRM用户',
//     },
//   ];

//   return (
//     <div>
//       <Card>
//         <Row justify="space-between" align="middle">
//           <Col>
//             <Title level={3}>用户管理</Title>
//           </Col>
//           <Col>
//             <Button 
//               type="primary" 
//               icon={<PlusOutlined />} 
//               onClick={showModal}
//             >
//               新建用户
//             </Button>
//           </Col>
//         </Row>

//         <Tabs 
//           activeKey={activeTab} 
//           onChange={(key) => setActiveTab(key as 'all' | 'admin' | 'crm')}
//           className="mb-4"
//           items={items}
//         />

//         <Table
//           columns={columns}
//           dataSource={filteredUsers}
//           loading={loading}
//           rowKey="id"
//           pagination={{
//             pageSize: 10,
//           }}
//         />
//       </Card>

//       {/* 创建用户模态框 */}
//       <Modal
//         title="创建用户"
//         open={isModalVisible}
//         onCancel={handleCancel}
//         footer={null}
//         width={800}
//       >
//         <Form
//           form={form}
//           layout="vertical"
//           onFinish={onFinish}
//         >
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="username"
//                 label="用户名"
//                 rules={[{ required: true, message: '请输入用户名' }]}
//               >
//                 <Input placeholder="请输入用户名" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="phone"
//                 label="手机号"
//                 rules={[{ required: true, message: '请输入手机号' }]}
//               >
//                 <Input placeholder="请输入手机号" />
//               </Form.Item>
//             </Col>
//           </Row>

//           <Row gutter={16}>
            
//             <Col span={12}>
//               <Form.Item
//                 name="password"
//                 label="密码"
//                 rules={[{ required: true, message: '请输入密码' }]}
//               >
//                 <Input.Password placeholder="请输入密码" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="email"
//                 label="邮箱"
//                 rules={[{ required: false, message: '请输入邮箱' }]}
//               >
//                 <Input placeholder="请输入邮箱" />
//               </Form.Item>
//             </Col>
//           </Row>

//           <Row gutter={16}>
            
//             <Col span={12}>
//               <Form.Item
//                 name="user_type"
//                 label="用户类型"
//                 rules={[{ required: true, message: '请选择用户类型' }]}
//               >
//                 <Select 
//                   placeholder="请选择用户类型"
//                   onChange={(value) => setUserType(value)}
//                 >
//                   <Option value="admin">管理员</Option>
//                   <Option value="crm">CRM用户</Option>
//                 </Select>
//               </Form.Item>
//             </Col>
//           </Row>

//           <Form.Item
//             name="is_active"
//             label="状态"
//             valuePropName="checked"
//           >
//             <Switch 
//               checkedChildren="启用" 
//               unCheckedChildren="禁用" 
//               defaultChecked 
//             />
//           </Form.Item>

//           {userType === 'admin' && (
//             <Form.Item
//               name="is_superuser"
//               label="超级管理员"
//               valuePropName="checked"
//             >
//               <Switch 
//                 checkedChildren="是" 
//                 unCheckedChildren="否" 
//               />
//             </Form.Item>
//           )}

//           <Form.Item>
//             <Space>
//               <Button type="primary" htmlType="submit">
//                 创建
//               </Button>
//               <Button onClick={handleCancel}>取消</Button>
//             </Space>
//           </Form.Item>
//         </Form>
//       </Modal>

//       {/* 编辑用户模态框 */}
//       <Modal
//         title="编辑用户"
//         open={isEditModalVisible}
//         onCancel={handleEditCancel}
//         footer={null}
//         width={800}
//       >
//         <Form
//           form={editForm}
//           layout="vertical"
//           onFinish={onEditFinish}
//         >
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="username"
//                 label="用户名"
//                 rules={[{ required: true, message: '请输入用户名' }]}
//               >
//                 <Input placeholder="请输入用户名" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="phone"
//                 label="手机号"
//                 rules={[{ required: true, message: '请输入手机号' }]}
//               >
//                 <Input placeholder="请输入手机号" />
//               </Form.Item>
//             </Col>
//           </Row>

//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="password"
//                 label="新密码"
//               >
//                 <Input.Password placeholder="留空则不修改密码" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="email"
//                 label="邮箱"
//               >
//                 <Input placeholder="请输入邮箱" />
//               </Form.Item>
//             </Col>
//             {/* <Col span={12}>
//               <Form.Item
//                 name="fullName"
//                 label="全名"
//               >
//                 <Input placeholder="请输入全名" />
//               </Form.Item>
//             </Col> */}
//           </Row>

//           <Row gutter={16}>
            
//             <Col span={12}>
//               <Form.Item
//                 name="isActive"
//                 label="状态"
//                 valuePropName="checked"
//               >
//                 <Switch checkedChildren="启用" unCheckedChildren="禁用" />
//               </Form.Item>
//             </Col>
//           </Row>

//           <Row gutter={16}>
//             <Col span={12}>
            
//               <Form.Item
//                 name="isSuperuser"
//                 label="超级用户"
//                 valuePropName="checked"
//               >
//                 <Switch checkedChildren="是" unCheckedChildren="否" />
//               </Form.Item>
              
//             </Col>
//           </Row>

//           <Form.Item
//             name="userType"
//             label="用户类型"
//             rules={[{ required: true, message: '请选择用户类型' }]}
//           >
//             <Select 
//               placeholder="请选择用户类型"
//               onChange={(value) => {
//               // 同步更新userType状态
//               setUserType(value);
//               }}
//             >
//               <Option value="admin">管理员</Option>
//               <Option value="crm">CRM用户</Option>
//             </Select>
//           </Form.Item>

//           {editingUser?.user_type === 'admin' ? (
//             <Form.Item
//               name="roles"
//               label="角色"
//             >
//               <Select mode="multiple" placeholder="请选择角色">
//                 <Option value={1}>超级管理员</Option>
//                 <Option value={2}>管理员</Option>
//                 <Option value={3}>普通用户</Option>
//               </Select>
//             </Form.Item>
//           ) : (
//             <Row gutter={16}>
//               <Col span={12}>
//                 <Form.Item
//                   name="department"
//                   label="部门"
//                 >
//                   <Input placeholder="请输入部门" />
//                 </Form.Item>
//               </Col>
//               <Col span={12}>
//                 <Form.Item
//                   name="position"
//                   label="职位"
//                 >
//                   <Input placeholder="请输入职位" />
//                 </Form.Item>
//               </Col>
//             </Row>
//           )}

//           <Form.Item>
//             <Space>
//               <Button type="primary" htmlType="submit">
//                 更新
//               </Button>
//               <Button onClick={handleEditCancel}>取消</Button>
//             </Space>
//           </Form.Item>
//         </Form>
//       </Modal>
//     </div>
//   );
// };

// export default UserManagement;










// import React, { useEffect, useState } from 'react';
// import {
//   Table,
//   Button,
//   Space,
//   Modal,
//   Form,
//   Input,
//   Switch,
//   Select,
//   message,
//   Card,
//   Row,
//   Col,
//   Typography,
//   Tabs,
//   Tag,
//   Popconfirm
// } from 'antd';
// import {
//   PlusOutlined,
//   EditOutlined,
//   DeleteOutlined
// } from '@ant-design/icons';
// import { useAppSelector, useAppDispatch } from '@/hooks/redux';
// import { fetchUsers, createUser, updateUser, deleteUser } from '@/store/slices/usersSlice';
// import { User } from '@/types';


// const { Title } = Typography;
// const { TabPane } = Tabs;
// const { Option } = Select;



// const UserManagement: React.FC = () => {
//   const [form] = Form.useForm();
//   const [editForm] = Form.useForm();
//   const [isModalVisible, setIsModalVisible] = useState(false);
//   const [isEditModalVisible, setIsEditModalVisible] = useState(false);
//   const [editingUser, setEditingUser] = useState<User | null>(null);
//   const [userType, setUserType] = useState<'admin' | 'crm'>('admin');
//   const [activeTab, setActiveTab] = useState<'all' | 'admin' | 'crm'>('all');
  
//   const dispatch = useAppDispatch();
//   const { users, loading, error } = useAppSelector(state => state.users);

//   useEffect(() => {
//     dispatch(fetchUsers());
//   }, [dispatch]);

//   useEffect(() => {
//     if (error) {
//       message.error(error);
//     }
//   }, [error]);

//   const showModal = () => {
//     form.resetFields();
//     setIsModalVisible(true);
//   };

//   const showEditModal = (user: User) => {
//     setEditingUser(user);
//     setUserType(user.user_type as 'admin' | 'crm');
//     editForm.setFieldsValue({
//       ...user,
//       password: ''
//     });
//     setIsEditModalVisible(true);
//   };

//   const handleCancel = () => {
//     setIsModalVisible(false);
//     form.resetFields();
//   };

//   const handleEditCancel = () => {
//     setIsEditModalVisible(false);
//     setEditingUser(null);
//     editForm.resetFields();
//   };

//   const onFinish = async (values: any) => {
//     try {
//       await dispatch(createUser({ ...values, user_type: userType })).unwrap();
//       message.success('用户创建成功');
//       setIsModalVisible(false);
//       form.resetFields();
//       dispatch(fetchUsers());
//     } catch (err: any) {
//       message.error(err.message || '创建失败');
//     }
//   };

//   const onEditFinish = async (values: any) => {
//     try {
//       if (editingUser) {
//         await dispatch(updateUser({ 
//           id: editingUser.id, 
//           data: { ...values, password: values.password || undefined, user_type: editingUser.user_type } 
//         })).unwrap();
//         message.success('用户更新成功');
//         setIsEditModalVisible(false);
//         setEditingUser(null);
//         editForm.resetFields();
//         dispatch(fetchUsers());
//       }
//     } catch (err: any) {
//       message.error(err.message || '更新失败');
//     }
//   };

//   const handleDelete = async (user: User) => {
//     try {
//       await dispatch(deleteUser(user.id)).unwrap();
//       message.success('用户删除成功');
//       dispatch(fetchUsers());
//     } catch (err: any) {
//       message.error(err.message || '删除失败');
//     }
//   };

//   const getUserTypeTag = (type: string) => {
//     switch (type) {
//       case 'admin':
//         return <Tag color="blue">管理员</Tag>;
//       case 'crm':
//         return <Tag color="green">CRM用户</Tag>;
//       default:
//         return <Tag color="default">未知</Tag>;
//     }
//   };

//   const getRoleDisplay = (user: User) => {
//     if (user.user_type === 'admin') {
//       return user.roles ? user.roles.map(r => r.name).join(', ') : '-';
//     } else {
//       return user.is_superuser ? '超级用户' : '普通用户';
//     }
//   };

//   const columns = [
//     {
//       title: 'ID',
//       dataIndex: 'id',
//       key: 'id',
//     },
//     {
//       title: '用户名',
//       dataIndex: 'username',
//       key: 'username',
//     },
//     {
//       title: '邮箱',
//       dataIndex: 'email',
//       key: 'email',
//     },
//     {
//       title: '全名',
//       dataIndex: 'full_name',
//       key: 'full_name',
//     },
//     {
//       title: '手机号',
//       dataIndex: 'phone',
//       key: 'phone',
//     },
//     {
//       title: '角色/权限',
//       key: 'roles',
//       render: (_: any, record: User) => getRoleDisplay(record),
//     },
//     {
//       title: '类型',
//       key: 'user_type',
//       render: (_: any, record: User) => getUserTypeTag(record.user_type),
//     },
//     {
//       title: '状态',
//       dataIndex: 'is_active',
//       key: 'is_active',
//       render: (is_active: boolean) => (
//         is_active ? <Tag color="success">启用</Tag> : <Tag color="error">禁用</Tag>
//       )
//     },
//     {
//       title: '创建时间',
//       dataIndex: 'created_at',
//       key: 'created_at',
//       render: (created_at: string) => new Date(created_at).toLocaleDateString(),
//     },
//     {
//       title: '操作',
//       key: 'action',
//       render: (_: any, record: User) => (
//         <Space size="middle">
//           <Button 
//             type="primary" 
//             icon={<EditOutlined />} 
//             size="small"
//             onClick={() => showEditModal(record)}
//           >
//             编辑
//           </Button>
//           <Popconfirm
//             title="确认删除"
//             description={`确定要删除用户"${record.username}"吗？`}
//             onConfirm={() => handleDelete(record)}
//             okText="确认"
//             cancelText="取消"
//           >
//             <Button 
//               danger 
//               icon={<DeleteOutlined />} 
//               size="small"
//             >
//               删除
//             </Button>
//           </Popconfirm>
//         </Space>
//       ),
//     },
//   ];

//   // 根据标签页筛选用户
//   const filteredUsers = users.filter(user => {
//     if (activeTab === 'all') return true;
//     return user.user_type === activeTab;
//   });

//   return (
//     <div className="p-4">
//       <Card>
//         <Row justify="space-between" align="middle" className="mb-4">
//           <Col>
//             <Title level={3} className="!mb-0">用户管理</Title>
//           </Col>
//           <Col>
//             <Button 
//               type="primary" 
//               icon={<PlusOutlined />}
//               onClick={showModal}
//             >
//               创建用户
//             </Button>
//           </Col>
//         </Row>

//         <Tabs 
//           activeKey={activeTab} 
//           onChange={(key) => setActiveTab(key as 'all' | 'admin' | 'crm')}
//           className="mb-4"
//         >
//           <TabPane tab="全部用户" key="all" />
//           <TabPane tab="管理员用户" key="admin" />
//           <TabPane tab="CRM用户" key="crm" />
//         </Tabs>

//         <Table
//           dataSource={filteredUsers}
//           columns={columns}
//           rowKey="id"
//           loading={loading}
//           pagination={{
//             pageSize: 10,
//             showSizeChanger: true,
//             showQuickJumper: true,
//           }}
//         />
//       </Card>

//       {/* 创建用户模态框 */}
//       <Modal
//         title="创建用户"
//         open={isModalVisible}
//         onCancel={handleCancel}
//         footer={null}
//         width={800}
//       >
//         <Tabs 
//           activeKey={userType} 
//           onChange={(key) => setUserType(key as 'admin' | 'crm')}
//         >
//           <TabPane tab="管理员用户" key="admin" />
//           <TabPane tab="CRM用户" key="crm" />
//         </Tabs>
        
//         <Form
//           form={form}
//           layout="vertical"
//           onFinish={onFinish}
//         >
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="username"
//                 label="用户名"
//                 rules={[{ required: true, message: '请输入用户名' }]}
//               >
//                 <Input placeholder="请输入用户名" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="phone"
//                 label="手机号"
//                 rules={[{ required: true, message: '请输入手机号' }]}
//               >
//                 <Input placeholder="请输入手机号" />
//               </Form.Item>
//             </Col>
//           </Row>

//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="email"
//                 label="邮箱"
//               >
//                 <Input placeholder="请输入邮箱" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="full_name"
//                 label="全名"
//               >
//                 <Input placeholder="请输入全名" />
//               </Form.Item>
//             </Col>
//           </Row>

//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="password"
//                 label="密码"
//                 rules={[{ required: true, message: '请输入密码' }]}
//               >
//                 <Input.Password placeholder="请输入密码" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="is_active"
//                 label="状态"
//                 valuePropName="checked"
//                 initialValue={true}
//               >
//                 <Switch checkedChildren="启用" unCheckedChildren="禁用" />
//               </Form.Item>
//             </Col>
//           </Row>

//           {userType === 'admin' ? (
//             <>
//               <Row gutter={16}>
//                 <Col span={12}>
//                   <Form.Item
//                     name="is_superuser"
//                     label="超级管理员"
//                     valuePropName="checked"
//                     initialValue={false}
//                   >
//                     <Switch checkedChildren="是" unCheckedChildren="否" />
//                   </Form.Item>
//                 </Col>
//               </Row>
//               <Form.Item
//                 name="roles"
//                 label="角色"
//               >
//                 <Select mode="multiple" placeholder="请选择角色">
//                   <Option value={1}>超级管理员</Option>
//                   <Option value={2}>管理员</Option>
//                   <Option value={3}>普通用户</Option>
//                 </Select>
//               </Form.Item>
//             </>
//           ) : (
//             <Row gutter={16}>
//               <Col span={12}>
//                 <Form.Item
//                   name="department"
//                   label="部门"
//                 >
//                   <Input placeholder="请输入部门" />
//                 </Form.Item>
//               </Col>
//               <Col span={12}>
//                 <Form.Item
//                   name="position"
//                   label="职位"
//                 >
//                   <Input placeholder="请输入职位" />
//                 </Form.Item>
//               </Col>
//             </Row>
//           )}

//           <Form.Item>
//             <Space>
//               <Button type="primary" htmlType="submit">
//                 创建
//               </Button>
//               <Button onClick={handleCancel}>取消</Button>
//             </Space>
//           </Form.Item>
//         </Form>
//       </Modal>

//       {/* 编辑用户模态框 */}
//       <Modal
//         title="编辑用户"
//         open={isEditModalVisible}
//         onCancel={handleEditCancel}
//         footer={null}
//         width={800}
//       >
//         <Form
//           form={editForm}
//           layout="vertical"
//           onFinish={onEditFinish}
//         >
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="username"
//                 label="用户名"
//                 rules={[{ required: true, message: '请输入用户名' }]}
//               >
//                 <Input placeholder="请输入用户名" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="phone"
//                 label="手机号"
//                 rules={[{ required: true, message: '请输入手机号' }]}
//               >
//                 <Input placeholder="请输入手机号" />
//               </Form.Item>
//             </Col>
//           </Row>

//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="email"
//                 label="邮箱"
//               >
//                 <Input placeholder="请输入邮箱" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="full_name"
//                 label="全名"
//               >
//                 <Input placeholder="请输入全名" />
//               </Form.Item>
//             </Col>
//           </Row>

//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="password"
//                 label="新密码"
//               >
//                 <Input.Password placeholder="留空则不修改密码" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="is_active"
//                 label="状态"
//                 valuePropName="checked"
//               >
//                 <Switch checkedChildren="启用" unCheckedChildren="禁用" />
//               </Form.Item>
//             </Col>
//           </Row>

//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="is_superuser"
//                 label="超级用户"
//                 valuePropName="checked"
//               >
//                 <Switch checkedChildren="是" unCheckedChildren="否" />
//               </Form.Item>
//             </Col>
//           </Row>

//           {editingUser?.user_type === 'admin' ? (
//             <Form.Item
//               name="roles"
//               label="角色"
//             >
//               <Select mode="multiple" placeholder="请选择角色">
//                 <Option value={1}>超级管理员</Option>
//                 <Option value={2}>管理员</Option>
//                 <Option value={3}>普通用户</Option>
//               </Select>
//             </Form.Item>
//           ) : (
//             <Row gutter={16}>
//               <Col span={12}>
//                 <Form.Item
//                   name="department"
//                   label="部门"
//                 >
//                   <Input placeholder="请输入部门" />
//                 </Form.Item>
//               </Col>
//               <Col span={12}>
//                 <Form.Item
//                   name="position"
//                   label="职位"
//                 >
//                   <Input placeholder="请输入职位" />
//                 </Form.Item>
//               </Col>
//             </Row>
//           )}

//           <Form.Item>
//             <Space>
//               <Button type="primary" htmlType="submit">
//                 更新
//               </Button>
//               <Button onClick={handleEditCancel}>取消</Button>
//             </Space>
//           </Form.Item>
//         </Form>
//       </Modal>
//     </div>
//   );
// };

// export default UserManagement;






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
  TreeSelect,
  Card,
  Row,
  Col,
  Typography
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined
} from '@ant-design/icons';
import { useAppSelector, useAppDispatch } from '@/hooks/redux';
import { fetchMenuItems, createMenuItem, updateMenuItem, deleteMenuItem } from '@/store/slices/menuSlice';
import { MenuItem, MenuFormData } from '@/types';

const { Title } = Typography;
const { Option } = Select;

const MenuManagement: React.FC = () => {
  const [form] = Form.useForm();
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingMenu, setEditingMenu] = useState<MenuItem | null>(null);
  const [menuTree, setMenuTree] = useState<any[]>([]);
  
  const dispatch = useAppDispatch();
  const { items: menus, loading, error } = useAppSelector(state => state.menu);

  useEffect(() => {
    dispatch(fetchMenuItems({ userType: 'admin', includeHidden: true }));
  }, [dispatch]);

  useEffect(() => {
    if (error) {
      message.error(error);
    }
  }, [error]);

  useEffect(() => {
    // 构建树形选择器数据
    const buildTreeData = (menuItems: MenuItem[]): any[] => {
      return menuItems.map(item => ({
        title: item.name,
        value: item.id,
        children: item.children ? buildTreeData(item.children) : []
      }));
    };
    
    setMenuTree(buildTreeData(menus));
  }, [menus]);

  const showModal = (menu?: MenuItem) => {
    if (menu) {
      setEditingMenu(menu);
      form.setFieldsValue({
        ...menu,
        parent_id: menu.parentId || undefined
      });
    } else {
      setEditingMenu(null);
      form.resetFields();
    }
    setIsModalVisible(true);
  };

  const handleCancel = () => {
    setIsModalVisible(false);
    setEditingMenu(null);
    form.resetFields();
  };

  const onFinish = async (values: MenuFormData) => {
    try {
      if (editingMenu) {
        // 更新菜单
        await dispatch(updateMenuItem({ id: editingMenu.id, data: values })).unwrap();
        message.success('菜单更新成功');
      } else {
        // 创建菜单
        await dispatch(createMenuItem(values)).unwrap();
        message.success('菜单创建成功');
      }
      setIsModalVisible(false);
      form.resetFields();
      dispatch(fetchMenuItems({ userType: 'admin', includeHidden: true }));
    } catch (err: any) {
      message.error(err.message || '操作失败');
    }
  };

  const handleDelete = (menu: MenuItem) => {
    Modal.confirm({
      title: '确认删除',
      content: `确定要删除菜单"${menu.name}"吗？`,
      onOk: async () => {
        try {
          await dispatch(deleteMenuItem(menu.id)).unwrap();
          message.success('菜单删除成功');
          dispatch(fetchMenuItems({ userType: 'admin', includeHidden: true }));
        } catch (err: any) {
          message.error(err.message || '删除失败');
        }
      }
    });
  };

  // 处理菜单可编辑属性变更
  const handleEditableChange = async (menuId: number, isEditable: boolean, isDeletable: boolean) => {
    try {
      // 导入api
      const { default: api } = await import('@/services/api');
      await api.patch(`/admin/menus/${menuId}/editable`, null, {
        params: {
          is_editable: isEditable,
          is_deletable: isDeletable
        }
      });
      message.success('菜单属性更新成功');
      // 重新加载菜单数据
      dispatch(fetchMenuItems({ userType: 'admin', includeHidden: true }));
    } catch (error: any) {
      console.error('更新菜单属性失败:', error);
      message.error('更新菜单属性失败: ' + (error.response?.data?.detail || error.message));
      // 重新加载菜单数据，恢复原始状态
      dispatch(fetchMenuItems({ userType: 'admin', includeHidden: true }));
    }
  };

  const columns = [
    {
      title: '菜单名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '路径',
      dataIndex: 'path',
      key: 'path',
    },
    {
      title: '组件',
      dataIndex: 'component',
      key: 'component',
    },
    {
      title: '图标',
      dataIndex: 'icon',
      key: 'icon',
    },
    {
      title: '用户类型',
      dataIndex: 'user_type',
      key: 'user_type',
    },
    {
      title: '来源',
      dataIndex: 'source',
      key: 'source',
      render: (source: string) => (
        <span>{source === 'code' ? '代码注册' : '接口创建'}</span>
      )
    },
    {
      title: '可编辑',
      dataIndex: 'isEditable',
      key: 'isEditable',
      render: (isEditable: boolean, record: MenuItem) => (
        <Switch
          checked={isEditable}
          onChange={(checked) => handleEditableChange(record.id, checked, record.isDeletable)}
        />
      )
    },
    {
      title: '可删除',
      dataIndex: 'isDeletable',
      key: 'isDeletable',
      render: (isDeletable: boolean, record: MenuItem) => (
        <Switch
          checked={isDeletable}
          onChange={(checked) => handleEditableChange(record.id, record.isEditable, checked)}
        />
      )
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: MenuItem) => (
        <Space size="middle">
          <Button 
            type="primary" 
            icon={<EyeOutlined />} 
            size="small"
            onClick={() => showModal(record)}
          >
            查看
          </Button>
          {record.isEditable && (
            <Button 
              icon={<EditOutlined />} 
              size="small"
              onClick={() => showModal(record)}
            >
              编辑
            </Button>
          )}
          {record.isDeletable && (
            <Button 
              danger 
              icon={<DeleteOutlined />} 
              size="small"
              onClick={() => handleDelete(record)}
            >
              删除
            </Button>
          )}
        </Space>
      ),
    },
  ];

  // 将嵌套菜单展平为表格数据
  const flattenMenus = (menuItems: MenuItem[]): MenuItem[] => {
    let result: MenuItem[] = [];
    menuItems.forEach(item => {
      result.push(item);
      if (item.children && item.children.length > 0) {
        result = result.concat(flattenMenus(item.children));
      }
    });
    return result;
  };

  const flattenedMenus = flattenMenus(menus);

  return (
    <div className="p-4">
      <Card>
        <Row justify="space-between" align="middle" className="mb-4">
          <Col>
            <Title level={3} className="!mb-0">菜单管理</Title>
          </Col>
          <Col>
            <Button 
              type="primary" 
              icon={<PlusOutlined />}
              onClick={() => showModal()}
            >
              新建菜单
            </Button>
          </Col>
        </Row>

        <Table
          dataSource={flattenedMenus}
          columns={columns}
          rowKey={(record) => `${record.id}-${record.code}-${record.path}`} // 使用组合键确保唯一性
          loading={loading}
          pagination={false}
        />
      </Card>

      <Modal
        title={editingMenu ? "编辑菜单" : "新建菜单"}
        open={isModalVisible}
        onCancel={handleCancel}
        footer={null}
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={onFinish}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="name"
                label="菜单名称"
                rules={[{ required: true, message: '请输入菜单名称' }]}
              >
                <Input placeholder="请输入菜单名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="code"
                label="菜单代码"
                rules={[{ required: true, message: '请输入菜单代码' }]}
              >
                <Input placeholder="请输入菜单代码" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="path"
                label="路由路径"
                rules={[{ required: true, message: '请输入路由路径' }]}
              >
                <Input placeholder="请输入路由路径" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="component"
                label="前端组件"
              >
                <Input placeholder="请输入前端组件路径" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="icon"
                label="图标"
              >
                <Input placeholder="请输入图标名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="parent_id"
                label="父级菜单"
              >
                <TreeSelect
                  treeData={menuTree}
                  placeholder="请选择父级菜单"
                  allowClear
                  treeDefaultExpandAll
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="order"
                label="排序"
                initialValue={0}
              >
                <Input type="number" placeholder="请输入排序值" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="user_type"
                label="用户类型"
                initialValue="admin"
              >
                <Select>
                  <Option value="admin">管理员</Option>
                  <Option value="user">普通用户</Option>
                  <Option value="both">两者都可</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="source"
                label="菜单来源"
                initialValue="api"
              >
                <Select>
                  <Option value="code">代码注册</Option>
                  <Option value="api">接口创建</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="redirect"
                label="重定向路径"
              >
                <Input placeholder="请输入重定向路径" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="is_active"
                label="是否激活"
                valuePropName="checked"
                initialValue={true}
              >
                <Switch />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="is_editable"
                label="可编辑"
                valuePropName="checked"
                initialValue={true}
              >
                <Switch />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="is_deletable"
                label="可删除"
                valuePropName="checked"
                initialValue={true}
              >
                <Switch />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
          name="hidden"
          label="是否隐藏"
          valuePropName="checked"
          initialValue={false}
        >
          <Switch />
        </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                {editingMenu ? '更新' : '创建'}
              </Button>
              <Button onClick={handleCancel}>取消</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default MenuManagement;
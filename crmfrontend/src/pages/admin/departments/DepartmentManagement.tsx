import React, { useState, useEffect } from 'react';
import { Button, Table, Modal, Form, Input, Switch, message, Space, Card, Tree } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import { Department ,TreeDataNode} from '@/types';
import departmentService from '@/services/departmentService';

// const { TreeNode } = Tree;



const DepartmentManagement: React.FC = () => {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    fetchDepartments();
  }, []);

  const fetchDepartments = async () => {
    try {
      setLoading(true);
      const data = await departmentService.getDepartmentTree();
      setDepartments(data);
    } catch (error: any) {
      console.error('获取部门列表失败:', error);
      message.error('获取部门列表失败: ' + (error.response?.data?.detail || error.message || '未知错误'));
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingDepartment(null);
    form.resetFields();
    setIsModalVisible(true);
  };

  const handleEdit = (department: Department) => {
    setEditingDepartment(department);
    form.setFieldsValue({
      name: department.name,
      code: department.code,
      description: department.description,
      parent_id: department.parentId,
      order: department.order,
      is_active: department.isActive
    });
    setIsModalVisible(true);
  };

  const handleDelete = (department: Department) => {
    Modal.confirm({
      title: '确认删除',
      content: `确定要删除部门 "${department.name}" 吗？此操作将同时删除其所有子部门。`,
      icon: <ExclamationCircleOutlined />,
      okText: '确认',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        try {
          await departmentService.deleteDepartment(department.id);
          message.success('删除成功');
          fetchDepartments();
        } catch (error: any) {
          console.error('删除失败:', error);
          message.error('删除失败: ' + (error.response?.data?.detail || error.message || '未知错误'));
        }
      }
    });
  };

  const handleModalOk = async () => {
    try {
      const values = await form.validateFields();
      
      if (editingDepartment) {
        // 更新部门
        await departmentService.updateDepartment(editingDepartment.id, values);
        message.success('更新成功');
      } else {
        // 创建部门
        await departmentService.createDepartment(values);
        message.success('创建成功');
      }
      
      setIsModalVisible(false);
      form.resetFields();
      fetchDepartments();
    } catch (error: any) {
      console.error('操作失败:', error);
      message.error('操作失败: ' + (error.response?.data?.detail || error.message || '未知错误'));
    }
  };

  const handleModalCancel = () => {
    setIsModalVisible(false);
    form.resetFields();
  };

  const convertToTreeData = (departments: Department[]): TreeDataNode[] => {
    return departments.map(item => ({
      title: item.name,
      key: item.id.toString(),
      children: item.children ? convertToTreeData(item.children) : []
    }));
  };

  const columns = [
    {
      title: '部门名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '部门代码',
      dataIndex: 'code',
      key: 'code',
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      render: (text: string | null) => text || '-',
    },
    {
      title: '排序',
      dataIndex: 'order',
      key: 'order',
    },
    {
      title: '状态',
      dataIndex: 'is_active',
      key: 'is_active',
      render: (is_active: boolean) => (
        <Switch checked={is_active} disabled />
      ),
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Department) => (
        <Space size="middle">
          <Button 
            type="primary" 
            icon={<EditOutlined />} 
            onClick={() => handleEdit(record)}
            size="small"
          >
            编辑
          </Button>
          <Button 
            danger 
            icon={<DeleteOutlined />} 
            onClick={() => handleDelete(record)}
            size="small"
          >
            删除
          </Button>
        </Space>
      ),
    },
  ];

  const treeData = convertToTreeData(departments);

  return (
    <div className="p-4 md:p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold mb-4">部门管理</h1>
        <div className="flex justify-between items-center mb-4">
          <p className="text-gray-600">管理系统中的部门组织架构</p>
          <Button 
            type="primary" 
            icon={<PlusOutlined />} 
            onClick={handleCreate}
          >
            新建部门
          </Button>
        </div>
      </div>

      <Card className="shadow mb-6">
        <Tree
          treeData={treeData}
          defaultExpandAll
          height={400}
        />
      </Card>

      <Card className="shadow">
        <Table
          columns={columns}
          dataSource={departments}
          loading={loading}
          rowKey="id"
          pagination={false}
        />
      </Card>

      <Modal
        title={editingDepartment ? "编辑部门" : "新建部门"}
        open={isModalVisible}
        onOk={handleModalOk}
        onCancel={handleModalCancel}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label="部门名称"
            rules={[{ required: true, message: '请输入部门名称' }]}
          >
            <Input placeholder="请输入部门名称" />
          </Form.Item>
          
          <Form.Item
            name="code"
            label="部门代码"
            rules={[{ required: true, message: '请输入部门代码' }]}
          >
            <Input placeholder="请输入部门代码" />
          </Form.Item>
          
          <Form.Item
            name="description"
            label="描述"
          >
            <Input.TextArea placeholder="请输入描述" />
          </Form.Item>
          
          <Form.Item
            name="order"
            label="排序"
            initialValue={0}
          >
            <Input type="number" />
          </Form.Item>
          
          <Form.Item
            name="is_active"
            label="状态"
            valuePropName="checked"
            initialValue={true}
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default DepartmentManagement;
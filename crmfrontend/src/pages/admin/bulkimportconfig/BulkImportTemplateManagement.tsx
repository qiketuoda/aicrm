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
  Tag,
  Popconfirm
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined
} from '@ant-design/icons';
import { bulkImportConfigService } from '@/services/bulkImportConfigService';

const { Title } = Typography;
const { Option } = Select;

interface FieldDefinition {
  name: string;
  code: string;
  data_type: string;
  is_required: boolean;
  description?: string;
  default_value?: any;
  validation_rule?: string;
}

interface BulkImportTemplate {
  id: number;
  name: string;
  code: string;
  entity_type: string;
  description?: string;
  field_config: FieldDefinition[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
  page_path?: string;
  menu_label?: string;
  menu_icon?: string;
  component?: string;
}

const BulkImportTemplateManagement: React.FC = () => {
  const [form] = Form.useForm();
  const [fieldForm] = Form.useForm();
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isFieldModalVisible, setIsFieldModalVisible] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<BulkImportTemplate | null>(null);
  const [templates, setTemplates] = useState<BulkImportTemplate[]>([]);
  const [loading, setLoading] = useState(false);
  const [fields, setFields] = useState<FieldDefinition[]>([]);

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      setLoading(true);
      const data = await bulkImportConfigService.getAllTemplates();
      setTemplates(data);
    } catch (error) {
      message.error('获取模板列表失败');
    } finally {
      setLoading(false);
    }
  };

  const showModal = () => {
    form.resetFields();
    setFields([]);
    setEditingTemplate(null);
    setIsModalVisible(true);
  };

  const showEditModal = (template: BulkImportTemplate) => {
    setEditingTemplate(template);
    setFields(template.field_config);
    form.setFieldsValue({
      ...template
    });
    setIsModalVisible(true);
  };

  const handleCancel = () => {
    setIsModalVisible(false);
    form.resetFields();
    setEditingTemplate(null);
  };

  const handleFieldCancel = () => {
    setIsFieldModalVisible(false);
    fieldForm.resetFields();
  };

  const showFieldModal = (field?: FieldDefinition) => {
    if (field) {
      fieldForm.setFieldsValue(field);
    } else {
      fieldForm.resetFields();
    }
    setIsFieldModalVisible(true);
  };

  const handleAddField = (values: FieldDefinition) => {
    if (editingTemplate) {
      // 编辑模式下更新字段
      const index = fields.findIndex(f => f.code === values.code);
      if (index >= 0) {
        const newFields = [...fields];
        newFields[index] = values;
        setFields(newFields);
      } else {
        setFields([...fields, values]);
      }
    } else {
      // 新增模式下添加字段
      setFields([...fields, values]);
    }
    setIsFieldModalVisible(false);
    fieldForm.resetFields();
  };

  const handleRemoveField = (code: string) => {
    setFields(fields.filter(field => field.code !== code));
  };

  const onFinish = async (values: any) => {
    try {
      const templateData = {
        ...values,
        field_config: fields
      };

      if (editingTemplate) {
        await bulkImportConfigService.updateTemplate(editingTemplate.id, templateData);
        message.success('模板更新成功');
      } else {
        await bulkImportConfigService.createTemplate(templateData);
        message.success('模板创建成功');
      }
      
      setIsModalVisible(false);
      form.resetFields();
      setFields([]);
      fetchTemplates();
    } catch (error: any) {
      message.error(error.message || '操作失败');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await bulkImportConfigService.deleteTemplate(id);
      message.success('模板删除成功');
      fetchTemplates();
    } catch (error: any) {
      message.error(error.message || '删除失败');
    }
  };

  const columns: ColumnsType<BulkImportTemplate> = [
    {
      title: '模板名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '模板编码',
      dataIndex: 'code',
      key: 'code',
    },
    {
      title: '实体类型',
      dataIndex: 'entity_type',
      key: 'entity_type',
    },
    {
      title: '字段数量',
      key: 'field_count',
      render: (_, record) => record.field_config.length,
    },
    {
      title: '状态',
      dataIndex: 'is_active',
      key: 'is_active',
      render: (is_active: boolean) => (
        is_active ? <Tag color="success">启用</Tag> : <Tag color="error">禁用</Tag>
      )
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
      render: (_, record) => (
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
            description={`确定要删除模板"${record.name}"吗？`}
            onConfirm={() => handleDelete(record.id)}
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

  return (
    <div>
      <Card>
        <Row justify="space-between" align="middle">
          <Col>
            <Title level={3}>批量导入模板管理</Title>
          </Col>
          <Col>
            <Button 
              type="primary" 
              icon={<PlusOutlined />} 
              onClick={showModal}
            >
              新建模板
            </Button>
          </Col>
        </Row>

        <Table
          columns={columns}
          dataSource={templates}
          loading={loading}
          rowKey="id"
          pagination={{
            pageSize: 10,
          }}
        />
      </Card>

      {/* 创建/编辑模板模态框 */}
      <Modal
        title={editingTemplate ? "编辑模板" : "新建模板"}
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
                name="name"
                label="模板名称"
                rules={[{ required: true, message: '请输入模板名称' }]}
              >
                <Input placeholder="请输入模板名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="code"
                label="模板编码"
                rules={[{ required: true, message: '请输入模板编码' }]}
              >
                <Input placeholder="请输入模板编码" disabled={!!editingTemplate} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="entity_type"
                label="实体类型"
                rules={[{ required: true, message: '请选择实体类型' }]}
              >
                <Select placeholder="请选择实体类型">
                  <Option value="customer">客户</Option>
                  <Option value="contact">联系人</Option>
                  <Option value="contract">合同</Option>
                  <Option value="product">产品</Option>
                  <Option value="opportunity">商机</Option>
                  <Option value="user">用户</Option>
                  <Option value="department">部门</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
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
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="page_path"
                label="页面路径"
              >
                <Input placeholder="/crm/entity_type" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="menu_label"
                label="菜单标签"
              >
                <Input placeholder="菜单显示名称" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="menu_icon"
                label="菜单图标"
              >
                <Input placeholder="图标名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="component"
                label="页面组件"
              >
                <Input placeholder="组件名称" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="description"
            label="描述"
          >
            <Input.TextArea placeholder="请输入描述" rows={3} />
          </Form.Item>

          <Form.Item label="字段配置">
            <Space direction="vertical" style={{ width: '100%' }}>
              <Button onClick={() => showFieldModal()}>
                添加字段
              </Button>
              
              {fields.map((field, _index) => (
                <Row key={field.code} gutter={8} align="middle">
                  <Col span={6}>{field.name}</Col>
                  <Col span={4}>{field.code}</Col>
                  <Col span={4}>{field.data_type}</Col>
                  <Col span={4}>
                    {field.is_required ? <Tag color="red">必填</Tag> : ''}
                  </Col>
                  <Col span={6}>
                    <Space>
                      <Button 
                        size="small" 
                        onClick={() => showFieldModal(field)}
                      >
                        编辑
                      </Button>
                      <Button 
                        size="small" 
                        danger
                        onClick={() => handleRemoveField(field.code)}
                      >
                        删除
                      </Button>
                    </Space>
                  </Col>
                </Row>
              ))}
            </Space>
          </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                {editingTemplate ? '更新' : '创建'}
              </Button>
              <Button onClick={handleCancel}>取消</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* 字段配置模态框 */}
      <Modal
        title="字段配置"
        open={isFieldModalVisible}
        onCancel={handleFieldCancel}
        footer={null}
      >
        <Form
          form={fieldForm}
          layout="vertical"
          onFinish={handleAddField}
        >
          <Form.Item
            name="name"
            label="字段名称"
            rules={[{ required: true, message: '请输入字段名称' }]}
          >
            <Input placeholder="请输入字段名称" />
          </Form.Item>

          <Form.Item
            name="code"
            label="字段编码"
            rules={[{ required: true, message: '请输入字段编码' }]}
          >
            <Input placeholder="请输入字段编码" />
          </Form.Item>

          <Form.Item
            name="data_type"
            label="数据类型"
            rules={[{ required: true, message: '请选择数据类型' }]}
          >
            <Select placeholder="请选择数据类型">
              <Option value="string">字符串</Option>
              <Option value="integer">整数</Option>
              <Option value="float">浮点数</Option>
              <Option value="date">日期</Option>
              <Option value="boolean">布尔值</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="is_required"
            label="是否必填"
            valuePropName="checked"
          >
            <Switch checkedChildren="是" unCheckedChildren="否" />
          </Form.Item>

          <Form.Item
            name="description"
            label="字段说明"
          >
            <Input.TextArea placeholder="请输入字段说明" rows={2} />
          </Form.Item>

          <Form.Item
            name="default_value"
            label="默认值"
          >
            <Input placeholder="请输入默认值" />
          </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                确定
              </Button>
              <Button onClick={handleFieldCancel}>取消</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default BulkImportTemplateManagement;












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
//   Tag,
//   Popconfirm
// } from 'antd';
// import type { ColumnsType } from 'antd/es/table';
// import {
//   PlusOutlined,
//   EditOutlined,
//   DeleteOutlined
// } from '@ant-design/icons';
// import { bulkImportConfigService } from '@/services/bulkImportConfigService';

// const { Title } = Typography;
// const { Option } = Select;

// interface FieldDefinition {
//   name: string;
//   code: string;
//   data_type: string;
//   is_required: boolean;
//   description?: string;
//   default_value?: any;
//   validation_rule?: string;
// }

// interface BulkImportTemplate {
//   id: number;
//   name: string;
//   code: string;
//   entity_type: string;
//   description?: string;
//   field_config: FieldDefinition[];
//   is_active: boolean;
//   created_at: string;
//   updated_at: string;
// }

// const BulkImportTemplateManagement: React.FC = () => {
//   const [form] = Form.useForm();
//   const [fieldForm] = Form.useForm();
//   const [isModalVisible, setIsModalVisible] = useState(false);
//   const [isFieldModalVisible, setIsFieldModalVisible] = useState(false);
//   const [editingTemplate, setEditingTemplate] = useState<BulkImportTemplate | null>(null);
//   const [templates, setTemplates] = useState<BulkImportTemplate[]>([]);
//   const [loading, setLoading] = useState(false);
//   const [fields, setFields] = useState<FieldDefinition[]>([]);

//   useEffect(() => {
//     fetchTemplates();
//   }, []);

//   const fetchTemplates = async () => {
//     try {
//       setLoading(true);
//       const data = await bulkImportConfigService.getAllTemplates();
//       setTemplates(data);
//     } catch (error) {
//       message.error('获取模板列表失败');
//     } finally {
//       setLoading(false);
//     }
//   };

//   const showModal = () => {
//     form.resetFields();
//     setFields([]);
//     setEditingTemplate(null);
//     setIsModalVisible(true);
//   };

//   const showEditModal = (template: BulkImportTemplate) => {
//     setEditingTemplate(template);
//     setFields(template.field_config);
//     form.setFieldsValue({
//       ...template
//     });
//     setIsModalVisible(true);
//   };

//   const handleCancel = () => {
//     setIsModalVisible(false);
//     form.resetFields();
//     setEditingTemplate(null);
//   };

//   const handleFieldCancel = () => {
//     setIsFieldModalVisible(false);
//     fieldForm.resetFields();
//   };

//   const showFieldModal = (field?: FieldDefinition) => {
//     if (field) {
//       fieldForm.setFieldsValue(field);
//     } else {
//       fieldForm.resetFields();
//     }
//     setIsFieldModalVisible(true);
//   };

//   const handleAddField = (values: FieldDefinition) => {
//     if (editingTemplate) {
//       // 编辑模式下更新字段
//       const index = fields.findIndex(f => f.code === values.code);
//       if (index >= 0) {
//         const newFields = [...fields];
//         newFields[index] = values;
//         setFields(newFields);
//       } else {
//         setFields([...fields, values]);
//       }
//     } else {
//       // 新增模式下添加字段
//       setFields([...fields, values]);
//     }
//     setIsFieldModalVisible(false);
//     fieldForm.resetFields();
//   };

//   const handleRemoveField = (code: string) => {
//     setFields(fields.filter(field => field.code !== code));
//   };

//   const onFinish = async (values: any) => {
//     try {
//       const templateData = {
//         ...values,
//         field_config: fields
//       };

//       if (editingTemplate) {
//         await bulkImportConfigService.updateTemplate(editingTemplate.id, templateData);
//         message.success('模板更新成功');
//       } else {
//         await bulkImportConfigService.createTemplate(templateData);
//         message.success('模板创建成功');
//       }
      
//       setIsModalVisible(false);
//       form.resetFields();
//       setFields([]);
//       fetchTemplates();
//     } catch (error: any) {
//       message.error(error.message || '操作失败');
//     }
//   };

//   const handleDelete = async (id: number) => {
//     try {
//       await bulkImportConfigService.deleteTemplate(id);
//       message.success('模板删除成功');
//       fetchTemplates();
//     } catch (error: any) {
//       message.error(error.message || '删除失败');
//     }
//   };

//   const columns: ColumnsType<BulkImportTemplate> = [
//     {
//       title: '模板名称',
//       dataIndex: 'name',
//       key: 'name',
//     },
//     {
//       title: '模板编码',
//       dataIndex: 'code',
//       key: 'code',
//     },
//     {
//       title: '实体类型',
//       dataIndex: 'entity_type',
//       key: 'entity_type',
//     },
//     {
//       title: '字段数量',
//       key: 'field_count',
//       render: (_, record) => record.field_config.length,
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
//       render: (_, record) => (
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
//             description={`确定要删除模板"${record.name}"吗？`}
//             onConfirm={() => handleDelete(record.id)}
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

//   return (
//     <div>
//       <Card>
//         <Row justify="space-between" align="middle">
//           <Col>
//             <Title level={3}>批量导入模板管理</Title>
//           </Col>
//           <Col>
//             <Button 
//               type="primary" 
//               icon={<PlusOutlined />} 
//               onClick={showModal}
//             >
//               新建模板
//             </Button>
//           </Col>
//         </Row>

//         <Table
//           columns={columns}
//           dataSource={templates}
//           loading={loading}
//           rowKey="id"
//           pagination={{
//             pageSize: 10,
//           }}
//         />
//       </Card>

//       {/* 创建/编辑模板模态框 */}
//       <Modal
//         title={editingTemplate ? "编辑模板" : "新建模板"}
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
//                 name="name"
//                 label="模板名称"
//                 rules={[{ required: true, message: '请输入模板名称' }]}
//               >
//                 <Input placeholder="请输入模板名称" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="code"
//                 label="模板编码"
//                 rules={[{ required: true, message: '请输入模板编码' }]}
//               >
//                 <Input placeholder="请输入模板编码" disabled={!!editingTemplate} />
//               </Form.Item>
//             </Col>
//           </Row>

//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="entity_type"
//                 label="实体类型"
//                 rules={[{ required: true, message: '请选择实体类型' }]}
//               >
//                 <Select placeholder="请选择实体类型">
//                   <Option value="customer">客户</Option>
//                   <Option value="contact">联系人</Option>
//                   <Option value="contract">合同</Option>
//                   <Option value="product">产品</Option>
//                   <Option value="opportunity">商机</Option>
//                   <Option value="user">用户</Option>
//                   <Option value="department">部门</Option>
//                 </Select>
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="is_active"
//                 label="状态"
//                 valuePropName="checked"
//               >
//                 <Switch 
//                   checkedChildren="启用" 
//                   unCheckedChildren="禁用" 
//                   defaultChecked 
//                 />
//               </Form.Item>
//             </Col>
//           </Row>

//           <Form.Item
//             name="description"
//             label="描述"
//           >
//             <Input.TextArea placeholder="请输入描述" rows={3} />
//           </Form.Item>

//           <Form.Item label="字段配置">
//             <Space direction="vertical" style={{ width: '100%' }}>
//               <Button onClick={() => showFieldModal()}>
//                 添加字段
//               </Button>
              
//               {fields.map((field, _index) => (
//                 <Row key={field.code} gutter={8} align="middle">
//                   <Col span={6}>{field.name}</Col>
//                   <Col span={4}>{field.code}</Col>
//                   <Col span={4}>{field.data_type}</Col>
//                   <Col span={4}>
//                     {field.is_required ? <Tag color="red">必填</Tag> : ''}
//                   </Col>
//                   <Col span={6}>
//                     <Space>
//                       <Button 
//                         size="small" 
//                         onClick={() => showFieldModal(field)}
//                       >
//                         编辑
//                       </Button>
//                       <Button 
//                         size="small" 
//                         danger
//                         onClick={() => handleRemoveField(field.code)}
//                       >
//                         删除
//                       </Button>
//                     </Space>
//                   </Col>
//                 </Row>
//               ))}
//             </Space>
//           </Form.Item>

//           <Form.Item>
//             <Space>
//               <Button type="primary" htmlType="submit">
//                 {editingTemplate ? '更新' : '创建'}
//               </Button>
//               <Button onClick={handleCancel}>取消</Button>
//             </Space>
//           </Form.Item>
//         </Form>
//       </Modal>

//       {/* 字段配置模态框 */}
//       <Modal
//         title="字段配置"
//         open={isFieldModalVisible}
//         onCancel={handleFieldCancel}
//         footer={null}
//       >
//         <Form
//           form={fieldForm}
//           layout="vertical"
//           onFinish={handleAddField}
//         >
//           <Form.Item
//             name="name"
//             label="字段名称"
//             rules={[{ required: true, message: '请输入字段名称' }]}
//           >
//             <Input placeholder="请输入字段名称" />
//           </Form.Item>

//           <Form.Item
//             name="code"
//             label="字段编码"
//             rules={[{ required: true, message: '请输入字段编码' }]}
//           >
//             <Input placeholder="请输入字段编码" />
//           </Form.Item>

//           <Form.Item
//             name="data_type"
//             label="数据类型"
//             rules={[{ required: true, message: '请选择数据类型' }]}
//           >
//             <Select placeholder="请选择数据类型">
//               <Option value="string">字符串</Option>
//               <Option value="integer">整数</Option>
//               <Option value="float">浮点数</Option>
//               <Option value="date">日期</Option>
//               <Option value="boolean">布尔值</Option>
//             </Select>
//           </Form.Item>

//           <Form.Item
//             name="is_required"
//             label="是否必填"
//             valuePropName="checked"
//           >
//             <Switch checkedChildren="是" unCheckedChildren="否" />
//           </Form.Item>

//           <Form.Item
//             name="description"
//             label="字段说明"
//           >
//             <Input.TextArea placeholder="请输入字段说明" rows={2} />
//           </Form.Item>

//           <Form.Item
//             name="default_value"
//             label="默认值"
//           >
//             <Input placeholder="请输入默认值" />
//           </Form.Item>

//           <Form.Item>
//             <Space>
//               <Button type="primary" htmlType="submit">
//                 确定
//               </Button>
//               <Button onClick={handleFieldCancel}>取消</Button>
//             </Space>
//           </Form.Item>
//         </Form>
//       </Modal>
//     </div>
//   );
// };

// export default BulkImportTemplateManagement;
import React, { useEffect, useState } from 'react';
import {
  Card,
  // Typography,
  Button,
  Descriptions,
  Tag,
  Space,
  Form,
  Input,
  Select,
  message,
  Row,
  Col,
  Divider,
  Modal,
  Tabs,
  List,
  Avatar,
  Skeleton
} from 'antd';
import {
  EditOutlined,
  DeleteOutlined,
  SaveOutlined,
  CloseOutlined,
  UsergroupAddOutlined
} from '@ant-design/icons';
// import { useNavigate } from 'react-router-dom';
import { publicCustomerService, userService } from '@/services';
import { PublicCustomer, PublicCustomerCreate, PublicCustomerUpdate, User } from '@/types';
import ContactsPanel from '@/components/crm/customers/AssociatedModules/ContactsPanel';
import { useOwnerField } from '@/hooks/useOwnerField';
import OwnerField from '@/components/common/OwnerField';

// const { Title } = Typography;
const { Option } = Select;
const { TabPane } = Tabs;

interface PublicCustomerDetailProps {
  customerId?: number;
  mode?: 'view' | 'edit' | 'create';
  onClose?: () => void;
  onSuccess?: () => void;
}

const PublicCustomerDetail: React.FC<PublicCustomerDetailProps> = ({ customerId, mode = 'view', onClose, onSuccess }) => {
  // const navigate = useNavigate();
  const [customer, setCustomer] = useState<PublicCustomer | null>(null);
  const [form] = Form.useForm();
  const [isEditing, setIsEditing] = useState(mode === 'edit' || mode === 'create');
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [assignModalVisible, setAssignModalVisible] = useState(false);
  const [activeTab, setActiveTab] = useState('basic');
  const [usersLoading, setUsersLoading] = useState(false);
  const { canSeeOwner } = useOwnerField();

  useEffect(() => {
    if (mode === 'create') {
      setCustomer(null);
      form.resetFields();
    } else if (customerId) {
      setLoading(true);
      Promise.all([
        publicCustomerService.getPublicCustomer(customerId),
        userService.getUsers(0, 1000, 'crm')
      ]).then(([customerData, userData]) => {
        setCustomer(customerData);
        setUsers(userData);
        form.setFieldsValue({
          ...customerData,
          companySize: String(customerData.companySize)
        });
      }).catch(error => {
        message.error('获取公海客户详情失败: ' + error.message);
      }).finally(() => {
        setLoading(false);
      });
    }
    
    setIsEditing(mode === 'edit' || mode === 'create');
  }, [customerId, mode, form]);

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      
      setLoading(true);
      
      if (mode === 'create') {
        // 创建新的公海客户
        const createData: PublicCustomerCreate = {
          customerName: values.customerName,
          customerType: values.customerType || 'company',
          industry: values.industry,
          companySize: parseInt(values.companySize) || 0,
          annualRevenue: values.annualRevenue ? parseFloat(values.annualRevenue) : undefined,
          website: values.website,
          phone: values.phone,
          fax: values.fax,
          address: values.address,
          notes: values.notes,
          isActive: true,
          isPublic: true,
          assignedToType: 'crm'
        };
        
        await publicCustomerService.createPublicCustomer(createData);
        message.success('公海客户创建成功');
      } else if (customer) {
        // 更新现有公海客户
        const updateData: PublicCustomerUpdate = {
          customerName: values.customerName,
          customerType: values.customerType,
          industry: values.industry,
          companySize: parseInt(values.companySize) || customer.companySize,
          annualRevenue: values.annualRevenue ? parseFloat(values.annualRevenue) : undefined,
          website: values.website,
          phone: values.phone,
          fax: values.fax,
          address: values.address,
          notes: values.notes
        };
        
        await publicCustomerService.updatePublicCustomer(customer.id, updateData);
        message.success('公海客户信息更新成功');
      }
      
      if (onSuccess) {
        onSuccess();
      }
      
      if (onClose) {
        onClose();
      }
    } catch (error) {
      message.error((mode === 'create' ? '创建' : '更新') + '公海客户失败: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (mode === 'create') {
      if (onClose) onClose();
    } else {
      setIsEditing(false);
      if (customer) {
        form.setFieldsValue({
          ...customer,
          companySize: String(customer.companySize)
        });
      }
    }
  };

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleDelete = async () => {
    if (!customer) return;
    
    try {
      await publicCustomerService.deletePublicCustomer(customer.id);
      message.success('公海客户删除成功');
      if (onClose) onClose();
      if (onSuccess) onSuccess();
    } catch (error) {
      message.error('删除公海客户失败: ' + (error as Error).message);
    }
  };

  // 显示分配模态框时确保用户列表已加载
  const showAssignModal = async () => {
    setAssignModalVisible(true);
    
    // 如果用户列表为空，则加载用户列表
    if (users.length === 0) {
      setUsersLoading(true);
      try {
        const userData = await userService.getUsers(0, 1000, 'crm');
        setUsers(userData);
      } catch (error) {
        message.error('获取用户列表失败: ' + (error as Error).message);
      } finally {
        setUsersLoading(false);
      }
    }
  };

  const handleAssign = async (userId: number) => {
    if (!customer) return;
    
    try {
      await publicCustomerService.assignCustomer(customer.id, userId);
      message.success('客户分配成功');
      setAssignModalVisible(false);
      if (onSuccess) onSuccess();
    } catch (error) {
      message.error('客户分配失败: ' + (error as Error).message);
    }
  };

  const getStatusTag = (isPublic: boolean) => {
    return isPublic ? <Tag color="blue">公海</Tag> : <Tag>未知</Tag>;
  };

  const getCustomerTypeTag = (type: string) => {
    switch (type) {
      case 'company':
        return <Tag color="blue">企业客户</Tag>;
      case 'individual':
        return <Tag color="green">个人客户</Tag>;
      default:
        return <Tag color="default">未知</Tag>;
    }
  };

  const industryOptions = [
    '互联网',
    '金融',
    '制造业',
    '教育',
    '医疗',
    '房地产',
    '零售',
    '其他'
  ];

  const sizeOptions = [
    { label: '小型 (<50人)', value: '25' },
    { label: '中型 (50-500人)', value: '250' },
    { label: '大型 (>500人)', value: '1000' }
  ];

  const customerTypeOptions = [
    { label: '企业客户', value: 'company' },
    { label: '个人客户', value: 'individual' }
  ];

  return (
    <div>
      <Card 
        title={mode === 'create' ? "创建公海客户" : "公海客户详情"}
        extra={
          <Space>
            {isEditing ? (
              <>
                <Button 
                  icon={<SaveOutlined />} 
                  type="primary" 
                  onClick={handleSave}
                  loading={loading}
                >
                  保存
                </Button>
                <Button 
                  icon={<CloseOutlined />} 
                  onClick={handleCancel}
                >
                  取消
                </Button>
              </>
            ) : (
              <>
                <Button 
                  icon={<EditOutlined />} 
                  onClick={handleEdit}
                >
                  编辑
                </Button>
                <Button 
                  icon={<UsergroupAddOutlined />}
                  onClick={showAssignModal}
                >
                  分配
                </Button>
                <Button 
                  icon={<DeleteOutlined />} 
                  danger
                  onClick={handleDelete}
                >
                  删除
                </Button>
              </>
            )}
          </Space>
        }
      >
        <Tabs activeKey={activeTab} onChange={setActiveTab}>
          <TabPane tab="基本信息" key="basic">
            <Form 
              form={form} 
              layout="vertical"
              disabled={!isEditing}
            >
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    name="customerName"
                    label="客户名称"
                    rules={[{ required: true, message: '请输入客户名称' }]}
                  >
                    <Input placeholder="请输入客户名称" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="customerType"
                    label="客户类型"
                    rules={[{ required: true, message: '请选择客户类型' }]}
                  >
                    <Select placeholder="请选择客户类型">
                      {customerTypeOptions.map(option => (
                        <Option key={option.value} value={option.value}>{option.label}</Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
              
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    name="industry"
                    label="行业"
                  >
                    <Select placeholder="请选择行业">
                      {industryOptions.map(industry => (
                        <Option key={industry} value={industry}>{industry}</Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="companySize"
                    label="规模"
                  >
                    <Select placeholder="请选择规模">
                      {sizeOptions.map(size => (
                        <Option key={size.value} value={size.value}>{size.label}</Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
              
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    name="annualRevenue"
                    label="年营收"
                  >
                    <Input placeholder="请输入年营收" addonAfter="万元" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="phone"
                    label="联系电话"
                  >
                    <Input placeholder="请输入联系电话" />
                  </Form.Item>
                </Col>
              </Row>
              
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    name="website"
                    label="公司网站"
                  >
                    <Input placeholder="请输入公司网站" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="fax"
                    label="传真"
                  >
                    <Input placeholder="请输入传真" />
                  </Form.Item>
                </Col>
              </Row>
              
              <Form.Item
                name="address"
                label="地址"
              >
                <Input placeholder="请输入地址" />
              </Form.Item>
              
              <Form.Item
                name="notes"
                label="客户描述"
              >
                <Input.TextArea placeholder="请输入客户描述" rows={4} />
              </Form.Item>
              
              {mode !== 'create' && customer && (
                <>
                  <Divider />
                  <Descriptions title="系统信息" column={2}>
        <Descriptions.Item label="客户类型">
          {getCustomerTypeTag(customer.customerType)}
        </Descriptions.Item>
        <Descriptions.Item label="状态">
          {getStatusTag(customer.isPublic)}
        </Descriptions.Item>
        <Descriptions.Item label="创建时间">
          {customer.createdAt}
        </Descriptions.Item>
        {canSeeOwner() && customer.assignedTo && (
          <Descriptions.Item label="负责人">
            {users.find(u => u.id === customer.assignedTo)?.username || customer.assignedTo}
          </Descriptions.Item>
        )}
      </Descriptions>
                </>
              )}
            </Form>
          </TabPane>
          
          {/* 对于创建模式，暂时隐藏联系人面板，直到客户被创建 */}
          {mode !== 'create' && customerId && (
            <TabPane tab="联系人" key="contacts">
              <ContactsPanel customerId={customerId} />
            </TabPane>
          )}
          
          {/* 创建模式下的提示信息 */}
          {mode === 'create' && (
            <TabPane tab="联系人" key="contacts">
              <div style={{ padding: '20px', textAlign: 'center', color: '#999' }}>
                请先保存客户信息，然后可以添加联系人
              </div>
            </TabPane>
          )}
        </Tabs>
      </Card>
      
      {/* 划拨分配功能区域 */}
      {mode !== 'create' && customer && (
        <Card title="划拨分配" style={{ marginTop: 16 }}>
          <p>此处可以将公海客户划拨分配给相应CRM的普通员工用户。</p>
          <Button 
            type="primary" 
            icon={<UsergroupAddOutlined />}
            onClick={showAssignModal}
          >
            划拨给员工
          </Button>
        </Card>
      )}
      
      {/* 分配客户模态框 */}
      <Modal
        title="分配客户给员工"
        open={assignModalVisible}
        onCancel={() => setAssignModalVisible(false)}
        footer={null}
        width={600}
      >
        {usersLoading ? (
          <div style={{ padding: 20 }}>
            <Skeleton active />
          </div>
        ) : (
          <List
            dataSource={users}
            renderItem={user => (
              <List.Item 
                key={user.id}
                onClick={() => handleAssign(user.id)}
                style={{ cursor: 'pointer', padding: '12px 20px' }}
              >
                <List.Item.Meta
                  avatar={<Avatar>{user.fullName?.charAt(0) || user.username.charAt(0)}</Avatar>}
                  title={user.fullName || user.username}
                  description={`${user.department || ''} ${user.position || ''}`}
                />
              </List.Item>
            )}
          />
        )}
      </Modal>
    </div>
  );
};

export default PublicCustomerDetail;












// import React, { useEffect, useState } from 'react';
// import {
//   Card,
//   // Typography,
//   Button,
//   Descriptions,
//   Tag,
//   Space,
//   Form,
//   Input,
//   Select,
//   message,
//   Row,
//   Col,
//   Divider,
//   Modal
// } from 'antd';
// import {
//   EditOutlined,
//   DeleteOutlined,
//   SaveOutlined,
//   CloseOutlined,
//   UsergroupAddOutlined
// } from '@ant-design/icons';
// // import { useNavigate } from 'react-router-dom';
// import { publicCustomerService, userService } from '@/services';
// import { PublicCustomer, PublicCustomerCreate, PublicCustomerUpdate, User } from '@/types';

// // const { Title } = Typography;
// const { Option } = Select;

// interface PublicCustomerDetailProps {
//   customerId?: number;
//   mode?: 'view' | 'edit' | 'create';
//   onClose?: () => void;
//   onSuccess?: () => void;
// }

// const PublicCustomerDetail: React.FC<PublicCustomerDetailProps> = ({ customerId, mode = 'view', onClose, onSuccess }) => {
//   // const navigate = useNavigate();
//   const [customer, setCustomer] = useState<PublicCustomer | null>(null);
//   const [form] = Form.useForm();
//   const [isEditing, setIsEditing] = useState(mode === 'edit' || mode === 'create');
//   const [loading, setLoading] = useState(false);
//   const [users, setUsers] = useState<User[]>([]);
//   const [assignModalVisible, setAssignModalVisible] = useState(false);

//   useEffect(() => {
//     if (mode === 'create') {
//       setCustomer(null);
//       form.resetFields();
//     } else if (customerId) {
//       setLoading(true);
//       Promise.all([
//         publicCustomerService.getPublicCustomer(customerId),
//         userService.getUsers(0, 1000, 'crm')
//       ]).then(([customerData, userData]) => {
//         setCustomer(customerData);
//         setUsers(userData);
//         form.setFieldsValue({
//           ...customerData,
//           companySize: String(customerData.companySize)
//         });
//       }).catch(error => {
//         message.error('获取公海客户详情失败: ' + error.message);
//       }).finally(() => {
//         setLoading(false);
//       });
//     }
    
//     setIsEditing(mode === 'edit' || mode === 'create');
//   }, [customerId, mode, form]);

//   const handleSave = async () => {
//     try {
//       const values = await form.validateFields();
      
//       setLoading(true);
      
//       if (mode === 'create') {
//         // 创建新的公海客户
//         const createData: PublicCustomerCreate = {
//           customerName: values.customerName,
//           customerType: values.customerType || 'company',
//           industry: values.industry,
//           companySize: parseInt(values.companySize) || 0,
//           annualRevenue: values.annualRevenue ? parseFloat(values.annualRevenue) : undefined,
//           website: values.website,
//           phone: values.phone,
//           fax: values.fax,
//           address: values.address,
//           notes: values.notes,
//           isActive: true,
//           isPublic: true,
//           assignedToType: 'crm'
//         };
        
//         await publicCustomerService.createPublicCustomer(createData);
//         message.success('公海客户创建成功');
//       } else if (customer) {
//         // 更新现有公海客户
//         const updateData: PublicCustomerUpdate = {
//           customerName: values.customerName,
//           customerType: values.customerType,
//           industry: values.industry,
//           companySize: parseInt(values.companySize) || customer.companySize,
//           annualRevenue: values.annualRevenue ? parseFloat(values.annualRevenue) : undefined,
//           website: values.website,
//           phone: values.phone,
//           fax: values.fax,
//           address: values.address,
//           notes: values.notes
//         };
        
//         await publicCustomerService.updatePublicCustomer(customer.id, updateData);
//         message.success('公海客户信息更新成功');
//       }
      
//       if (onSuccess) {
//         onSuccess();
//       }
      
//       if (onClose) {
//         onClose();
//       }
//     } catch (error) {
//       message.error((mode === 'create' ? '创建' : '更新') + '公海客户失败: ' + (error as Error).message);
//     } finally {
//       setLoading(false);
//     }
//   };

//   const handleCancel = () => {
//     if (mode === 'create') {
//       if (onClose) onClose();
//     } else {
//       setIsEditing(false);
//       if (customer) {
//         form.setFieldsValue({
//           ...customer,
//           companySize: String(customer.companySize)
//         });
//       }
//     }
//   };

//   const handleEdit = () => {
//     setIsEditing(true);
//   };

//   const handleDelete = async () => {
//     if (!customer) return;
    
//     try {
//       await publicCustomerService.deletePublicCustomer(customer.id);
//       message.success('公海客户删除成功');
//       if (onClose) onClose();
//       if (onSuccess) onSuccess();
//     } catch (error) {
//       message.error('删除公海客户失败: ' + (error as Error).message);
//     }
//   };

//   const handleAssign = async (userId: number) => {
//     if (!customer) return;
    
//     try {
//       await publicCustomerService.assignCustomer(customer.id, userId);
//       message.success('客户分配成功');
//       setAssignModalVisible(false);
//       if (onSuccess) onSuccess();
//     } catch (error) {
//       message.error('客户分配失败: ' + (error as Error).message);
//     }
//   };

//   const getStatusTag = (isPublic: boolean) => {
//     return isPublic ? <Tag color="blue">公海</Tag> : <Tag>未知</Tag>;
//   };

//   const getCustomerTypeTag = (type: string) => {
//     switch (type) {
//       case 'company':
//         return <Tag color="blue">企业客户</Tag>;
//       case 'individual':
//         return <Tag color="green">个人客户</Tag>;
//       default:
//         return <Tag color="default">未知</Tag>;
//     }
//   };

//   const industryOptions = [
//     '互联网',
//     '金融',
//     '制造业',
//     '教育',
//     '医疗',
//     '房地产',
//     '零售',
//     '其他'
//   ];

//   const sizeOptions = [
//     { label: '小型 (<50人)', value: '25' },
//     { label: '中型 (50-500人)', value: '250' },
//     { label: '大型 (>500人)', value: '1000' }
//   ];

//   const customerTypeOptions = [
//     { label: '企业客户', value: 'company' },
//     { label: '个人客户', value: 'individual' }
//   ];

//   return (
//     <div>
//       <Card 
//         title={mode === 'create' ? "创建公海客户" : "公海客户详情"}
//         extra={
//           <Space>
//             {isEditing ? (
//               <>
//                 <Button 
//                   icon={<SaveOutlined />} 
//                   type="primary" 
//                   onClick={handleSave}
//                   loading={loading}
//                 >
//                   保存
//                 </Button>
//                 <Button 
//                   icon={<CloseOutlined />} 
//                   onClick={handleCancel}
//                 >
//                   取消
//                 </Button>
//               </>
//             ) : (
//               <>
//                 <Button 
//                   icon={<EditOutlined />} 
//                   onClick={handleEdit}
//                 >
//                   编辑
//                 </Button>
//                 <Button 
//                   icon={<UsergroupAddOutlined />}
//                   onClick={() => setAssignModalVisible(true)}
//                 >
//                   分配
//                 </Button>
//                 <Button 
//                   icon={<DeleteOutlined />} 
//                   danger
//                   onClick={handleDelete}
//                 >
//                   删除
//                 </Button>
//               </>
//             )}
//           </Space>
//         }
//       >
//         <Form 
//           form={form} 
//           layout="vertical"
//           disabled={!isEditing}
//         >
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="customerName"
//                 label="客户名称"
//                 rules={[{ required: true, message: '请输入客户名称' }]}
//               >
//                 <Input placeholder="请输入客户名称" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="customerType"
//                 label="客户类型"
//                 rules={[{ required: true, message: '请选择客户类型' }]}
//               >
//                 <Select placeholder="请选择客户类型">
//                   {customerTypeOptions.map(option => (
//                     <Option key={option.value} value={option.value}>{option.label}</Option>
//                   ))}
//                 </Select>
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="industry"
//                 label="行业"
//               >
//                 <Select placeholder="请选择行业">
//                   {industryOptions.map(industry => (
//                     <Option key={industry} value={industry}>{industry}</Option>
//                   ))}
//                 </Select>
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="companySize"
//                 label="规模"
//               >
//                 <Select placeholder="请选择规模">
//                   {sizeOptions.map(size => (
//                     <Option key={size.value} value={size.value}>{size.label}</Option>
//                   ))}
//                 </Select>
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="annualRevenue"
//                 label="年营收"
//               >
//                 <Input placeholder="请输入年营收" addonAfter="万元" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="phone"
//                 label="联系电话"
//               >
//                 <Input placeholder="请输入联系电话" />
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="website"
//                 label="公司网站"
//               >
//                 <Input placeholder="请输入公司网站" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="fax"
//                 label="传真"
//               >
//                 <Input placeholder="请输入传真" />
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Form.Item
//             name="address"
//             label="地址"
//           >
//             <Input placeholder="请输入地址" />
//           </Form.Item>
          
//           <Form.Item
//             name="notes"
//             label="客户描述"
//           >
//             <Input.TextArea placeholder="请输入客户描述" rows={4} />
//           </Form.Item>
          
//           {mode !== 'create' && customer && (
//             <>
//               <Divider />
//               <Descriptions title="系统信息" column={2}>
//                 <Descriptions.Item label="客户类型">
//                   {getCustomerTypeTag(customer.customerType)}
//                 </Descriptions.Item>
//                 <Descriptions.Item label="状态">
//                   {getStatusTag(customer.isPublic)}
//                 </Descriptions.Item>
//                 <Descriptions.Item label="创建时间">
//                   {customer.createdAt}
//                 </Descriptions.Item>
//               </Descriptions>
//             </>
//           )}
//         </Form>
//       </Card>
      
//       {/* 划拨分配功能区域 */}
//       {mode !== 'create' && customer && (
//         <Card title="划拨分配" style={{ marginTop: 16 }}>
//           <p>此处可以将公海客户划拨分配给相应CRM的普通员工用户。</p>
//           <Button 
//             type="primary" 
//             icon={<UsergroupAddOutlined />}
//             onClick={() => setAssignModalVisible(true)}
//           >
//             划拨给员工
//           </Button>
//         </Card>
//       )}
      
//       {/* 分配客户模态框 */}
//       <Modal
//         title="分配客户给员工"
//         open={assignModalVisible}
//         onCancel={() => setAssignModalVisible(false)}
//         footer={null}
//         width={600}
//       >
//         <div style={{ maxHeight: 400, overflowY: 'auto' }}>
//           {users.map(user => (
//             <div 
//               key={user.id} 
//               style={{ 
//                 padding: '12px', 
//                 borderBottom: '1px solid #f0f0f0',
//                 cursor: 'pointer'
//               }}
//               onClick={() => handleAssign(user.id)}
//             >
//               <div style={{ fontWeight: 'bold' }}>{user.fullName || user.username}</div>
//               <div style={{ fontSize: '12px', color: '#666' }}>
//                 {user.department} - {user.position}
//               </div>
//             </div>
//           ))}
//         </div>
//       </Modal>
//     </div>
//   );
// };

// export default PublicCustomerDetail;

















// import React, { useEffect, useState } from 'react';
// import {
//   Card,
//   // Typography,
//   Button,
//   Descriptions,
//   Tag,
//   Space,
//   Form,
//   Input,
//   Select,
//   message,
//   Row,
//   Col,
//   Divider
// } from 'antd';
// import {
//   EditOutlined,
//   DeleteOutlined,
//   SaveOutlined,
//   CloseOutlined
// } from '@ant-design/icons';
// // import { useNavigate } from 'react-router-dom';
// import { publicCustomerService } from '@/services';
// import { PublicCustomer, PublicCustomerCreate, PublicCustomerUpdate } from '@/types';

// // const { Title } = Typography;
// const { Option } = Select;

// interface PublicCustomerDetailProps {
//   customerId?: number;
//   mode?: 'view' | 'edit' | 'create';
//   onClose?: () => void;
//   onSuccess?: () => void;
// }

// const PublicCustomerDetail: React.FC<PublicCustomerDetailProps> = ({ customerId, mode = 'view', onClose, onSuccess }) => {
//   // const navigate = useNavigate();
//   const [customer, setCustomer] = useState<PublicCustomer | null>(null);
//   const [form] = Form.useForm();
//   const [isEditing, setIsEditing] = useState(mode === 'edit' || mode === 'create');
//   const [loading, setLoading] = useState(false);

//   useEffect(() => {
//     if (mode === 'create') {
//       setCustomer(null);
//       form.resetFields();
//     } else if (customerId) {
//       setLoading(true);
//       publicCustomerService.getPublicCustomer(customerId)
//         .then(data => {
//           setCustomer(data);
//           form.setFieldsValue({
//             ...data,
//             companySize: String(data.companySize)
//           });
//         })
//         .catch(error => {
//           message.error('获取公海客户详情失败: ' + error.message);
//         })
//         .finally(() => {
//           setLoading(false);
//         });
//     }
    
//     setIsEditing(mode === 'edit' || mode === 'create');
//   }, [customerId, mode, form]);

//   const handleSave = async () => {
//     try {
//       const values = await form.validateFields();
      
//       setLoading(true);
      
//       if (mode === 'create') {
//         // 创建新的公海客户
//         const createData: PublicCustomerCreate = {
//           customerName: values.customerName,
//           customerType: values.customerType || 'company',
//           industry: values.industry,
//           companySize: parseInt(values.companySize) || 0,
//           annualRevenue: values.annualRevenue ? parseFloat(values.annualRevenue) : undefined,
//           website: values.website,
//           phone: values.phone,
//           fax: values.fax,
//           address: values.address,
//           notes: values.description,
//           isActive: true,
//           isPublic: true,
//           assignedToType: 'crm'
//         };
        
//         await publicCustomerService.createPublicCustomer(createData);
//         message.success('公海客户创建成功');
//       } else if (customer) {
//         // 更新现有公海客户
//         const updateData: PublicCustomerUpdate = {
//           customerName: values.customerName,
//           customerType: values.customerType,
//           industry: values.industry,
//           companySize: parseInt(values.companySize) || customer.companySize,
//           annualRevenue: values.annualRevenue ? parseFloat(values.annualRevenue) : undefined,
//           website: values.website,
//           phone: values.phone,
//           fax: values.fax,
//           address: values.address,
//           notes: values.description
//         };
        
//         await publicCustomerService.updatePublicCustomer(customer.id, updateData);
//         message.success('公海客户信息更新成功');
//       }
      
//       if (onSuccess) {
//         onSuccess();
//       }
      
//       if (onClose) {
//         onClose();
//       }
//     } catch (error) {
//       message.error((mode === 'create' ? '创建' : '更新') + '公海客户失败: ' + (error as Error).message);
//     } finally {
//       setLoading(false);
//     }
//   };

//   const handleCancel = () => {
//     if (mode === 'create') {
//       if (onClose) onClose();
//     } else {
//       setIsEditing(false);
//       if (customer) {
//         form.setFieldsValue({
//           ...customer,
//           companySize: String(customer.companySize)
//         });
//       }
//     }
//   };

//   const handleEdit = () => {
//     setIsEditing(true);
//   };

//   const handleDelete = async () => {
//     if (!customer) return;
    
//     try {
//       await publicCustomerService.deletePublicCustomer(customer.id);
//       message.success('公海客户删除成功');
//       if (onClose) onClose();
//       if (onSuccess) onSuccess();
//     } catch (error) {
//       message.error('删除公海客户失败: ' + (error as Error).message);
//     }
//   };

//   const getStatusTag = (isPublic: boolean) => {
//     return isPublic ? <Tag color="blue">公海</Tag> : <Tag>未知</Tag>;
//   };

//   const industryOptions = [
//     '互联网',
//     '金融',
//     '制造业',
//     '教育',
//     '医疗',
//     '房地产',
//     '零售',
//     '其他'
//   ];

//   const sizeOptions = [
//     { label: '小型 (<50人)', value: '25' },
//     { label: '中型 (50-500人)', value: '250' },
//     { label: '大型 (>500人)', value: '1000' }
//   ];

//   return (
//     <div>
//       <Card 
//         title={mode === 'create' ? "创建公海客户" : "公海客户详情"}
//         extra={
//           <Space>
//             {isEditing ? (
//               <>
//                 <Button 
//                   icon={<SaveOutlined />} 
//                   type="primary" 
//                   onClick={handleSave}
//                   loading={loading}
//                 >
//                   保存
//                 </Button>
//                 <Button 
//                   icon={<CloseOutlined />} 
//                   onClick={handleCancel}
//                 >
//                   取消
//                 </Button>
//               </>
//             ) : (
//               <>
//                 <Button 
//                   icon={<EditOutlined />} 
//                   onClick={handleEdit}
//                 >
//                   编辑
//                 </Button>
//                 <Button 
//                   icon={<DeleteOutlined />} 
//                   danger
//                   onClick={handleDelete}
//                 >
//                   删除
//                 </Button>
//               </>
//             )}
//           </Space>
//         }
//       >
//         <Form 
//           form={form} 
//           layout="vertical"
//           disabled={!isEditing}
//         >
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="customerName"
//                 label="客户名称"
//                 rules={[{ required: true, message: '请输入客户名称' }]}
//               >
//                 <Input placeholder="请输入客户名称" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="industry"
//                 label="行业"
//               >
//                 <Select placeholder="请选择行业">
//                   {industryOptions.map(industry => (
//                     <Option key={industry} value={industry}>{industry}</Option>
//                   ))}
//                 </Select>
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="companySize"
//                 label="规模"
//               >
//                 <Select placeholder="请选择规模">
//                   {sizeOptions.map(size => (
//                     <Option key={size.value} value={size.value}>{size.label}</Option>
//                   ))}
//                 </Select>
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="annualRevenue"
//                 label="年营收"
//               >
//                 <Input placeholder="请输入年营收" addonAfter="万元" />
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="phone"
//                 label="联系电话"
//               >
//                 <Input placeholder="请输入联系电话" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="website"
//                 label="公司网站"
//               >
//                 <Input placeholder="请输入公司网站" />
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="fax"
//                 label="传真"
//               >
//                 <Input placeholder="请输入传真" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="address"
//                 label="地址"
//               >
//                 <Input placeholder="请输入地址" />
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Form.Item
//             name="notes"
//             label="客户描述"
//           >
//             <Input.TextArea placeholder="请输入客户描述" rows={4} />
//           </Form.Item>
          
//           {mode !== 'create' && customer && (
//             <>
//               <Divider />
//               <Descriptions title="系统信息" column={2}>
//                 <Descriptions.Item label="状态">
//                   {getStatusTag(customer.isPublic)}
//                 </Descriptions.Item>
//                 <Descriptions.Item label="创建时间">
//                   {customer.createdAt}
//                 </Descriptions.Item>
//               </Descriptions>
//             </>
//           )}
//         </Form>
//       </Card>
      
//       {/* 预留划拨分配功能区域 */}
//       {mode !== 'create' && customer && (
//         <Card title="划拨分配" style={{ marginTop: 16 }}>
//           <p>此处预留划拨分配功能，方便管理员或指定部门主管划拨公海客户给相应CRM的普通员工用户。</p>
//           <Button type="primary">划拨给员工</Button>
//         </Card>
//       )}
//     </div>
//   );
// };

// export default PublicCustomerDetail;












// import React, { useEffect, useState } from 'react';
// import {
//   Card,
//   // Typography,
//   Button,
//   Descriptions,
//   Tag,
//   Space,
//   Form,
//   Input,
//   Select,
//   message,
//   Row,
//   Col,
//   Divider
// } from 'antd';
// import {
//   EditOutlined,
//   DeleteOutlined,
//   SaveOutlined,
//   CloseOutlined
// } from '@ant-design/icons';
// // import { useNavigate } from 'react-router-dom';

// // const { Title } = Typography;
// const { Option } = Select;

// interface PublicCustomerDetailProps {
//   customerId?: number;
//   mode?: 'view' | 'edit' | 'create';
//   onClose?: () => void;
// }

// interface PublicCustomer {
//   id: number;
//   name: string;
//   industry: string;
//   size: string;
//   annual_revenue: string;
//   website: string;
//   phone: string;
//   fax: string;
//   address: string;
//   description: string;
//   status: 'public';
//   created_at: string;
// }

// const PublicCustomerDetail: React.FC<PublicCustomerDetailProps> = ({ customerId, mode = 'view', onClose }) => {
//   // const navigate = useNavigate();
//   const [customer, setCustomer] = useState<PublicCustomer | null>(null);
//   const [form] = Form.useForm();
//   const [isEditing, setIsEditing] = useState(mode === 'edit' || mode === 'create');

//   useEffect(() => {
//     if (mode === 'create') {
//       setCustomer(null);
//       form.resetFields();
//     } else {
//       const mockCustomer: PublicCustomer = {
//         id: customerId || 1,
//         name: '字节跳动',
//         industry: '互联网',
//         size: '大型',
//         annual_revenue: '3000万',
//         website: 'www.bytedance.com',
//         phone: '010-87654321',
//         fax: '010-12345678',
//         address: '北京市海淀区',
//         description: '全球知名的技术公司，业务涵盖短视频、人工智能等多个领域',
//         status: 'public',
//         created_at: '2023-03-10'
//       };
//       setCustomer(mockCustomer);
//       form.setFieldsValue(mockCustomer);
//     }
    
//     setIsEditing(mode === 'edit' || mode === 'create');
//   }, [customerId, mode, form]);

//   const handleSave = async () => {
//     try {
//       const values = await form.validateFields();
//       console.log('保存客户信息:', values);
//       message.success(mode === 'create' ? '公海客户创建成功' : '公海客户信息更新成功');
      
//       if (mode === 'create') {
//         if (onClose) onClose();
//       } else if (onClose) {
//         onClose();
//       }
//     } catch (error) {
//       message.error('请检查表单字段');
//     }
//   };

//   const handleCancel = () => {
//     if (mode === 'create') {
//       if (onClose) onClose();
//     } else {
//       setIsEditing(false);
//       if (customer) {
//         form.setFieldsValue(customer);
//       }
//     }
//   };

//   const handleEdit = () => {
//     setIsEditing(true);
//   };

//   const handleDelete = () => {
//     // 这里应该调用删除API
//     message.success('公海客户删除成功');
//     if (onClose) onClose();
//   };

//   const getStatusTag = (status: string) => {
//     switch (status) {
//       case 'public':
//         return <Tag color="blue">公海</Tag>;
//       default:
//         return <Tag color="blue">公海</Tag>;
//     }
//   };

//   const industryOptions = [
//     '互联网',
//     '金融',
//     '制造业',
//     '教育',
//     '医疗',
//     '房地产',
//     '零售',
//     '其他'
//   ];

//   const sizeOptions = [
//     { label: '小型', value: '小型' },
//     { label: '中型', value: '中型' },
//     { label: '大型', value: '大型' }
//   ];

//   return (
//     <div>
//       <Card 
//         title={mode === 'create' ? "创建公海客户" : "公海客户详情"}
//         extra={
//           <Space>
//             {isEditing ? (
//               <>
//                 <Button 
//                   icon={<SaveOutlined />} 
//                   type="primary" 
//                   onClick={handleSave}
//                 >
//                   保存
//                 </Button>
//                 <Button 
//                   icon={<CloseOutlined />} 
//                   onClick={handleCancel}
//                 >
//                   取消
//                 </Button>
//               </>
//             ) : (
//               <>
//                 <Button 
//                   icon={<EditOutlined />} 
//                   onClick={handleEdit}
//                 >
//                   编辑
//                 </Button>
//                 <Button 
//                   icon={<DeleteOutlined />} 
//                   danger
//                   onClick={handleDelete}
//                 >
//                   删除
//                 </Button>
//               </>
//             )}
//           </Space>
//         }
//       >
//         <Form 
//           form={form} 
//           layout="vertical"
//           disabled={!isEditing}
//         >
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="name"
//                 label="客户名称"
//                 rules={[{ required: true, message: '请输入客户名称' }]}
//               >
//                 <Input placeholder="请输入客户名称" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="industry"
//                 label="行业"
//               >
//                 <Select placeholder="请选择行业">
//                   {industryOptions.map(industry => (
//                     <Option key={industry} value={industry}>{industry}</Option>
//                   ))}
//                 </Select>
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="size"
//                 label="规模"
//               >
//                 <Select placeholder="请选择规模">
//                   {sizeOptions.map(size => (
//                     <Option key={size.value} value={size.value}>{size.label}</Option>
//                   ))}
//                 </Select>
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="annual_revenue"
//                 label="年营收"
//               >
//                 <Input placeholder="请输入年营收" addonAfter="万元" />
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="phone"
//                 label="联系电话"
//               >
//                 <Input placeholder="请输入联系电话" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="website"
//                 label="公司网站"
//               >
//                 <Input placeholder="请输入公司网站" />
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="fax"
//                 label="传真"
//               >
//                 <Input placeholder="请输入传真" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="address"
//                 label="地址"
//               >
//                 <Input placeholder="请输入地址" />
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Form.Item
//             name="description"
//             label="客户描述"
//           >
//             <Input.TextArea placeholder="请输入客户描述" rows={4} />
//           </Form.Item>
          
//           {mode !== 'create' && (
//             <>
//               <Divider />
//               <Descriptions title="系统信息" column={2}>
//                 <Descriptions.Item label="状态">
//                   {customer && getStatusTag(customer.status)}
//                 </Descriptions.Item>
//                 <Descriptions.Item label="创建时间">
//                   {customer?.created_at}
//                 </Descriptions.Item>
//               </Descriptions>
//             </>
//           )}
//         </Form>
//       </Card>
      
//       {/* 预留划拨分配功能区域 */}
//       {mode !== 'create' && (
//         <Card title="划拨分配" style={{ marginTop: 16 }}>
//           <p>此处预留划拨分配功能，方便管理员或指定部门主管划拨公海客户给相应CRM的普通员工用户。</p>
//           <Button type="primary">划拨给员工</Button>
//         </Card>
//       )}
//     </div>
//   );
// };

// export default PublicCustomerDetail;
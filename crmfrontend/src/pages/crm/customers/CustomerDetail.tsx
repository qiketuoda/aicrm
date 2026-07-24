import React, { useEffect, useState } from 'react';
import {
  Card,
  Typography,
  Button,
  Descriptions,
  Tag,
  Space,
  Tabs,
  Row,
  Col,
  Modal, 
  message,
  Form,
  Input,
  Select,
  Divider
} from 'antd';
import {
  EditOutlined,
  DeleteOutlined,
  SettingOutlined,
  CloseOutlined,
  SaveOutlined
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import AssociationSettingsModal from '../../../components/crm/customers/AssociatedModules/AssociationSettingsModal';
import ContactsPanel from '../../../components/crm/customers/AssociatedModules/ContactsPanel';
import FollowupsPanel from '../../../components/crm/customers/AssociatedModules/FollowupsPanel';
import OpportunitiesPanel from '../../../components/crm/customers/AssociatedModules/OpportunitiesPanel';
import ContractsPanel from '../../../components/crm/customers/AssociatedModules/ContractsPanel';
import OrdersPanel from '../../../components/crm/customers/AssociatedModules/OrdersPanel';
import InvoicesPanel from '../../../components/crm/customers/AssociatedModules/InvoicesPanel';
import { customerService } from '@/services/customerService';
import {Customer,User,CustomerDetailProps} from '@/types'
import apiClient from '@/services/api';
import { useOwnerField } from '@/hooks/useOwnerField';
import OwnerField from '@/components/common/OwnerField';
import PageTransition from '@/components/common/PageTransition';

const { Title } = Typography;
const { Option } = Select;

// interface CustomerDetailProps {
//   customerId?: number;
//   mode?: 'view' | 'edit' | 'create';
//   onClose?: () => void;
//   onSuccess?: () => void;
//   onEdit?: () => void;
// }


// 修改组件定义，添加props参数
const CustomerDetail: React.FC<CustomerDetailProps> = ({ customerId, mode = 'view', onClose, onEdit }) => {
  const { id: urlId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [activeTab, setActiveTab] = useState('contacts');
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [moduleModalVisible, setModuleModalVisible] = useState(false);
  const [currentModule] = useState('');
  const [enabledModules, setEnabledModules] = useState<string[]>([
    'contacts', 'followups', 'opportunities', 'contracts', 'orders', 'invoices'
  ]);
  const [form] = Form.useForm();
  const [users, setUsers] = useState<User[]>([]);
  const { canSeeOwner } = useOwnerField();
  const customerTypeText = (type: string | undefined) => {
  if (!type) return '';
  switch (type) {
    case 'company':
      return '企业客户';
    case 'individual':
      return '个人客户';
    default:
      return type;
  }
};



// 公司规模转换函数
const getCompanySizeText = (size: string | number | undefined) => {
  if (!size) {
    return '-';
  }
  
  if (typeof size === 'string') {
    // 如果已经是字符串，可能是格式化过的，直接返回
    return size;
  }
  
  // 数字规模转换为描述性文本
  const sizeNum = Number(size);
  if (sizeNum <= 10) return '1-10人';
  if (sizeNum <= 50) return '11-50人';
  if (sizeNum <= 200) return '51-200人';
  if (sizeNum <= 500) return '201-500人';
  if (sizeNum <= 1000) return '501-1000人';
  return '1000人以上';
};

  
  useEffect(() => {
  if (mode === 'create') {
    setCustomer(null);
    form.resetFields();
  } else {
    const effectiveId = customerId || parseInt(urlId || '1', 10);
    customerService.getCustomer(effectiveId)
      .then(data => {
        setCustomer(data);
        form.setFieldsValue(data);
      })
      .catch(error => {
        message.error('获取客户信息失败');
        console.error('Error:', error);
      });
  }
  // 获取用户列表
  fetchUsers();
}, [customerId, urlId, mode, form]);
  // 获取用户列表的函数
const fetchUsers = async () => {
  try {
    const response = await apiClient.get<User[]>('/crm/users');
    setUsers(response.data);
  } catch (error) {
    console.error('获取用户数据失败:', error);
  }
};

  // 根据用户ID获取用户名
  const getUserNameById = (userId: number | undefined) => {
    if (!userId) return '-';
    
    const user = users.find(u => u.id === userId);
    return user ? user.username : `用户${userId}`;
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      let result: Customer;
      
      if (mode === 'create') {
        // 创建客户 - 使用工具函数进行字段映射
        console.log('Original values:', values); // 调试日志
        const customerData = values; // axios拦截器会自动映射
        console.log('Mapped customer data:', customerData); // 调试日志
        result = await customerService.createCustomer(customerData);
        message.success('客户创建成功');
        // 创建成功后跳转到详情页
        navigate(`/crm/customers/${result.id}`);
      } else {
        // 更新客户 - 同样需要映射
        const effectiveId = customer?.id || customerId || parseInt(urlId || '1', 10);
        console.log('Original values:', values); // 调试日志
        const customerData = values; // axios拦截器会自动映射
        console.log('Mapped customer data:', customerData); // 调试日志
        result = await customerService.updateCustomer(effectiveId, customerData);
        setCustomer(result);
        message.success('客户信息更新成功');
        if (onClose) {
          onClose();
        }
      }
    } catch (error) {
      console.error('Customer save error:', error); // 调试日志
      message.error(`操作失败: ${error}`);
    }
  };

  const handleDelete = async () => {
    if (!customer) return;
    
    Modal.confirm({
      title: '确认删除',
      content: '确定要删除这个客户吗？此操作不可恢复。',
      okText: '确定',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        try {
          await customerService.deleteCustomer(customer.id);
          message.success('客户删除成功');
          if (onClose) onClose();
          navigate('/crm/customers');
        } catch (error) {
          message.error(`删除失败: ${error}`);
        }
      },
    });
  };

  // 关联模块设置回调
  const handleSettingsOk = (settings: string[]) => {
    setEnabledModules(settings);
    setSettingsVisible(false);
  };

  // 打开模块管理弹窗
  // const openModuleModal = (moduleKey: string) => {
  //   setCurrentModule(moduleKey);
  //   setModuleModalVisible(true);
  // };

  // 渲染模块内容
  const renderModuleContent = () => {
    switch (currentModule) {
      case 'contacts':
        return <ContactsPanel />;
      case 'followups':
        return <FollowupsPanel />;
      case 'opportunities':
        return <OpportunitiesPanel />;
      case 'contracts':
        return <ContractsPanel />;
      case 'orders':
        return <OrdersPanel />;
      default:
        return <div>模块内容</div>;
    }
  };

  // 获取模块中文名称
  const getModuleName = (key: string) => {
    const modules: Record<string, string> = {
      'contacts': '联系人',
      'followups': '跟进记录',
      'opportunities': '商机',
      'contracts': '合同',
      'orders': '订单',
      'invoices': '发票'
    };
    return modules[key] || '';
  };

  // 添加getStatusTag函数
  // const getStatusTag = (isActive: boolean, isPublic: boolean) => {
  //   if (isPublic) {
  //     return <Tag color="blue">公海</Tag>;
  //   } else if (isActive) {
  //     return <Tag color="green">已分配</Tag>;
  //   } else {
  //     return <Tag color="red">无效</Tag>;
  //   }
  // };

  // 行业选项
  const industryOptions = [
    '互联网',
    '金融',
    '制造业',
    '教育',
    '医疗',
    '房地产',
    '零售',
    '交通运输',
    '能源',
    '政府',
    '其他'
  ];

  // 规模选项
  const sizeOptions = [
    '小型 (1-50人)',
    '中型 (51-200人)',
    '大型 (201-500人)',
    '超大型 (500人以上)'
  ];

  // 查看或编辑模式下的显示内容
  if ((mode === 'view' || mode === 'edit') && customer) {
    return (
      <PageTransition type="jelly">
      <div>
        <Row justify="space-between" align="middle">
          <Col>
            <Title level={2}>{mode === 'view' ? '客户详情' : '编辑客户'}</Title>
          </Col>
          <Col>
          <Space>
            {mode === 'view' ? (
              <>
                <Button 
                  type="primary" 
                  icon={<EditOutlined />} 
                  onClick={() => {
                    if (onEdit) {
                      onEdit();
                    } else {
                      navigate(`/crm/customers/${customer.id}/edit`);
                    }
                  }}
                >
                  编辑
                </Button>
                <Button 
                  icon={<SettingOutlined />} 
                  onClick={() => setSettingsVisible(true)}
                >
                  关联页面设置
                </Button>
                <Button 
                  icon={<DeleteOutlined />} 
                  danger
                  onClick={handleDelete}
                >
                  删除
                </Button>
                <Button 
                  icon={<CloseOutlined />} 
                  onClick={onClose}
                >
                  关闭
                </Button>
              </>
            ) : (
              <>
              {/* 在编辑模式下也显示关联页面设置按钮 */}
                <Button 
                  icon={<SettingOutlined />} 
                  onClick={() => setSettingsVisible(true)}
                >
                  关联页面设置
                </Button>
                <Button 
                  type="primary" 
                  icon={<SaveOutlined />} 
                  onClick={handleSave}
                >
                  保存
                </Button>
                <Button 
                  icon={<CloseOutlined />} 
                  onClick={onClose}
                >
                  取消
                </Button>
                
              </>
            )}
          </Space>
        </Col>
      </Row>

        <Card>
          <Form
            form={form}
            layout="vertical"
            disabled={mode === 'view'}
          >
            <Descriptions bordered column={2}>
              <Descriptions.Item label={mode === 'edit' ? '客户名称 *' : '客户名称'} >
                {mode === 'edit' ? (
                  <Form.Item
                    name="customerName"
                    noStyle
                    rules={[{ required: true, message: '请输入客户名称' }]}
                  >
                    <Input placeholder="请输入客户名称" />
                  </Form.Item>
                ) : customer.customerName}
              </Descriptions.Item>
              <Descriptions.Item label={mode === 'edit' ? '客户类型 *' : '客户类型'}>
                {mode === 'edit' ? (
                  <Form.Item
                    name="customerType"
                    noStyle
                    rules={[{ required: true, message: '请选择客户类型' }]}
                  >
                    <Select placeholder="请选择客户类型">
                      <Option value="company">企业客户</Option>
                      <Option value="individual">个人客户</Option>
                    </Select>
                  </Form.Item>
                ) : customerTypeText(customer.customerType)}
              </Descriptions.Item>
              <Descriptions.Item label="客户子类型">
                {mode === 'edit' ? (
                  <Form.Item
                    name="customerSubtype"
                    noStyle
                  >
                    <Select placeholder="请选择客户子类型">
                      <Option value="学校">学校</Option>
                      <Option value="教研单位">教研单位</Option>
                      <Option value="教育机构">教育机构</Option>
                    </Select>
                  </Form.Item>
                ) : customer.customerSubtype || '-'}
              </Descriptions.Item>
              
              <Descriptions.Item label="客情状态">
                {mode === 'edit' ? (
                  <Form.Item
                    name="relationshipStatus"
                    noStyle
                  >
                    <Select placeholder="请选择客情状态">
                      <Option value="优秀">优秀</Option>
                      <Option value="良好">良好</Option>
                      <Option value="一般">一般</Option>
                      <Option value="未建联">未建联</Option>
                    </Select>
                  </Form.Item>
                ) : (
                  <Tag 
                    color={
                      customer.relationshipStatus === '优秀' ? 'green' : 
                      customer.relationshipStatus === '良好' ? 'blue' : 
                      customer.relationshipStatus === '一般' ? 'orange' : 
                      'default'
                    }
                  >
                    {customer.relationshipStatus || '-'}
                  </Tag>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="行业">
                {mode === 'edit' ? (
                  <Form.Item
                    name="industry"
                    noStyle
                  >
                    <Select placeholder="请选择行业">
                      {industryOptions.map(industry => (
                        <Option key={industry} value={industry}>{industry}</Option>
                      ))}
                    </Select>
                  </Form.Item>
                ) : customer.industry}
              </Descriptions.Item>
              <Descriptions.Item label="整体规模">
                {mode === 'edit' ? (
                  <Form.Item
                    name="totalSize"
                    noStyle
                  >
                    <Input placeholder="请输入整体规模" addonAfter="人" />
                  </Form.Item>
                ) : `${customer.totalSize || '-'} 人`}
              </Descriptions.Item>
              <Descriptions.Item label="高三人数规模">
                {mode === 'edit' ? (
                  <Form.Item
                    name="seniorThreeSize"
                    noStyle
                  >
                    <Input placeholder="请输入高三人数规模" addonAfter="人" />
                  </Form.Item>
                ) : `${customer.seniorThreeSize || '-'} 人`}
              </Descriptions.Item>
              <Descriptions.Item label="规模等级">
                {mode === 'edit' ? (
                  <Form.Item
                    name="companySize"
                    noStyle
                  >
                    <Select placeholder="请选择规模等级">
                      {sizeOptions.map(size => (
                        <Option key={size} value={size}>{size}</Option>
                      ))}
                    </Select>
                  </Form.Item>
                ) : customer.companySize || '-'}
              </Descriptions.Item>
              <Descriptions.Item label="年营业额">
                {mode === 'edit' ? (
                  <Form.Item
                    name="annual_revenue"
                    noStyle
                  >
                    <Input placeholder="请输入年营业额" addonAfter="万元" />
                  </Form.Item>
                ) : customer.annualRevenue}
              </Descriptions.Item>
              <Descriptions.Item label="网站">
                {mode === 'edit' ? (
                  <Form.Item
                    name="website"
                    noStyle
                  >
                    <Input placeholder="请输入网站地址" />
                  </Form.Item>
                ) : customer.website}
              </Descriptions.Item>
              <Descriptions.Item label="电话">
                {mode === 'edit' ? (
                  <Form.Item
                    name="phone"
                    noStyle
                  >
                    <Input placeholder="请输入联系电话" />
                  </Form.Item>
                ) : customer.phone}
              </Descriptions.Item>
              <Descriptions.Item label="传真">
                {mode === 'edit' ? (
                  <Form.Item
                    name="fax"
                    noStyle
                  >
                    <Input placeholder="请输入传真号码" />
                  </Form.Item>
                ) : customer.fax}
              </Descriptions.Item>
              <Descriptions.Item label={mode === 'edit' ? '地址 *' : '地址'} span={2}>
                {mode === 'edit' ? (
                  <Form.Item
                    name="address"
                    rules={[{ required: true, message: '请输入详细地址' }]}
                    style={{ margin: 0, width: '100%' }}
                  >
                    <Input placeholder="请输入详细地址" />
                  </Form.Item>
                ) : customer.address}
              </Descriptions.Item>
              
              {/* <Descriptions.Item label="状态">
            <Tag color={customer.isActive ? 'green' : 'red'}>
             {customer.isActive ? '活跃' : '非活跃'}
            {customer.isPublic !== undefined && (customer.isPublic ? ' (公海)' : ' (非公海)')}
              </Tag>
            </Descriptions.Item>

              <Descriptions.Item label="是否活跃">
            <Tag color={customer.isActive ? 'green' : 'red'}>
            {customer.isActive ? '是' : '否'}
            </Tag>
            </Descriptions.Item>

            <Descriptions.Item label="是否公海">
              <Tag color={customer.isPublic ? 'blue' : 'default'}>
              {customer.isPublic ? '公海' : '非公海'}
            </Tag>
              </Descriptions.Item> */}
              <Descriptions.Item label="描述" span={2}>
                {mode === 'edit' ? (
                  <Form.Item
                    name="description"
                    noStyle
                  >
                    <Input.TextArea placeholder="请输入客户详细描述信息" rows={4} />
                  </Form.Item>
                ) : customer.description}
              </Descriptions.Item>
              <Descriptions.Item label="备注" span={2}>
                {mode === 'edit' ? (
                  <Form.Item
                    name="notes"
                    noStyle
                  >
                    <Input.TextArea placeholder="请输入备注信息" rows={4} />
                  </Form.Item>
                ) : customer.notes}
              </Descriptions.Item>
              
              {canSeeOwner() && (
                <Descriptions.Item label="负责人">
                {mode === 'edit' ? (
                  <OwnerField name="assignedTo" label="负责人" required={false} />
                ) : getUserNameById(customer.assignedTo)}
              </Descriptions.Item>
              )}
            </Descriptions>
          </Form>
        </Card>

        {/* 在查看和编辑模式下都显示标签页 */}
        {(mode === 'view' || mode === 'edit') && (
  <Card style={{ marginTop: 16 }}>
    <Tabs 
      activeKey={activeTab} 
      onChange={setActiveTab}
      items={[
        enabledModules.includes('contacts') && {
          label: '联系人',
          key: 'contacts',
          children: customer?.id ? <ContactsPanel customerId={customer.id} /> : <div>加载中...</div>
        },
        enabledModules.includes('followups') && {
          label: '跟进记录',
          key: 'followups',
          children: customer?.id ? <FollowupsPanel customerId={customer.id} /> : <div>加载中...</div>
        },
        enabledModules.includes('opportunities') && {
          label: '商机',
          key: 'opportunities',
          children: customer?.id ? <OpportunitiesPanel customerId={customer.id} /> : <div>加载中...</div>
        },
        enabledModules.includes('contracts') && {
          label: '合同',
          key: 'contracts',
          children: customer?.id ? <ContractsPanel customerId={customer.id} /> : <div>加载中...</div>
        },
        enabledModules.includes('orders') && {
          label: '订单',
          key: 'orders',
          children: customer?.id ? <OrdersPanel customerId={customer.id} /> : <div>加载中...</div>
        },
        enabledModules.includes('invoices') && {
          label: '发票',
          key: 'invoices',
          children: customer?.id ? <InvoicesPanel customerId={customer.id} /> : <div>加载中...</div>
        }
      ].filter(Boolean) as any[]}
    />
  </Card>
)}

        {/* 关联页面设置弹窗 */}
        <AssociationSettingsModal
          visible={settingsVisible}
          onCancel={() => setSettingsVisible(false)}
          onOk={handleSettingsOk}
        />

        {/* 模块管理弹窗 */}
        <Modal
          title={`${getModuleName(currentModule)}管理`}
          visible={moduleModalVisible}
          onCancel={() => setModuleModalVisible(false)}
          footer={null}
          width={800}
          destroyOnClose
        >
          {renderModuleContent()}
        </Modal>
      </div>
      </PageTransition>
    );
  }

  // 编辑或创建模式下的表单内容
  return (
    <PageTransition type="jelly">
    <div>
      <Row justify="space-between" align="middle">
        <Col>
          <Title level={2}>{mode === 'create' ? '创建客户' : '编辑客户'}</Title>
        </Col>
        <Col>
          <Space>
            <Button 
              type="primary" 
              icon={<SaveOutlined />} 
              onClick={handleSave}
            >
              保存
            </Button>
            <Button 
              icon={<CloseOutlined />} 
              onClick={onClose}
            >
              关闭
            </Button>
          </Space>
        </Col>
      </Row>

      {/* 客户基本信息表单 */}
      <Card>
        <Form
          form={form}
          layout="vertical"
        >
          <Divider orientation="left">基本信息</Divider>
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
                name="customerSubtype"
                label="客户子类型"
              >
                <Select placeholder="请选择客户子类型">
                  <Option value="学校">学校</Option>
                  <Option value="教研单位">教研单位</Option>
                  <Option value="教育机构">教育机构</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="relationshipStatus"
                label="客情状态"
              >
                <Select placeholder="请选择客情状态">
                  <Option value="优秀">优秀</Option>
                  <Option value="良好">良好</Option>
                  <Option value="一般">一般</Option>
                  <Option value="未建联">未建联</Option>
                </Select>
              </Form.Item>
            </Col>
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
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="totalSize"
                label="整体规模"
              >
                <Input placeholder="请输入整体规模" addonAfter="人" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="seniorThreeSize"
                label="高三人数规模"
              >
                <Input placeholder="请输入高三人数规模" addonAfter="人" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="companySize"
                label="规模等级"
              >
                <Select placeholder="请选择规模等级">
                  {sizeOptions.map(size => (
                    <Option key={size} value={size}>{size}</Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="annualRevenue"
                label="年营业额"
              >
                <Input placeholder="请输入年营业额" addonAfter="万元" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="website"
                label="网站"
              >
                <Input placeholder="请输入网站地址" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="phone"
                label="电话"
              >
                <Input placeholder="请输入联系电话" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="fax"
                label="传真"
              >
                <Input placeholder="请输入传真号码" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item
                name="address"
                label="地址"
                rules={[{ required: true, message: '请输入详细地址' }]}
              >
                <Input placeholder="请输入详细地址" />
              </Form.Item>
            </Col>
          </Row>



          <Divider orientation="left">客户描述</Divider>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item
                name="description"
                label="描述"
              >
                <Input.TextArea 
                  placeholder="请输入客户详细描述信息" 
                  rows={6} 
                />
              </Form.Item>
            </Col>
          </Row>

          <Divider orientation="left">备注信息</Divider>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item
                name="notes"
                label="备注"
              >
                <Input.TextArea 
                  placeholder="请输入备注信息" 
                  rows={4} 
                />
              </Form.Item>
            </Col>
          </Row>
          
          {canSeeOwner() && (
            <Row gutter={16}>
              <Col span={12}>
                <OwnerField name="assignedTo" label="负责人" required={false} />
              </Col>
            </Row>
          )}
        </Form>
      </Card>

      {/* 关联页面设置弹窗 */}
      <AssociationSettingsModal
        visible={settingsVisible}
        onCancel={() => setSettingsVisible(false)}
        onOk={handleSettingsOk}
      />

      {/* 模块管理弹窗 */}
      <Modal
        title={`${getModuleName(currentModule)}管理`}
        visible={moduleModalVisible}
        onCancel={() => setModuleModalVisible(false)}
        footer={null}
        width={800}
        destroyOnClose
      >
        {renderModuleContent()}
      </Modal>
    </div>
    </PageTransition>
  );
};

export default CustomerDetail;
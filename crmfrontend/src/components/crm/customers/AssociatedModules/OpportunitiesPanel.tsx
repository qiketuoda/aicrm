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
  InputNumber,
  message,
  Progress,
  Dropdown,
  Menu,
  Row,
  Col
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  DollarOutlined,
  MoreOutlined,
  EyeOutlined
} from '@ant-design/icons';
import { Opportunity,Contact,User, Contract } from '@/types';
// import apiClient from '@/services/api';
import { opportunityService,contactService,userService, contractService } from '@/services';
import { useOwnerField } from '@/hooks/useOwnerField';
import OwnerField from '@/components/common/OwnerField';

const { Option } = Select;

interface OpportunitiesPanelProps {
  customerId?: number;
}

const OpportunitiesPanel: React.FC<OpportunitiesPanelProps> = ({ customerId }) => {
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingOpportunity, setEditingOpportunity] = useState<Opportunity | null>(null);
  const [viewingOpportunity, setViewingOpportunity] = useState<Opportunity | null>(null);
  const [form] = Form.useForm();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [viewModalVisible, setViewModalVisible] = useState(false);
  const [contactsLoading, setContactsLoading] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const { canSeeOwner } = useOwnerField();

  // 加载联系人数据
  const loadContacts = async () => {
    if (!customerId) return;
    
    setContactsLoading(true);
    try {
      const customerContacts = await contactService.getContactsByCustomer(customerId);
      setContacts(customerContacts);
    } catch (error) {
      message.error('加载联系人失败');
      console.error('Error loading contacts:', error);
      setContacts([]);
    } finally {
      setContactsLoading(false);
    }
  };

  // 加载系统用户数据
  const loadUsers = async () => {
    setUsersLoading(true);
    try {
      const userList = await userService.getUsers();
      setUsers(userList);
    } catch (error) {
      message.error('加载用户数据失败');
      console.error('Error loading users:', error);
      setUsers([]);
    } finally {
      setUsersLoading(false);
    }
  };

  useEffect(() => {
    if (customerId) {
      loadOpportunities();
      loadContacts();
      loadContracts();
      loadUsers();
    }
  }, [customerId]);

  const loadContracts = async () => {
    if (!customerId) return;
    try {
      const data = await contractService.getContracts();
      const customerContracts = data.filter(c => c.customerId === customerId);
      setContracts(customerContracts);
    } catch (error) {
      message.error('加载合同数据失败');
      console.error('Error loading contracts:', error);
    }
  };

  // 模态框打开时加载用户数据
  useEffect(() => {
    if (modalVisible) {
      loadUsers();
    }
  }, [modalVisible]);

  // 获取用户名的辅助函数
  const getUserName = (userId?: number): string => {
    if (!userId) return '无';
    const user = users.find(u => u.id === userId);
    return user?.username || user?.fullName || `用户${userId}`;
  };

  // 获取商机关联的联系人
  // 获取商机关联的联系人
  const fetchOpportunityContacts = async (opportunityId: number) => {
    try {
      const data = await opportunityService.getOpportunityContacts(opportunityId);
      return data;
    } catch (error) {
      console.error('获取商机关联联系人失败:', error);
      return [];
    }
  };

  // 获取商机关联的合同
  const fetchOpportunityContracts = async (opportunityId: number) => {
    try {
      const data = await opportunityService.getOpportunityContracts(opportunityId);
      console.log(`商机 ${opportunityId} 从后端获取到的合同原始数据:`, data);
      return data;
    } catch (error) {
      console.error('获取商机关联合同失败:', error);
      return [];
    }
  };

  const loadOpportunities = async () => {
    if (!customerId) return;
    
    setLoading(true);
    try {
      // 确保联系人数据已加载
      if (contacts.length === 0) {
        await loadContacts();
      }
      
      // TODO: 需要添加获取客户相关商机的方法到opportunityService
      const data = await opportunityService.getOpportunities();
      const filteredOpportunities = data.filter(opportunity => {
        return Number(opportunity.customerId) === Number(customerId) ;
      });
      
      // 处理商机数据，添加联系人信息和合同信息
      const processedOpportunities = await Promise.all(filteredOpportunities.map(async (opportunity) => {
        // 获取商机关联的联系人
        const relatedContacts = await fetchOpportunityContacts(opportunity.id);
        
        // 获取商机关联的合同
        const relatedContracts = await fetchOpportunityContracts(opportunity.id);
        
        return {
          ...opportunity,
          contacts: relatedContacts,
          contracts: relatedContracts
        };
      }));
      
      setOpportunities(processedOpportunities);
    } catch (error) {
      message.error('加载商机数据失败');
      console.error('Error loading opportunities:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingOpportunity(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (opportunity: Opportunity) => {
    setEditingOpportunity(opportunity);
    
    // 处理联系人数据，从contacts数组中提取ID
    const contactList = opportunity.contacts ? opportunity.contacts.map(contact => contact.id) : [];
    
    // 处理合同数据，从contracts数组中提取ID
    const contractList = opportunity.contracts ? opportunity.contracts.map(contract => contract.id) : [];
    
    // 先设置基础字段，再设置数组字段
    form.setFieldsValue({
      ...opportunity,
      probability: opportunity.probability * 100, // 转换为百分比显示
      contactIds: contactList,
      contractIds: contractList
    });
    
    setModalVisible(true);
  };

  const handleView = (opportunity: Opportunity) => {
    setViewingOpportunity(opportunity);
    setViewModalVisible(true);
  };

  const handleDelete = (id: number) => {
    Modal.confirm({
      title: '确认删除',
      content: '确定要删除这个商机吗？',
      onOk: async () => {
        try {
          // Deleted: await apiClient.delete(`/crm/opportunities/${id}`);
          await opportunityService.deleteOpportunity(id);
          setOpportunities(opportunities.filter(opportunity => opportunity.id !== id));
          message.success('商机删除成功');
        } catch (error) {
          message.error('删除商机失败');
          console.error('Error deleting opportunity:', error);
        }
      }
    });
  };

  const handleFinish = async (values: any) => {
    try {
      const { contactIds, contractIds, ...basicValues } = values;
      
      // 转换 probability 字段为小数
      const submitValues = {
        ...basicValues,
        probability: basicValues.probability / 100
      };
      
      if (editingOpportunity) {
        // 编辑商机基本信息
        await opportunityService.updateOpportunity(editingOpportunity.id, {
          ...submitValues,
          customerId: customerId
        });
        
        // 更新联系人关联（即使是空数组也需要调用，以清空之前的关联）
        await opportunityService.associateContactsWithOpportunity(editingOpportunity.id, contactIds || []);
        
        // 更新合同关联（即使是空数组也需要调用，以清空之前的关联）
        await opportunityService.associateContractsWithOpportunity(editingOpportunity.id, contractIds || []);
        
        // 重新加载商机数据以确保关联正确显示
        await loadOpportunities();
        message.success('商机更新成功');
      } else {
        // 创建商机
        if (!customerId) {
          throw new Error('缺少客户ID');
        }
        
        const newOpportunity = await opportunityService.createOpportunity({
          ...submitValues,
          customerId: customerId
        });
        
        // 关联联系人
        if (newOpportunity.id) {
          await opportunityService.associateContactsWithOpportunity(newOpportunity.id, contactIds || []);
        }
        
        // 关联合同
        if (newOpportunity.id) {
          await opportunityService.associateContractsWithOpportunity(newOpportunity.id, contractIds || []);
        }
        
        // 重新加载商机数据以确保关联正确显示
        await loadOpportunities();
        message.success('商机创建成功');
      }
      setModalVisible(false);
    } catch (error) {
      message.error(editingOpportunity ? '更新商机失败' : '创建商机失败');
      console.error('Error saving opportunity:', error);
    }
  };

  const getStageTag = (stage: string) => {
    switch (stage) {
      case 'lead':
        return <Tag color="default">线索</Tag>;
      case 'qualified':
        return <Tag color="blue">已确认</Tag>;
      case 'proposal':
        return <Tag color="orange">方案</Tag>;
      case 'negotiation':
        return <Tag color="gold">谈判</Tag>;
      case 'won':
        return <Tag color="green">成功</Tag>;
      case 'lost':
        return <Tag color="red">失败</Tag>;
      default:
        return <Tag color="default">未知</Tag>;
    }
  };

  const columns = [
    {
      title: '商机名称',
      dataIndex: 'opportunityName',
      key: 'opportunityName',
      render: (text: string, record: any) => {
        return record.opportunityName || record.name || record.title || '无名称';
      }
    },
    {
      title: '金额',
      dataIndex: 'amount',
      key: 'amount',
      render: (amount: number, record: Opportunity) => (
        <Space>
          <DollarOutlined />
          {amount?.toLocaleString()} {record.currency || 'CNY'}
        </Space>
      )
    },
    {
      title: '阶段',
      dataIndex: 'opportunityStage',
      key: 'opportunityStage',
      render: (stage: string) => getStageTag(stage),
    },
    {
      title: '成交概率',
      dataIndex: 'probability',
      key: 'probability',
      render: (probability: number) => `${(probability * 100).toFixed(2)}%`
    },
    {
      title: '关联联系人',
      dataIndex: 'contacts',
      key: 'contacts',
      render: (contacts: any[]) => {
        if (!contacts || contacts.length === 0) {
          return '无';
        }
        return (
          <Space direction="vertical" size={4}>
            {contacts.map((contact) => (
              <Tag key={contact.id}>{contact.name}</Tag>
            ))}
          </Space>
        );
      }
    },
    {
      title: '关联合同',
      dataIndex: 'contracts',
      key: 'contracts',
      render: (contracts: any[]) => {
        if (!contracts || contracts.length === 0) {
          return '无';
        }
        return (
          <Space direction="vertical" size={4}>
            {contracts.map((contract) => (
              <Tag key={contract.id}>{contract.contractNumber}</Tag>
            ))}
          </Space>
        );
      }
    },

    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Opportunity) => {
        const menu = (
          <Menu>
            <Menu.Item key="view" onClick={() => handleView(record)}>
              <Space>
                <EyeOutlined />
                <span>查看</span>
              </Space>
            </Menu.Item>
            <Menu.Item key="edit" onClick={() => handleEdit(record)}>
              <Space>
                <EditOutlined />
                <span>编辑</span>
              </Space>
            </Menu.Item>
            <Menu.Item key="delete" onClick={() => handleDelete(record.id)} danger>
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

  return (
    <div>
      <div style={{ marginBottom: 16, textAlign: 'right' }}>
        <Button 
          type="primary" 
          icon={<PlusOutlined />}
          onClick={handleCreate}
        >
          新建商机
        </Button>
      </div>
      
      <Table
        dataSource={opportunities}
        columns={columns}
        loading={loading}
        rowKey="id"
        pagination={{
          pageSize: 5,
        }}
      />

      <Modal
        title={editingOpportunity ? "编辑商机" : "新建商机"}
        visible={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleFinish}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="opportunityName"
                label="商机名称"
                rules={[{ required: true, message: '请输入商机名称' }]}
              >
                <Input placeholder="请输入商机名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="projectCategory"
                label="商机类型"
                rules={[{ required: true, message: '请选择商机类型' }]}
              >
                <Select placeholder="请选择商机类型">
                  <Option value="备考会">备考会</Option>
                  <Option value="考试测评">考试测评</Option>
                  <Option value="框架传媒">框架传媒</Option>
                  <Option value="高招会">高招会</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="amount"
            label="商机金额"
            rules={[{ required: true, message: '请输入商机金额' }]}
          >
            <InputNumber 
              placeholder="请输入商机金额" 
              style={{ width: '100%' }} 
              formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={value => value ? parseFloat(value.replace(/,/g, '')) : 0}
              addonAfter="元"
            />
          </Form.Item>

          <Form.Item
            name="opportunityStage"
            label="阶段"
            rules={[{ required: true, message: '请选择阶段' }]}
          >
            <Select placeholder="请选择阶段">
              <Option value="lead">线索</Option>
              <Option value="qualified">已确认</Option>
              <Option value="proposal">方案</Option>
              <Option value="negotiation">谈判</Option>
              <Option value="won">成功</Option>
              <Option value="lost">失败</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="probability"
            label="成交概率 (%)"
            rules={[{ required: true, message: '请输入成交概率' }]}
          >
            <InputNumber 
              placeholder="请输入成交概率" 
              style={{ width: '100%' }} 
              min={0}
              max={100}
              precision={2}
              formatter={value => `${value}%`}
              parser={(value: string | undefined): number => value ? parseFloat(value.replace('%', '')) : 0}
            />
          </Form.Item>

          {canSeeOwner() && (
            <OwnerField name="assignedTo" label="负责人" required={true} />
          )}

          <Form.Item
            name="contactIds"
            label="关联联系人"
            rules={[{ required: false, message: '请选择关联联系人' }]}
          >
            <Select 
              placeholder="请选择关联联系人" 
              mode="multiple" 
              disabled={contactsLoading}
              loading={contactsLoading}
            >
              {contacts.map(contact => (
                <Option key={contact.id} value={contact.id}>
                  {contact.name} ({contact.phone || contact.email || '无联系方式'})
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="contractIds"
            label="关联合同"
            rules={[{ required: false, message: '请选择关联合同' }]}
          >
            <Select 
              placeholder="请选择关联合同" 
              mode="multiple" 
            >
              {contracts.map(contract => (
                <Option key={contract.id} value={contract.id}>
                  {contract.contractNumber} - {contract.name}
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit">
                保存
              </Button>
              <Button onClick={() => setModalVisible(false)}>
                取消
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* 查看商机详情模态框 */}
      <Modal
        title="商机详情"
        visible={viewModalVisible}
        onCancel={() => setViewModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setViewModalVisible(false)}>
            关闭
          </Button>
        ]}
        width={600}
      >
        {viewingOpportunity && (
            <div>
              <Space direction="vertical" style={{ width: '100%' }}>
                <div><strong>商机名称:</strong> {viewingOpportunity.opportunityName || '无名称'}</div>
            <div><strong>商机类型:</strong> {viewingOpportunity.projectCategory || '无'}</div>
            <div><strong>金额:</strong> {viewingOpportunity.amount?.toLocaleString()} {viewingOpportunity.currency || 'CNY'}</div>
                <div><strong>阶段:</strong> {getStageTag(viewingOpportunity.opportunityStage)}</div>
                <div><strong>成交概率:</strong> {(viewingOpportunity.probability * 100).toFixed(2)}%</div>
                {canSeeOwner() && (
                  <div><strong>负责人:</strong> {getUserName(viewingOpportunity.assignedTo)}</div>
                )}
                <div><strong>关联联系人:</strong> {viewingOpportunity.contacts && viewingOpportunity.contacts.length > 0 ? (
                  <Space direction="vertical" size={4}>
                    {viewingOpportunity.contacts.map((contact: any) => (
                      <Tag key={contact.id}>{contact.name}</Tag>
                    ))}
                  </Space>
                ) : '无'}</div>
                <div><strong>关联合同:</strong> {viewingOpportunity.contracts && viewingOpportunity.contracts.length > 0 ? (
                  <Space direction="vertical" size={4}>
                    {viewingOpportunity.contracts.map((contract: any) => (
                      <Tag key={contract.id}>{contract.contractNumber}</Tag>
                    ))}
                  </Space>
                ) : '无'}</div>
                <div><strong>创建时间:</strong> {viewingOpportunity.createdAt || '无'}</div>
              </Space>
            </div>
          )}
      </Modal>
    </div>
  );
};

export default OpportunitiesPanel;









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
//   InputNumber,
//   message,
//   Progress
// } from 'antd';
// import {
//   PlusOutlined,
//   EditOutlined,
//   DeleteOutlined,
//   DollarOutlined
// } from '@ant-design/icons';
// import {Opportunity} from '@/types'

// const { Option } = Select;



// const OpportunitiesPanel: React.FC = () => {
//   const [opportunities, setOpportunities] = useState<Opportunity[]>([
//     {
//       id: 1,
//       name: '企业级软件采购项目',
//       amount: 500000,
//       opportunityStage: 'negotiation',
//       currency:'CNY',
//       customerId:2,
//       probability: 75,
//       assignedTo: 1,
//       createdAt: '2023-05-01',
//       updatedAt: '2023-05-01',
//     },
//     {
//       id: 2,
//       name: '云服务年度合同',
//       amount: 1200000,
//       opportunityStage: 'proposal',
//       currency:'CNY',
//       customerId:2,
//       probability: 50,
//       assignedTo: 2,
//       createdAt: '2023-06-01',
//       updatedAt: '2023-06-01',
//     },
//     {
//       id: 3,
//       name: '软件集成项目',
//       amount: 800000,
//       opportunityStage: 'qualified',
//       currency:'CNY',
//       customerId:2,
//       probability: 90,
//       assignedTo: 1,
//       createdAt: '2023-07-01',
//       updatedAt: '2023-07-01',
//     }
//   ]);
  
//   const [loading] = useState(false);
//   const [modalVisible, setModalVisible] = useState(false);
//   const [editingOpportunity, setEditingOpportunity] = useState<Opportunity | null>(null);
//   const [form] = Form.useForm();

//   const handleCreate = () => {
//     setEditingOpportunity(null);
//     form.resetFields();
//     setModalVisible(true);
//   };

//   const handleEdit = (opportunity: Opportunity) => {
//     setEditingOpportunity(opportunity);
//     form.setFieldsValue(opportunity);
//     setModalVisible(true);
//   };

//   const handleDelete = (id: number) => {
//     setOpportunities(opportunities.filter(opportunity => opportunity.id !== id));
//     message.success('商机删除成功');
//   };

//   const handleFinish = (values: any) => {
//     if (editingOpportunity) {
//       // 编辑商机
//       setOpportunities(opportunities.map(opportunity => 
//         opportunity.id === editingOpportunity.id 
//           ? { ...values, id: editingOpportunity.id } 
//           : opportunity
//       ));
//       message.success('商机更新成功');
//     } else {
//       // 创建商机
//       const newOpportunity = {
//         ...values,
//         id: opportunities.length > 0 ? Math.max(...opportunities.map(c => c.id)) + 1 : 1,
//         created_at: new Date().toISOString().split('T')[0]
//       };
//       setOpportunities([newOpportunity, ...opportunities]);
//       message.success('商机创建成功');
//     }
//     setModalVisible(false);
//   };

//   const getStageTag = (stage: string) => {
//     switch (stage) {
//       case 'lead':
//         return <Tag color="default">线索</Tag>;
//       case 'qualified':
//         return <Tag color="blue">已确认</Tag>;
//       case 'proposal':
//         return <Tag color="orange">方案</Tag>;
//       case 'negotiation':
//         return <Tag color="gold">谈判</Tag>;
//       case 'won':
//         return <Tag color="green">成功</Tag>;
//       case 'lost':
//         return <Tag color="red">失败</Tag>;
//       default:
//         return <Tag color="default">未知</Tag>;
//     }
//   };

//   const columns = [
//     {
//       title: '商机名称',
//       dataIndex: 'name',
//       key: 'name',
//     },
//     {
//       title: '金额',
//       dataIndex: 'value',
//       key: 'value',
//       render: (value: number) => (
//         <Space>
//           <DollarOutlined />
//           {value.toLocaleString()}
//         </Space>
//       )
//     },
//     {
//       title: '阶段',
//       dataIndex: 'stage',
//       key: 'stage',
//       render: (stage: string) => getStageTag(stage),
//     },
//     {
//       title: '成交概率',
//       dataIndex: 'probability',
//       key: 'probability',
//       render: (probability: number) => (
//         <Progress percent={probability} size="small" />
//       )
//     },
//     {
//       title: '预计成交日期',
//       dataIndex: 'expected_close_date',
//       key: 'expected_close_date',
//     },
//     {
//       title: '负责人',
//       dataIndex: 'owner',
//       key: 'owner',
//     },
//     {
//       title: '创建时间',
//       dataIndex: 'created_at',
//       key: 'created_at',
//     },
//     {
//       title: '操作',
//       key: 'action',
//       render: (_: any, record: Opportunity) => (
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
//           新建商机
//         </Button>
//       </div>
      
//       <Table
//         dataSource={opportunities}
//         columns={columns}
//         loading={loading}
//         rowKey="id"
//         pagination={{
//           pageSize: 5,
//         }}
//       />

//       <Modal
//         title={editingOpportunity ? "编辑商机" : "新建商机"}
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
//             name="name"
//             label="商机名称"
//             rules={[{ required: true, message: '请输入商机名称' }]}
//           >
//             <Input placeholder="请输入商机名称" />
//           </Form.Item>

//           <Form.Item
//             name="value"
//             label="商机金额"
//             rules={[{ required: true, message: '请输入商机金额' }]}
//           >
//             <InputNumber 
//               placeholder="请输入商机金额" 
//               style={{ width: '100%' }} 
//               formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
//               parser={value => value ? parseFloat(value.replace(/,/g, '')) : 0}
//               addonAfter="元"
//             />
//           </Form.Item>

//           <Form.Item
//             name="stage"
//             label="阶段"
//             rules={[{ required: true, message: '请选择阶段' }]}
//           >
//             <Select placeholder="请选择阶段">
//               <Option value="lead">线索</Option>
//               <Option value="qualified">已确认</Option>
//               <Option value="proposal">方案</Option>
//               <Option value="negotiation">谈判</Option>
//               <Option value="won">成功</Option>
//               <Option value="lost">失败</Option>
//             </Select>
//           </Form.Item>

//           <Form.Item
//             name="probability"
//             label="成交概率 (%)"
//             rules={[{ required: true, message: '请输入成交概率' }]}
//           >
//             <InputNumber 
//               placeholder="请输入成交概率" 
//               style={{ width: '100%' }} 
//               min={0}
//               max={100}
//               addonAfter="%"
//             />
//           </Form.Item>

//           <Form.Item
//             name="expected_close_date"
//             label="预计成交日期"
//             rules={[{ required: true, message: '请选择预计成交日期' }]}
//           >
//             <Input placeholder="请选择预计成交日期" type="date" />
//           </Form.Item>

//           <Form.Item
//             name="owner"
//             label="负责人"
//             rules={[{ required: true, message: '请输入负责人' }]}
//           >
//             <Input placeholder="请输入负责人" />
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

// export default OpportunitiesPanel;
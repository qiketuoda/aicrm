import React, { useEffect, useState } from 'react';
import {
  Card,
  Typography,
  Button,
  Tag,
  Space,
  Form,
  Input,
  InputNumber,
  Select,
  DatePicker,
  Divider,
  message,
  Modal,
  Row,
  Col,
  List
} from 'antd';
import {
  CloseOutlined,
  SaveOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
// 引入聚合接口服务和类型定义
import { opportunityService, customerService, userService, contactService, contractService, compositeBusinessService } from '@/services';
import { Opportunity, Customer, User, Contact, Contract } from '@/types';
import OwnerField from '@/components/common/OwnerField';

const { Title } = Typography;
const { Option } = Select;

interface OpportunityCreateModalProps {
  visible: boolean;
  onCancel: () => void;
  onSuccess?: () => void;
}

const OpportunityCreateModal: React.FC<OpportunityCreateModalProps> = ({ visible, onCancel, onSuccess }) => {
  const [form] = Form.useForm();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [opportunityContacts, setOpportunityContacts] = useState<Contact[]>([]); // 新增：商机关联的联系人列表
  const [allContracts, setAllContracts] = useState<Contract[]>([]); // 新增：所有合同列表
  const [pendingContractIds, setPendingContractIds] = useState<number[]>([]); // 新增：待关联的合同ID
  const [loading, setLoading] = useState(false);
  const [contactLoading, setContactLoading] = useState(false); // 新增：联系人操作加载状态
  const [contractLoading, setContractLoading] = useState(false); // 新增：合同操作加载状态
  const [selectedContactIds, setSelectedContactIds] = useState<number[]>([]); // 新增：选中的联系人ID
  const [selectedContractIds, setSelectedContractIds] = useState<number[]>([]); // 新增：选中的合同ID
  const [pendingContactIds, setPendingContactIds] = useState<number[]>([]); // 新增：待关联的联系人ID

  useEffect(() => {
    if (visible) {
      // 加载客户、用户、联系人和合同数据
      fetchCustomers();
      fetchUsers();
      fetchAllContracts();
    }
  }, [visible]);

  const fetchCustomers = async () => {
    try {
      const data = await customerService.getCustomers();
      setCustomers(data);
    } catch (error) {
      message.error('获取客户数据失败');
    }
  };

  const fetchUsers = async () => {
    try {
      const data = await userService.getUsers(0, 100);
      setUsers(data);
    } catch (error) {
      message.error('获取用户数据失败');
    }
  };

  // 根据客户ID获取联系人
  const fetchContactsByCustomer = async (customerId: number) => {
    try {
      const data = await contactService.getContactsByCustomer(customerId);
      setContacts(data);
    } catch (error) {
      message.error('获取联系人数据失败');
    }
  };

  // 新增：关联联系人到商机
  const associateContactsToOpportunity = async () => {
    if (!selectedContactIds || selectedContactIds.length === 0) {
      message.warning('请选择要关联的联系人');
      return;
    }

    // 检查是否已存在待关联的联系人ID，避免重复
    const uniqueContactIds = [...new Set([...pendingContactIds, ...selectedContactIds])];
    setPendingContactIds(uniqueContactIds);
    message.success(`${selectedContactIds.length}个联系人已添加到待关联列表`);
    setSelectedContactIds([]); // 清空选择
  };

  // 新增：从待关联列表中移除联系人
  const removePendingContact = async (contactId: number) => {
    setPendingContactIds(prev => prev.filter(id => id !== contactId));
    setOpportunityContacts(prev => prev.filter(contact => contact.id !== contactId));
  };

  // 客户选择变化时，获取相关联系人
  const handleCustomerChange = async (customerId: number) => {
    if (customerId) {
      await fetchContactsByCustomer(customerId);
      // 根据客户ID获取合同列表
      await fetchContractsByCustomer(customerId);
      // 重置联系人选择
      form.setFieldsValue({ contactId: undefined });
    } else {
      setContacts([]);
      setAllContracts([]);
      form.setFieldsValue({ contactId: undefined });
    }
  };

  // 新增：获取所有合同列表
  const fetchAllContracts = async () => {
    try {
      const data = await contractService.getContracts();
      setAllContracts(data);
    } catch (error) {
      message.error('获取合同列表失败');
    }
  };

  // 新增：根据客户ID获取合同列表
  const fetchContractsByCustomer = async (customerId: number) => {
    try {
      setContractLoading(true);
      const data = await contractService.getContracts(customerId);
      setAllContracts(data);
    } catch (error) {
      message.error('获取合同列表失败');
    } finally {
      setContractLoading(false);
    }
  };

  // 新增：关联合同到商机
  const associateContractsToOpportunity = async () => {
    if (!selectedContractIds || selectedContractIds.length === 0) {
      message.warning('请选择要关联的合同');
      return;
    }

    // 检查是否已存在待关联的合同ID，避免重复
    const uniqueContractIds = [...new Set([...pendingContractIds, ...selectedContractIds])];
    setPendingContractIds(uniqueContractIds);
    message.success(`${selectedContractIds.length}个合同已添加到待关联列表`);
    setSelectedContractIds([]); // 清空选择
  };

  // 新增：从待关联列表中移除合同
  const removePendingContract = async (contractId: number) => {
    setPendingContractIds(prev => prev.filter(id => id !== contractId));
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);

      // 创建新记录
      const submitData = {
        ...values,
        expectedCloseDate: values.expectedCloseDate ? values.expectedCloseDate.format('YYYY-MM-DD') : '',
        probability: values.probability / 100, // 转换回小数
      };
      const createData: any = {};
      Object.keys(submitData).forEach(key => {
        if (submitData[key] !== undefined && submitData[key] !== null) {
          createData[key] = submitData[key];
        }
      });

      // 为后端API准备数据，将前端字段映射到后端字段
      const backendData = {
        ...createData,
        name: values.opportunityName, // 后端字段名为name，不是opportunityName
        opportunity_stage: values.opportunityStage, // 后端字段使用下划线
        expected_close_date: values.expectedCloseDate ? values.expectedCloseDate.format('YYYY-MM-DD') : '',
        customer_id: values.customerId,
        contact_id: values.contactId,
        assigned_to: values.assignedTo
      };

      // 创建商机
      const result = await opportunityService.createOpportunity(createData);

      // 如果有待关联的联系人，在商机创建后进行关联
      if (pendingContactIds.length > 0) {
        try {
          await opportunityService.associateContactsWithOpportunity(result.id, pendingContactIds);
        } catch (error) {
          message.warning('联系人关联失败');
        }
      }

      // 如果有待关联的合同，在商机创建后进行关联
      if (pendingContractIds.length > 0) {
        try {
          await opportunityService.associateContractsWithOpportunity(result.id, pendingContractIds);
        } catch (error) {
          message.warning('合同关联失败');
        }
      }

      message.success('商机创建成功');

      if (onSuccess) {
        onSuccess();
      }
      handleCancel();
    } catch (error) {
      message.error('商机创建失败');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    form.resetFields();
    setContacts([]);
    setOpportunityContacts([]);
    setSelectedContactIds([]);
    setPendingContactIds([]);
    onCancel();
  };

  return (
    <div style={{ padding: 24 }}>
      <Form
        form={form}
        layout="vertical"
      >
        <Divider orientation="left">基本信息</Divider>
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
              label="项目类型"
              rules={[{ required: true, message: '请选择项目类型' }]}
            >
              <Select placeholder="请选择项目类型">
                <Option value="备考会">备考会</Option>
                <Option value="考试测评">考试测评</Option>
                <Option value="框架传媒">框架传媒</Option>
                <Option value="高招会">高招会</Option>
              </Select>
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="customerId"
              label="客户"
              rules={[{ required: true, message: '请选择客户' }]}
            >
              <Select
                placeholder="请选择客户"
                showSearch
                optionFilterProp="children"
                loading={customers.length === 0}
                onChange={handleCustomerChange}
              >
                {customers.map(customer => (
                  <Option key={customer.id} value={customer.id}>
                    {customer.customerName}
                  </Option>
                ))}
              </Select>
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="amount"
              label="商机金额"
              rules={[{ required: true, message: '请输入商机金额' }]}
            >
              <InputNumber
                placeholder="请输入商机金额"
                style={{ width: '100%' }}
                formatter={value => `¥ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                parser={value => value ? parseFloat(value.replace(/¥\s?|(,*)/g, '')) : 0}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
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
          </Col>
          <Col span={12}>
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
          </Col>
          <Col span={12}>
            <Form.Item
              name="expectedCloseDate"
              label="预计成交日期"
              rules={[{ required: true, message: '请选择预计成交日期' }]}
            >
              <DatePicker style={{ width: '100%' }} placeholder="请选择预计成交日期" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          
        </Row>

        <Row gutter={16}>
          
        </Row>

        <Row gutter={16}>
          <Col span={12}>
            <OwnerField
              name="assignedTo"
              label="负责人"
              required={true}
            />
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={24}>
            <Form.Item
              name="description"
              label="备注"
            >
              <Input.TextArea
                placeholder="请输入备注信息"
                rows={4}
              />
            </Form.Item>
          </Col>
        </Row>
      </Form>

      {/* 新增：商机关联联系人编辑区 - 在创建模式下显示 */}
      <Divider orientation="left">关联联系人</Divider>
      <Card>
        <div style={{ marginBottom: 16 }}>
          <Select
            mode="multiple"
            placeholder="选择要关联的联系人"
            style={{ width: '70%' }}
            loading={contactLoading}
            disabled={!form.getFieldValue('customerId')}
            value={selectedContactIds}
            onChange={(value) => {
              // 确保值是数字数组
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
              .filter(contact => !pendingContactIds.some(id => id === contact.id)) // 过滤掉已选择的联系人
              .map(contact => (
                <Select.Option key={contact.id} value={contact.id}>
                  {contact.name} ({contact.email})
                </Select.Option>
              ))
            }
          </Select>
          <Button
            type="primary"
            style={{ marginLeft: 8 }}
            loading={contactLoading}
            disabled={!form.getFieldValue('customerId') || selectedContactIds.length === 0}
            onClick={associateContactsToOpportunity}
          >
            添加到关联列表
          </Button>
        </div>

        <List
          loading={contactLoading}
          dataSource={pendingContactIds.map(id => contacts.find(c => c.id === id)).filter(Boolean) as Contact[]}
          renderItem={(contact) => (
            <List.Item
              actions={[
                <Button
                  type="link"
                  danger
                  onClick={() => removePendingContact(contact.id)}
                >
                  移除
                </Button>,
              ]}
            >
              <List.Item.Meta
                title={
                  <span>
                    {contact.name}
                  </span>
                }
                description={`邮箱: ${contact.email} | 电话: ${contact.phone || '未填写'} | 职位: ${contact.jobTitle || '未填写'}`}
              />
            </List.Item>
          )}
        />
      </Card>

      {/* 新增：商机关联合同编辑区 - 在创建模式下显示 */}
      <Divider orientation="left">关联合同</Divider>
      <Card>
        <div style={{ marginBottom: 16 }}>
          <Select
                mode="multiple"
                placeholder="选择要关联的合同"
                style={{ width: '70%' }}
                loading={contractLoading}
                disabled={!form.getFieldValue('customerId')}
                value={selectedContractIds}
                onChange={(value) => {
                  // 确保值是数字数组
                  const numberValues = value ? value.map(id => Number(id)) : [];
                  setSelectedContractIds(numberValues);
                }}
                filterOption={(input, option) =>
                  option?.children ?
                  String(option.children).toLowerCase().includes(input.toLowerCase())
                  : false
                }
              >
                {allContracts
                  .filter(contract => !pendingContractIds.some(id => id === contract.id)) // 过滤掉已选择的合同
                  .map(contract => (
                    <Select.Option key={contract.id} value={contract.id}>
                      {contract.contractName} ({contract.contractNumber})
                    </Select.Option>
                  ))
                }
              </Select>
          <Button
            type="primary"
            style={{ marginLeft: 8 }}
            loading={contractLoading}
            disabled={selectedContractIds.length === 0}
            onClick={associateContractsToOpportunity}
          >
            添加到关联列表
          </Button>
        </div>

        <List
          loading={contractLoading}
          dataSource={pendingContractIds.map(id => allContracts.find(c => c.id === id)).filter(Boolean) as any[]}
          renderItem={(contract) => (
            <List.Item
              actions={[
                <Button
                  type="link"
                  danger
                  onClick={() => removePendingContract(contract.id)}
                >
                  移除
                </Button>,
              ]}
            >
              <List.Item.Meta
                  title={
                    <span>
                      {contract.contractName}
                      <Tag color="green" style={{ marginLeft: 8 }}>{contract.contractNumber}</Tag>
                    </span>
                  }
                  description={`金额: ¥${contract.amount} | 状态: ${contract.status}`}
                />
            </List.Item>
          )}
          locale={{ emptyText: '暂无待关联合同' }}
        />
      </Card>

      {/* 底部操作按钮 */}
      <div style={{ 
        position: 'absolute', 
        bottom: 0, 
        width: '100%', 
        borderTop: '1px solid #f0f0f0', 
        padding: '10px 16px', 
        background: '#fff',
        display: 'flex',
        justifyContent: 'center', // 居中对齐
        gap: '8px'
      }}>
        <Button onClick={handleCancel}>
          取消
        </Button>
        <Button
          type="primary"
          icon={<SaveOutlined />}
          onClick={handleSave}
          loading={loading}
        >
          创建
        </Button>
      </div>
    </div>
  );
};

export default OpportunityCreateModal;
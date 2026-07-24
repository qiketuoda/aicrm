import React, { useEffect, useState } from 'react';
import {
  Card,
  Typography,
  Descriptions,
  Tag,
  Button,
  Spin,
  Modal
} from 'antd';
import {
  CloseOutlined
} from '@ant-design/icons';
import {Customer,CustomerDetailModalProps} from '@/types'

const { Title } = Typography;



const CustomerDetailModal: React.FC<CustomerDetailModalProps> = ({
  visible,
  customerId,
  onCancel
}) => {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible && customerId) {
      setLoading(true);
      // 模拟获取客户详情
      setTimeout(() => {
        const mockCustomer: Customer = {
          id: customerId,
          customerName: customerId === 1 ? '阿里巴巴集团' : customerId === 2 ? '腾讯科技' : '字节跳动',
          customerType: 'company',
          industry: '互联网',
          companySize: '大型',
          annualRevenue: '5000万',
          website: 'www.example.com',
          phone: '010-12345678',
          fax: '010-87654321',
          address: customerId === 1 ? '杭州市西湖区' : customerId === 2 ? '深圳市南山区' : '北京市海淀区',
          notes: '全球知名的科技公司，业务涵盖多个领域',
          isActive: true,
          assignedTo: 2,
          assignedToType: 'crm',
          isPublic: customerId === 3 ? true : false,
          createdAt: '2023-01-15',
          updatedAt: '2023-01-15',
        };
        setCustomer(mockCustomer);
        setLoading(false);
      }, 500);
    }
  }, [visible, customerId]);

  // const getStatusTag = (status: string) => {
  //   switch (status) {
  //     case 'active':
  //       return <Tag color="green">已分配</Tag>;
  //     case 'public':
  //       return <Tag color="blue">公海</Tag>;
  //     case 'inactive':
  //       return <Tag color="red">无效</Tag>;
  //     default:
  //       return <Tag>{status}</Tag>;
  //   }
  // };

  // 定义状态标签函数
  const getStatusTag = (isActive:any) => {
    return isActive ? (
      <Tag color="green" style={{ fontSize: '14px', padding: '4px 8px' }}>
        活跃客户
      </Tag>
    ) : (
      <Tag color="red" style={{ fontSize: '14px', padding: '4px 8px' }}>
        非活跃客户
      </Tag>
    );
  }

  return (
    <Modal
      title="客户详情"
      visible={visible}
      onCancel={onCancel}
      footer={[
        <Button key="close" icon={<CloseOutlined />} onClick={onCancel}>
          关闭
        </Button>
      ]}
      width={800}
      destroyOnClose
    >
      <Spin spinning={loading}>
        {customer && (
          <Card>
            <Descriptions title="基本信息" column={{ xs: 1, sm: 2, md: 3, lg: 4 }} bordered>
              <Descriptions.Item label="客户名称">{customer.customerName}</Descriptions.Item>
              <Descriptions.Item label="行业">{customer.industry}</Descriptions.Item>
              <Descriptions.Item label="规模">{customer.companySize}</Descriptions.Item>
              <Descriptions.Item label="年营业额">{customer.annualRevenue}</Descriptions.Item>
              <Descriptions.Item label="网站">{customer.website}</Descriptions.Item>
              <Descriptions.Item label="电话">{customer.phone}</Descriptions.Item>
              <Descriptions.Item label="传真">{customer.fax}</Descriptions.Item>
              <Descriptions.Item label="是否活跃客户">{getStatusTag(customer.isActive)}</Descriptions.Item>
              <Descriptions.Item label="地址" span={4}>
                {customer.address}
              </Descriptions.Item>
              <Descriptions.Item label="备注" span={4}>
                {customer.notes}
              </Descriptions.Item>
              <Descriptions.Item label="负责人">{customer.assignedTo || '-'}</Descriptions.Item>
              <Descriptions.Item label="创建时间">{customer.createdAt}</Descriptions.Item>
            </Descriptions>
          </Card>
        )}
      </Spin>
    </Modal>
  );
};

export default CustomerDetailModal;
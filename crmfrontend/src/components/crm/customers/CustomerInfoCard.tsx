import React from 'react';
import { Card, Descriptions, Tag, Typography } from 'antd';
import { UserOutlined } from '@ant-design/icons';
import {CustomerInfoCardProps} from '@/types'

const { Title } = Typography;



const CustomerInfoCard: React.FC<CustomerInfoCardProps> = ({ customer }) => {
  const getStatusTag = (isActive: boolean, isPublic: boolean) => {
    if (isPublic) {
      return <Tag color="blue">公海</Tag>;
    } else if (isActive) {
      return <Tag color="green">已分配</Tag>;
    } else {
      return <Tag color="red">无效</Tag>;
    }
  };

  return (
    <Card>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 16 }}>
        <div style={{
          width: 64,
          height: 64,
          borderRadius: '50%',
          backgroundColor: '#1890ff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'white',
          fontSize: 24,
          marginRight: 16
        }}>
          <UserOutlined />
        </div>
        <div>
          <Title level={4} style={{ margin: 0 }}>{customer.customerName}</Title>
          <div style={{ marginTop: 4 }}>
            {getStatusTag(customer.isActive, customer.isPublic)}
          </div>
        </div>
      </div>

      <Descriptions column={1} bordered size="small">
        <Descriptions.Item label="行业">{customer.industry}</Descriptions.Item>
        <Descriptions.Item label="规模">{customer.companySize}</Descriptions.Item>
        <Descriptions.Item label="年营业额">{customer.annualRevenue}</Descriptions.Item>
        <Descriptions.Item label="网站">{customer.website}</Descriptions.Item>
        <Descriptions.Item label="电话">{customer.phone}</Descriptions.Item>
        <Descriptions.Item label="传真">{customer.fax}</Descriptions.Item>
        <Descriptions.Item label="地址">{customer.address}</Descriptions.Item>
        <Descriptions.Item label="负责人">{customer.assignedTo || '-'}</Descriptions.Item>
      </Descriptions>

      {customer.notes && (
        <div style={{ marginTop: 16 }}>
          <h4>备注</h4>
          <p>{customer.notes}</p>
        </div>
      )}
    </Card>
  );
};

export default CustomerInfoCard;
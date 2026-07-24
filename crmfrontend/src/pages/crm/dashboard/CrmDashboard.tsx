import React from 'react';
import { Card, Row, Col, Typography } from 'antd';

const { Title } = Typography;

const CrmDashboard: React.FC = () => {
  return (
    <div>
      <Title level={2}>CRM仪表板</Title>
      <Row gutter={16}>
        <Col span={8}>
          <Card title="客户总数" variant="outlined">
            <p>1,234</p>
          </Card>
        </Col>
        <Col span={8}>
          <Card title="本月新增" variant="outlined">
            <p>45</p>
          </Card>
        </Col>
        <Col span={8}>
          <Card title="成交金额" variant="outlined">
            <p>¥1,234,567</p>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default CrmDashboard;
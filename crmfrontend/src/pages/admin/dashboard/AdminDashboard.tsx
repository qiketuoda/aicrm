import React from 'react';
import { Card, Row, Col, Typography } from 'antd';

const { Title } = Typography;

const AdminDashboard: React.FC = () => {
  return (
    <div>
      <Title level={2}>管理员仪表板</Title>
      <Row gutter={16}>
        <Col span={8}>
          <Card title="用户总数" variant="outlined">
            <p>128</p>
          </Card>
        </Col>
        <Col span={8}>
          <Card title="活跃用户" variant="outlined">
            <p>96</p>
          </Card>
        </Col>
        <Col span={8}>
          <Card title="系统状态" variant="outlined">
            <p>正常运行</p>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default AdminDashboard;
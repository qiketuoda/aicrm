import React, { useEffect, useState } from 'react';
import { Card, Row, Col, Typography } from 'antd';

const { Title } = Typography;

interface ResponsiveLayoutProps {
  children: React.ReactNode;
  title?: string;
  extra?: React.ReactNode;
  className?: string;
}

const ResponsiveLayout: React.FC<ResponsiveLayoutProps> = ({ children, title, extra, className }) => {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkScreenSize = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  return (
    <div className={className}>
      {title && (
        <Row justify="space-between" align="middle" style={{ marginBottom: '16px' }}>
          <Col>
            <Title level={2}>{title}</Title>
          </Col>
          {extra && (
            <Col>
              {extra}
            </Col>
          )}
        </Row>
      )}
      <Card>
        {children}
      </Card>
    </div>
  );
};

export default ResponsiveLayout;
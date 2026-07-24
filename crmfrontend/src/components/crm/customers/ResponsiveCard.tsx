import React from 'react';
import { Card, Typography } from 'antd';

const { Title } = Typography;

interface ResponsiveCardProps {
  children: React.ReactNode;
  title?: string;
  extra?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

const ResponsiveCard: React.FC<ResponsiveCardProps> = ({ 
  children, 
  title, 
  extra, 
  className, 
  style 
}) => {
  return (
    <Card 
      title={title}
      extra={extra}
      className={className}
      style={style}
    >
      {children}
    </Card>
  );
};

export default ResponsiveCard;
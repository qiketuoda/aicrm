import React from 'react';
import { Tag } from 'antd';

interface ResponsiveTagProps {
  children: React.ReactNode;
  color?: string;
  className?: string;
}

const ResponsiveTag: React.FC<ResponsiveTagProps> = ({ 
  children, 
  color, 
  className 
}) => {
  return (
    <Tag 
      color={color} 
      className={className}
    >
      {children}
    </Tag>
  );
};

export default ResponsiveTag;
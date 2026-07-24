import React from 'react';
import { Col } from 'antd';

interface ResponsiveColProps {
  children: React.ReactNode;
  xs?: number;
  sm?: number;
  md?: number;
  lg?: number;
  xl?: number;
  xxl?: number;
  className?: string;
}

const ResponsiveCol: React.FC<ResponsiveColProps> = ({ 
  children, 
  xs = 24, 
  sm = 12, 
  md = 8, 
  lg = 6, 
  xl = 4, 
  xxl = 3,
  className 
}) => {
  return (
    <Col 
      xs={xs} 
      sm={sm} 
      md={md} 
      lg={lg} 
      xl={xl} 
      xxl={xxl}
      className={className}
    >
      {children}
    </Col>
  );
};

export default ResponsiveCol;
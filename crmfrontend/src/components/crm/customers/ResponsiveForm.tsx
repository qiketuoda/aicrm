import React from 'react';
import { Form, Input, Select, Button, Space, Row, Col, Divider } from 'antd';

interface ResponsiveFormProps {
  children: React.ReactNode;
  layout?: 'horizontal' | 'vertical' | 'inline';
  className?: string;
  onSubmit?: (values: any) => void;
}

const ResponsiveForm: React.FC<ResponsiveFormProps> = ({ 
  children, 
  layout = 'vertical', 
  className,
  onSubmit
}) => {
  return (
    <Form layout={layout} className={className}>
      {children}
    </Form>
  );
};

export default ResponsiveForm;
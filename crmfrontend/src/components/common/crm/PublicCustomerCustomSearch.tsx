import React, { useState } from 'react';
import { Select, Col, Input } from 'antd';

const { Option } = Select;

interface PublicCustomerCustomSearchProps {
  onParamsChange?: (params: any) => void;
}

const PublicCustomerCustomSearch: React.FC<PublicCustomerCustomSearchProps> = ({ onParamsChange }) => {
  const [customerType, setCustomerType] = useState<string>('');
  const [industry, setIndustry] = useState<string>('');

  const handleCustomerTypeChange = (value: string) => {
    const newCustomerType = value || '';
    setCustomerType(newCustomerType);
    
    if (onParamsChange) {
      onParamsChange({ customerType: newCustomerType, industry });
    }
  };

  const handleIndustryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newIndustry = e.target.value;
    setIndustry(newIndustry);
    
    if (onParamsChange) {
      onParamsChange({ customerType, industry: newIndustry });
    }
  };

  return (
    <>
      <Col span={6}>
        <div className="ant-form-item">
          <div className="ant-form-item-label">
            <label>客户类型</label>
          </div>
          <div className="ant-form-item-control">
            <Select
              placeholder="请选择客户类型"
              allowClear
              value={customerType}
              onChange={handleCustomerTypeChange}
              style={{ width: '100%' }}
            >
              <Option value="company">企业客户</Option>
              <Option value="individual">个人客户</Option>
            </Select>
          </div>
        </div>
      </Col>
      
      <Col span={6}>
        <div className="ant-form-item">
          <div className="ant-form-item-label">
            <label>行业</label>
          </div>
          <div className="ant-form-item-control">
            <Input
              placeholder="请输入行业"
              value={industry}
              onChange={handleIndustryChange}
            />
          </div>
        </div>
      </Col>
    </>
  );
};

export default PublicCustomerCustomSearch;
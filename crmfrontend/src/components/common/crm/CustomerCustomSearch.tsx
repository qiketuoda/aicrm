import React, { useState } from 'react';
import { Select, Col, Row } from 'antd';

const { Option } = Select;

interface CustomerCustomSearchProps {
  onParamsChange?: (params: any) => void;
}

const CustomerCustomSearch: React.FC<CustomerCustomSearchProps> = ({ onParamsChange }) => {
  const [customerType, setCustomerType] = useState<string>('');
  const [relationshipStatus, setRelationshipStatus] = useState<string>('');

  const handleCustomerTypeChange = (value: string) => {
    const newCustomerType = value || '';
    setCustomerType(newCustomerType);
    
    // 通知UnifiedSearch组件参数变化
    if (onParamsChange) {
      onParamsChange({ customerType: newCustomerType, relationshipStatus });
    }
  };

  const handleRelationshipStatusChange = (value: string) => {
    const newRelationshipStatus = value || '';
    setRelationshipStatus(newRelationshipStatus);
    
    // 通知UnifiedSearch组件参数变化
    if (onParamsChange) {
      onParamsChange({ customerType, relationshipStatus: newRelationshipStatus });
    }
  };

  return (
    <Row gutter={16}>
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
            <label>客情状态</label>
          </div>
          <div className="ant-form-item-control">
            <Select
              placeholder="请选择客情状态"
              allowClear
              value={relationshipStatus}
              onChange={handleRelationshipStatusChange}
              style={{ width: '100%' }}
            >
              <Option value="优秀">优秀</Option>
              <Option value="良好">良好</Option>
              <Option value="一般">一般</Option>
              <Option value="未建联">未建联</Option>
            </Select>
          </div>
        </div>
      </Col>
    </Row>
  );
};

export default CustomerCustomSearch;
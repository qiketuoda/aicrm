import React, { useState } from 'react';
import { Select, Col, Input } from 'antd';

const { Option } = Select;

interface LeadCustomSearchProps {
  onParamsChange?: (params: any) => void;
}

const LeadCustomSearch: React.FC<LeadCustomSearchProps> = ({ onParamsChange }) => {
  const [leadStatus, setLeadStatus] = useState<string>('');
  const [leadSource, setLeadSource] = useState<string>('');
  const [company, setCompany] = useState<string>('');

  const handleStatusChange = (value: string) => {
    const newStatus = value || '';
    setLeadStatus(newStatus);
    
    // 通知UnifiedSearch组件参数变化
    if (onParamsChange) {
      onParamsChange({ leadStatus: newStatus, leadSource, company });
    }
  };

  const handleSourceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newSource = e.target.value;
    setLeadSource(newSource);
    
    // 通知UnifiedSearch组件参数变化
    if (onParamsChange) {
      onParamsChange({ leadStatus, leadSource: newSource, company });
    }
  };

  const handleCompanyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newCompany = e.target.value;
    setCompany(newCompany);
    
    // 通知UnifiedSearch组件参数变化
    if (onParamsChange) {
      onParamsChange({ leadStatus, leadSource, company: newCompany });
    }
  };

  return (
    <>
      <Col span={6}>
        <div className="ant-form-item">
          <div className="ant-form-item-label">
            <label>线索状态</label>
          </div>
          <div className="ant-form-item-control">
            <Select
              placeholder="请选择线索状态"
              allowClear
              value={leadStatus}
              onChange={handleStatusChange}
              style={{ width: '100%' }}
            >
              <Option value="new">新线索</Option>
              <Option value="contacted">已联系</Option>
              <Option value="qualified">合格</Option>
              <Option value="unqualified">不合格</Option>
            </Select>
          </div>
        </div>
      </Col>
      
      <Col span={6}>
        <div className="ant-form-item">
          <div className="ant-form-item-label">
            <label>线索来源</label>
          </div>
          <div className="ant-form-item-control">
            <Input
              placeholder="请输入线索来源"
              value={leadSource}
              onChange={handleSourceChange}
            />
          </div>
        </div>
      </Col>
      
      <Col span={6}>
        <div className="ant-form-item">
          <div className="ant-form-item-label">
            <label>公司名称</label>
          </div>
          <div className="ant-form-item-control">
            <Input
              placeholder="请输入公司名称"
              value={company}
              onChange={handleCompanyChange}
            />
          </div>
        </div>
      </Col>
    </>
  );
};

export default LeadCustomSearch;
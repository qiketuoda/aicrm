import React, { useState } from 'react';
import { Col, Input } from 'antd';


interface ContactCustomSearchProps {
  onParamsChange?: (params: any) => void;
}

const ContactCustomSearch: React.FC<ContactCustomSearchProps> = ({ onParamsChange }) => {
  const [jobTitle, setJobTitle] = useState<string>('');
  const [department, setDepartment] = useState<string>('');

  const handleJobTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newJobTitle = e.target.value;
    setJobTitle(newJobTitle);
    
    if (onParamsChange) {
      onParamsChange({ jobTitle: newJobTitle, department });
    }
  };

  const handleDepartmentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newDepartment = e.target.value;
    setDepartment(newDepartment);
    
    if (onParamsChange) {
      onParamsChange({ jobTitle, department: newDepartment });
    }
  };

  return (
    <>
      <Col span={6}>
        <div className="ant-form-item">
          <div className="ant-form-item-label">
            <label>职位</label>
          </div>
          <div className="ant-form-item-control">
            <Input
              placeholder="请输入职位"
              value={jobTitle}
              onChange={handleJobTitleChange}
            />
          </div>
        </div>
      </Col>
      
      <Col span={6}>
        <div className="ant-form-item">
          <div className="ant-form-item-label">
            <label>部门</label>
          </div>
          <div className="ant-form-item-control">
            <Input
              placeholder="请输入部门"
              value={department}
              onChange={handleDepartmentChange}
            />
          </div>
        </div>
      </Col>
    </>
  );
};

export default ContactCustomSearch;
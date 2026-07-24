import React, { useState } from 'react';
import { Select, Col, DatePicker } from 'antd';
import  { Dayjs } from 'dayjs';

const { Option } = Select;
const { RangePicker } = DatePicker;

interface FollowUpCustomSearchProps {
  onParamsChange?: (params: any) => void;
}

const FollowUpCustomSearch: React.FC<FollowUpCustomSearchProps> = ({ onParamsChange }) => {
  const [followUpType, setFollowUpType] = useState<string>('');
  const [scheduledDateRange, setScheduledDateRange] = useState<[Dayjs | null, Dayjs | null]>([null, null]);

  const handleFollowUpTypeChange = (value: string) => {
    const newType = value || '';
    setFollowUpType(newType);
    
    if (onParamsChange) {
      onParamsChange({ 
        followUpType: newType,
        scheduledStartDate: scheduledDateRange[0]?.format('YYYY-MM-DD'),
        scheduledEndDate: scheduledDateRange[1]?.format('YYYY-MM-DD')
      });
    }
  };

  const handleScheduledDateRangeChange = (dates: [Dayjs | null, Dayjs | null] | null) => {
    const newDateRange = dates || [null, null];
    setScheduledDateRange(newDateRange);
    
    if (onParamsChange) {
      onParamsChange({
        followUpType,
        scheduledStartDate: newDateRange[0]?.format('YYYY-MM-DD'),
        scheduledEndDate: newDateRange[1]?.format('YYYY-MM-DD')
      });
    }
  };

  return (
    <>
      <Col span={6}>
        <div className="ant-form-item">
          <div className="ant-form-item-label">
            <label>跟进类型</label>
          </div>
          <div className="ant-form-item-control">
            <Select
              placeholder="请选择跟进类型"
              allowClear
              value={followUpType}
              onChange={handleFollowUpTypeChange}
              style={{ width: '100%' }}
            >
              <Option value="call">电话</Option>
              <Option value="visit">拜访</Option>
              <Option value="email">邮件</Option>
              <Option value="meeting">会议</Option>
              <Option value="other">其他</Option>
            </Select>
          </div>
        </div>
      </Col>
      
      <Col span={8}>
        <div className="ant-form-item">
          <div className="ant-form-item-label">
            <label>计划时间</label>
          </div>
          <div className="ant-form-item-control">
            <RangePicker
              placeholder={['开始时间', '结束时间']}
              value={scheduledDateRange}
              onChange={handleScheduledDateRangeChange}
              style={{ width: '100%' }}
            />
          </div>
        </div>
      </Col>
    </>
  );
};

export default FollowUpCustomSearch;
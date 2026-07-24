import React, { useState } from 'react';
import { Select, Col, Input, DatePicker } from 'antd';
import dayjs from 'dayjs';

const { Option } = Select;
const { RangePicker } = DatePicker;

interface ContractCustomSearchProps {
  onParamsChange?: (params: any) => void;
}

const ContractCustomSearch: React.FC<ContractCustomSearchProps> = ({ onParamsChange }) => {
  const [status, setStatus] = useState<string>('');
  const [amountRange, setAmountRange] = useState<[number | null, number | null]>([null, null]);
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null]>([null, null]);

  const handleStatusChange = (value: string) => {
    const newStatus = value || '';
    setStatus(newStatus);
    
    if (onParamsChange) {
      onParamsChange({ 
        contractStatus: newStatus,
        minAmount: amountRange[0],
        maxAmount: amountRange[1],
        signingDateStart: dateRange[0]?.format('YYYY-MM-DD'),
        signingDateEnd: dateRange[1]?.format('YYYY-MM-DD')
      });
    }
  };

  const handleAmountRangeChange = (values: [number | null, number | null]) => {
    setAmountRange(values);
    
    if (onParamsChange) {
      onParamsChange({ 
        contractStatus: status,
        minAmount: values[0],
        maxAmount: values[1],
        signingDateStart: dateRange[0]?.format('YYYY-MM-DD'),
        signingDateEnd: dateRange[1]?.format('YYYY-MM-DD')
      });
    }
  };

  const handleDateRangeChange = (dates: [dayjs.Dayjs | null, dayjs.Dayjs | null] | null) => {
    const newDateRange = dates || [null, null];
    setDateRange(newDateRange);
    
    if (onParamsChange) {
      onParamsChange({ 
        contractStatus: status,
        minAmount: amountRange[0],
        maxAmount: amountRange[1],
        signingDateStart: newDateRange[0]?.format('YYYY-MM-DD'),
        signingDateEnd: newDateRange[1]?.format('YYYY-MM-DD')
      });
    }
  };

  return (
    <>
      <Col span={6}>
        <div className="ant-form-item">
          <div className="ant-form-item-label">
            <label>合同状态</label>
          </div>
          <div className="ant-form-item-control">
            <Select
              placeholder="请选择合同状态"
              allowClear
              value={status}
              onChange={handleStatusChange}
              style={{ width: '100%' }}
            >
              <Option value="draft">草稿</Option>
              <Option value="pending_approval">待审批</Option>
              <Option value="approved">已审批</Option>
              <Option value="signed">已签署</Option>
              <Option value="active">执行中</Option>
              <Option value="completed">已完成</Option>
              <Option value="terminated">已终止</Option>
            </Select>
          </div>
        </div>
      </Col>
      
      <Col span={6}>
        <div className="ant-form-item">
          <div className="ant-form-item-label">
            <label>金额范围</label>
          </div>
          <div className="ant-form-item-control">
            <Input.Group compact>
              <Input
                style={{ width: '40%', textAlign: 'center' }}
                placeholder="最小值"
                type="number"
                value={amountRange[0] ?? ''}
                onChange={(e) => handleAmountRangeChange([e.target.value ? Number(e.target.value) : null, amountRange[1]])}
              />
              <span style={{ width: '20%', textAlign: 'center', display: 'inline-block' }}>-</span>
              <Input
                style={{ width: '40%', textAlign: 'center' }}
                placeholder="最大值"
                type="number"
                value={amountRange[1] ?? ''}
                onChange={(e) => handleAmountRangeChange([amountRange[0], e.target.value ? Number(e.target.value) : null])}
              />
            </Input.Group>
          </div>
        </div>
      </Col>
      
      <Col span={6}>
        <div className="ant-form-item">
          <div className="ant-form-item-label">
            <label>签署日期</label>
          </div>
          <div className="ant-form-item-control">
            <RangePicker 
              style={{ width: '100%' }}
              value={dateRange}
              onChange={handleDateRangeChange}
              placeholder={['开始日期', '结束日期']}
            />
          </div>
        </div>
      </Col>
    </>
  );
};

export default ContractCustomSearch;
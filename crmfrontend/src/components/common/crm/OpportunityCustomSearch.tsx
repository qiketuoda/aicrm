import React, { useState } from 'react';
import { Select, Col, Input, DatePicker } from 'antd';
import dayjs from 'dayjs';

const { Option } = Select;
const { RangePicker } = DatePicker;

interface OpportunityCustomSearchProps {
  onParamsChange?: (params: any) => void;
}

const OpportunityCustomSearch: React.FC<OpportunityCustomSearchProps> = ({ onParamsChange }) => {
  const [stage, setStage] = useState<string>('');
  const [amountRange, setAmountRange] = useState<[number | null, number | null]>([null, null]);
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null]>([null, null]);

  const handleStageChange = (value: string) => {
    const newStage = value || '';
    setStage(newStage);
    
    if (onParamsChange) {
      onParamsChange({ 
        opportunityStage: newStage,
        minAmount: amountRange[0],
        maxAmount: amountRange[1],
        expectedCloseDateStart: dateRange[0]?.format('YYYY-MM-DD'),
        expectedCloseDateEnd: dateRange[1]?.format('YYYY-MM-DD')
      });
    }
  };

  const handleAmountRangeChange = (values: [number | null, number | null]) => {
    setAmountRange(values);
    
    if (onParamsChange) {
      onParamsChange({ 
        opportunityStage: stage,
        minAmount: values[0],
        maxAmount: values[1],
        expectedCloseDateStart: dateRange[0]?.format('YYYY-MM-DD'),
        expectedCloseDateEnd: dateRange[1]?.format('YYYY-MM-DD')
      });
    }
  };

  const handleDateRangeChange = (
    dates: [dayjs.Dayjs | null, dayjs.Dayjs | null] | null,
    _dateStrings: [string, string]
  ) => {
    const actualDates: [dayjs.Dayjs | null, dayjs.Dayjs | null] = dates || [null, null];
    setDateRange(actualDates);
    
    if (onParamsChange) {
      onParamsChange({ 
        opportunityStage: stage,
        minAmount: amountRange[0],
        maxAmount: amountRange[1],
        expectedCloseDateStart: actualDates[0]?.format('YYYY-MM-DD'),
        expectedCloseDateEnd: actualDates[1]?.format('YYYY-MM-DD')
      });
    }
  };

  return (
    <>
      <Col span={6}>
        <div className="ant-form-item">
          <div className="ant-form-item-label">
            <label>商机阶段</label>
          </div>
          <div className="ant-form-item-control">
            <Select
              placeholder="请选择商机阶段"
              allowClear
              value={stage}
              onChange={handleStageChange}
              style={{ width: '100%' }}
            >
              <Option value="初步接触">初步接触</Option>
              <Option value="需求确认">需求确认</Option>
              <Option value="方案报价">方案报价</Option>
              <Option value="谈判">谈判</Option>
              <Option value="成交">成交</Option>
              <Option value="失败">失败</Option>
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
            <label>预计成交日期</label>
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

export default OpportunityCustomSearch;
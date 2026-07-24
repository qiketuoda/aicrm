import React, { useState, forwardRef, useImperativeHandle } from 'react';
import { Input, DatePicker, Form, Row, Col } from 'antd';


const { RangePicker } = DatePicker;

interface GlobalSearchProps {
  onSearchParamsChange: (params: SearchParams) => void;
  showKeywordSearch?: boolean; // 是否显示关键词搜索
  showDateRangeSearch?: boolean; // 是否显示时间范围搜索
  keywordLabel?: string; // 关键词搜索标签
  dateRangeLabel?: string; // 时间范围搜索标签
}

export interface SearchParams {
  keyword?: string;
  startDate?: string;
  endDate?: string;
}

export interface GlobalSearchRef {
  reset: () => void;
}

const GlobalSearch = forwardRef<GlobalSearchRef, GlobalSearchProps>(({
  onSearchParamsChange,
  showKeywordSearch = true,
  showDateRangeSearch = true,
  keywordLabel = "关键词搜索",
  dateRangeLabel = "时间范围"
}, ref) => {
  const [form] = Form.useForm();
  const [keyword, setKeyword] = useState<string>('');

  const handleValuesChange = (_changedValues: any, allValues: any) => {
    const params: SearchParams = {};
    
    if (showKeywordSearch && allValues.keyword) {
      params.keyword = allValues.keyword;
    }
    
    if (showDateRangeSearch && allValues.dateRange && allValues.dateRange.length === 2) {
      params.startDate = allValues.dateRange[0].format('YYYY-MM-DD');
      params.endDate = allValues.dateRange[1].format('YYYY-MM-DD');
    }
    
    onSearchParamsChange(params);
  };

  const handleKeywordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setKeyword(e.target.value);
  };

  // 暴露给父组件的方法
  useImperativeHandle(ref, () => ({
    reset: () => {
      form.resetFields();
      setKeyword('');
    }
  }));

  return (
    <Form form={form} layout="vertical" onValuesChange={handleValuesChange}>
      <Row gutter={16}>
        {showKeywordSearch && (
          <Col span={12}>
            <Form.Item name="keyword" label={keywordLabel}>
              <Input
                placeholder={`请输入${keywordLabel}`}
                value={keyword}
                onChange={handleKeywordChange}
                allowClear
              />
            </Form.Item>
          </Col>
        )}
        {showDateRangeSearch && (
          <Col span={12}>
            <Form.Item name="dateRange" label={dateRangeLabel}>
              <RangePicker style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        )}
      </Row>
    </Form>
  );
});

export default GlobalSearch;
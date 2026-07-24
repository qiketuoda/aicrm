import React from 'react';
import { Table, Tag } from 'antd';

interface ResponsiveTableProps {
  dataSource: any[];
  columns: any[];
  loading?: boolean;
  pagination?: any;
  rowKey?: string;
  className?: string;
}

const ResponsiveTable: React.FC<ResponsiveTableProps> = ({ 
  dataSource, 
  columns, 
  loading = false, 
  pagination = { pageSize: 10 },
  rowKey = 'id',
  className
}) => {
  return (
    <Table 
      dataSource={dataSource} 
      columns={columns} 
      loading={loading}
      pagination={pagination}
      rowKey={rowKey}
      className={className}
    />
  );
};

export default ResponsiveTable;
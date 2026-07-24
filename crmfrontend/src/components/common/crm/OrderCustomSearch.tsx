import React, { useState } from 'react';
import { Select, Col, Input, DatePicker } from 'antd';
import dayjs from 'dayjs';

const { Option } = Select;
const { RangePicker } = DatePicker;

interface OrderCustomSearchProps {
  onParamsChange?: (params: any) => void;
}

const OrderCustomSearch: React.FC<OrderCustomSearchProps> = ({ onParamsChange }) => {
  const [status, setStatus] = useState<string>('');
  const [amountRange, setAmountRange] = useState<[number | null, number | null]>([null, null]);
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null]>([null, null]);

  const handleStatusChange = (value: string) => {
    const newStatus = value || '';
    setStatus(newStatus);
    
    if (onParamsChange) {
      onParamsChange({ 
        orderStatus: newStatus,
        minAmount: amountRange[0],
        maxAmount: amountRange[1],
        orderDateStart: dateRange[0]?.format('YYYY-MM-DD'),
        orderDateEnd: dateRange[1]?.format('YYYY-MM-DD')
      });
    }
  };

  const handleAmountRangeChange = (values: [number | null, number | null]) => {
    setAmountRange(values);
    
    if (onParamsChange) {
      onParamsChange({ 
        orderStatus: status,
        minAmount: values[0],
        maxAmount: values[1],
        orderDateStart: dateRange[0]?.format('YYYY-MM-DD'),
        orderDateEnd: dateRange[1]?.format('YYYY-MM-DD')
      });
    }
  };

  const handleDateRangeChange = (
    dates: [dayjs.Dayjs | null, dayjs.Dayjs | null] | null,
    _dateStrings: [string, string]
  ) => {
    const newDates: [dayjs.Dayjs | null, dayjs.Dayjs | null] = dates || [null, null];
    setDateRange(newDates);
    
    if (onParamsChange) {
      onParamsChange({ 
        orderStatus: status,
        minAmount: amountRange[0],
        maxAmount: amountRange[1],
        orderDateStart: newDates[0]?.format('YYYY-MM-DD'),
        orderDateEnd: newDates[1]?.format('YYYY-MM-DD')
      });
    }
  };

  return (
    <>
      <Col span={6}>
        <div className="ant-form-item">
          <div className="ant-form-item-label">
            <label>订单状态</label>
          </div>
          <div className="ant-form-item-control">
            <Select
              placeholder="请选择订单状态"
              allowClear
              value={status}
              onChange={handleStatusChange}
              style={{ width: '100%' }}
            >
              <Option value="pending">待处理</Option>
              <Option value="confirmed">已确认</Option>
              <Option value="processing">处理中</Option>
              <Option value="shipped">已发货</Option>
              <Option value="delivered">已交付</Option>
              <Option value="cancelled">已取消</Option>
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
            <label>下单日期</label>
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

export default OrderCustomSearch;















// import React, { useState } from 'react';
// import { Select, Col, Input } from 'antd';

// const { Option } = Select;

// interface OrderCustomSearchProps {
//   onParamsChange?: (params: any) => void;
// }

// const OrderCustomSearch: React.FC<OrderCustomSearchProps> = ({ onParamsChange }) => {
//   const [status, setStatus] = useState<string>('');
//   const [orderNumber, setOrderNumber] = useState<string>('');

//   const handleStatusChange = (value: string) => {
//     const newStatus = value || '';
//     setStatus(newStatus);
    
//     // 通知UnifiedSearch组件参数变化
//     if (onParamsChange) {
//       onParamsChange({ status: newStatus, orderNumber });
//     }
//   };

//   const handleOrderNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
//     const newOrderNumber = e.target.value;
//     setOrderNumber(newOrderNumber);
    
//     // 通知UnifiedSearch组件参数变化
//     if (onParamsChange) {
//       onParamsChange({ status, orderNumber: newOrderNumber });
//     }
//   };

//   return (
//     <>
//       <Col span={6}>
//         <div className="ant-form-item">
//           <div className="ant-form-item-label">
//             <label>订单状态</label>
//           </div>
//           <div className="ant-form-item-control">
//             <Select
//               placeholder="请选择订单状态"
//               allowClear
//               value={status}
//               onChange={handleStatusChange}
//               style={{ width: '100%' }}
//             >
//               <Option value="pending">待处理</Option>
//               <Option value="confirmed">已确认</Option>
//               <Option value="processing">处理中</Option>
//               <Option value="shipped">已发货</Option>
//               <Option value="delivered">已交付</Option>
//               <Option value="cancelled">已取消</Option>
//             </Select>
//           </div>
//         </div>
//       </Col>
      
//       <Col span={6}>
//         <div className="ant-form-item">
//           <div className="ant-form-item-label">
//             <label>订单编号</label>
//           </div>
//           <div className="ant-form-item-control">
//             <Input
//               placeholder="请输入订单编号"
//               value={orderNumber}
//               onChange={handleOrderNumberChange}
//             />
//           </div>
//         </div>
//       </Col>
//     </>
//   );
// };

// export default OrderCustomSearch;
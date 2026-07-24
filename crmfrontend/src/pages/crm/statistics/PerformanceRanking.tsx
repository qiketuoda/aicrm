import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Typography, Button, Modal, DatePicker, Select, Table, Spin, message } from 'antd';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { statisticsService } from '@/services'; // 使用聚合服务
import { PerformanceRankingData , TableDataItem} from '@/types';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;



const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82ca9d', '#ffc658', '#9966cc', '#ff9966', '#669900'];

const PerformanceRanking: React.FC = () => {
  const [modalVisible, setModalVisible] = useState(false);
  const [modalContent, setModalContent] = useState<React.ReactNode>(null);
  const [dateRange, setDateRange] = useState<any[]>([]);
  const [department, setDepartment] = useState<string>('all');
  const [rankRange, setRankRange] = useState<number>(10);
  const [loading, setLoading] = useState(false);
  
  // 数据状态
  const [performanceData, setPerformanceData] = useState<TableDataItem[]>([]);
  const [chartData, setChartData] = useState<{name: string, 业绩: number}[]>([]);

  // 表格列定义
  const columns = [
    {
      title: '排名',
      dataIndex: 'rank',
      key: 'rank',
      sorter: (a: TableDataItem, b: TableDataItem) => a.rank - b.rank,
      sortDirections: ['descend', 'ascend'] as ('descend' | 'ascend')[],
    },
    {
      title: '姓名',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '所属部门',
      dataIndex: 'department',
      key: 'department',
    },
    {
      title: '业绩金额(元)',
      dataIndex: 'performance',
      key: 'performance',
      sorter: (a: TableDataItem, b: TableDataItem) => a.performance - b.performance,
      sortDirections: ['descend', 'ascend'] as ('descend' | 'ascend')[],
      render: (performance: number) => `¥${performance.toLocaleString()}`
    },
    {
      title: '成交订单数',
      dataIndex: 'deals',
      key: 'deals',
      sorter: (a: TableDataItem, b: TableDataItem) => a.deals - b.deals,
      sortDirections: ['descend', 'ascend'] as ('descend' | 'ascend')[],
    },
    {
      title: '业绩目标(元)',
      dataIndex: 'target',
      key: 'target',
      render: (target: number) => `¥${target.toLocaleString()}`
    },
    {
      title: '目标完成率',
      dataIndex: 'completion',
      key: 'completion',
    },
  ];

  // 获取业绩排行数据
  const fetchPerformanceRankingData = async () => {
    setLoading(true);
    try {
      // 获取业绩排行榜数据
      const rankingData: PerformanceRankingData[] = await statisticsService.getPerformanceRankingData();
      
      // 处理图表数据
      const chartData = rankingData.map(item => ({
        name: item.name,
        业绩: item.业绩
      }));
      setChartData(chartData);
      
      // 处理表格数据
      const tableData = rankingData.map((item, index) => ({
        rank: index + 1,
        name: item.name,
        department: `销售${['一', '二', '三'][index % 3]}部`,
        performance: item.业绩,
        deals: Math.floor(item.业绩 / 10000),
        target: item.业绩 * 0.8, // 模拟目标值
        completion: `${Math.round(item.业绩 / (item.业绩 * 0.8) * 100)}%`
      }));
      setPerformanceData(tableData);
    } catch (error) {
      message.error('获取业绩排行数据失败: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPerformanceRankingData();
  }, []);

  const showRankingDetail = () => {
    setModalContent(
      <div>
        <Title level={4}>业绩排行榜详情</Title>
        <ResponsiveContainer width="100%" height={400}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip formatter={(value) => [`¥${Number(value).toLocaleString()}`, '业绩']} />
            <Bar dataKey="业绩" fill="#8884d8" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
    setModalVisible(true);
  };

  return (
    <Spin spinning={loading}>
      <div>
        <Title level={2}>数据统计与分析 - 业绩排行榜</Title>
        
        {/* 筛选条件 */}
        <Card style={{ marginBottom: 20 }}>
          <Row gutter={16}>
            <Col span={6}>
              <Text strong style={{ marginRight: 10 }}>日期范围:</Text>
              <RangePicker onChange={(dates) => setDateRange(dates || [])} />
            </Col>
            <Col span={6}>
              <Text strong style={{ marginRight: 10 }}>部门:</Text>
              <Select defaultValue="all" style={{ width: 120 }} onChange={(value) => setDepartment(value)}>
                <Option value="all">全部部门</Option>
                <Option value="sales1">销售一部</Option>
                <Option value="sales2">销售二部</Option>
                <Option value="sales3">销售三部</Option>
              </Select>
            </Col>
            <Col span={6}>
              <Text strong style={{ marginRight: 10 }}>排名范围:</Text>
              <Select defaultValue={10} style={{ width: 120 }} onChange={(value) => setRankRange(value)}>
                <Option value={10}>Top 10</Option>
                <Option value={20}>Top 20</Option>
                <Option value={50}>Top 50</Option>
              </Select>
            </Col>
            <Col span={6}>
              <Button type="primary" onClick={fetchPerformanceRankingData}>查询</Button>
            </Col>
          </Row>
        </Card>

        {/* 图表区域 */}
        <Card title="业绩排行榜图表" extra={<Button size="small" onClick={showRankingDetail}>查看详情</Button>} style={{ marginBottom: 20 }}>
          <ResponsiveContainer width="100%" height={400}>
            <BarChart data={chartData.slice(0, rankRange)}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip formatter={(value) => [`¥${Number(value).toLocaleString()}`, '业绩']} />
              <Bar dataKey="业绩" fill="#8884d8" />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* 表格区域 */}
        <Card title="业绩排行榜详情">
          <Table 
            dataSource={performanceData.slice(0, rankRange)} 
            columns={columns} 
            pagination={false}
            scroll={{ y: 400 }}
          />
        </Card>

        {/* 弹窗模态框 */}
        <Modal
          title="业绩排行榜详情"
          open={modalVisible}
          onCancel={() => setModalVisible(false)}
          footer={null}
          width={800}
        >
          {modalContent}
        </Modal>
      </div>
    </Spin>
  );
};

export default PerformanceRanking;

















// import React, { useState } from 'react';
// import { Card, Row, Col, Typography, Button, Modal, DatePicker, Select, Table, Radio } from 'antd';
// import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

// const { Title, Text } = Typography;
// const { RangePicker } = DatePicker;
// const { Option } = Select;

// // 模拟业绩排行数据
// const performanceData = [
//   { rank: 1, name: '张三', department: '销售一部', performance: 120000, deals: 15, target: 100000, completion: '120%' },
//   { rank: 2, name: '李四', department: '销售二部', performance: 98000, deals: 12, target: 80000, completion: '122.5%' },
//   { rank: 3, name: '王五', department: '销售一部', performance: 87000, deals: 10, target: 90000, completion: '96.7%' },
//   { rank: 4, name: '赵六', department: '销售三部', performance: 76000, deals: 8, target: 70000, completion: '108.6%' },
//   { rank: 5, name: '钱七', department: '销售二部', performance: 65000, deals: 7, target: 60000, completion: '108.3%' },
//   { rank: 6, name: '孙八', department: '销售一部', performance: 58000, deals: 6, target: 55000, completion: '105.5%' },
//   { rank: 7, name: '周九', department: '销售三部', performance: 52000, deals: 5, target: 50000, completion: '104%' },
//   { rank: 8, name: '吴十', department: '销售二部', performance: 48000, deals: 4, target: 45000, completion: '106.7%' },
//   { rank: 9, name: '郑一', department: '销售三部', performance: 42000, deals: 4, target: 40000, completion: '105%' },
//   { rank: 10, name: '王二', department: '销售一部', performance: 38000, deals: 3, target: 35000, completion: '108.6%' },
// ];

// // 图表数据
// const chartData = performanceData.slice(0, 10).map(item => ({
//   name: item.name,
//   业绩: item.performance
// }));

// const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82ca9d', '#ffc658', '#9966cc', '#ff9966', '#669900'];

// const PerformanceRanking: React.FC = () => {
//   const [modalVisible, setModalVisible] = useState(false);
//   const [modalContent, setModalContent] = useState<React.ReactNode>(null);
//   const [dateRange, setDateRange] = useState<any[]>([]);
//   const [department, setDepartment] = useState<string>('all');
//   const [rankRange, setRankRange] = useState<number>(10);

//   // 过滤数据
//   const filteredData = performanceData
//     .filter(item => department === 'all' || item.department.includes(department))
//     .slice(0, rankRange);

//   // 表格列定义
//   const columns = [
//     {
//       title: '排名',
//       dataIndex: 'rank',
//       key: 'rank',
//       sorter: (a: any, b: any) => a.rank - b.rank,
//       sortDirections: ['descend', 'ascend'] as ('descend' | 'ascend')[],
//     },
//     {
//       title: '姓名',
//       dataIndex: 'name',
//       key: 'name',
//     },
//     {
//       title: '所属部门',
//       dataIndex: 'department',
//       key: 'department',
//     },
//     {
//       title: '业绩金额(元)',
//       dataIndex: 'performance',
//       key: 'performance',
//       sorter: (a: any, b: any) => a.performance - b.performance,
//       sortDirections: ['descend', 'ascend'] as ('descend' | 'ascend')[],
//       render: (performance: number) => `¥${performance.toLocaleString()}`
//     },
//     {
//       title: '成交订单数',
//       dataIndex: 'deals',
//       key: 'deals',
//       sorter: (a: any, b: any) => a.deals - b.deals,
//       sortDirections: ['descend', 'ascend'] as ('descend' | 'ascend')[],
//     },
//     {
//       title: '业绩目标(元)',
//       dataIndex: 'target',
//       key: 'target',
//       render: (target: number) => `¥${target.toLocaleString()}`
//     },
//     {
//       title: '目标完成率',
//       dataIndex: 'completion',
//       key: 'completion',
//     },
//   ];

//   const showRankingDetail = () => {
//     setModalContent(
//       <div>
//         <Title level={4}>业绩排行榜详情</Title>
//         <ResponsiveContainer width="100%" height={400}>
//           <BarChart data={chartData}>
//             <CartesianGrid strokeDasharray="3 3" />
//             <XAxis dataKey="name" />
//             <YAxis />
//             <Tooltip formatter={(value) => [`¥${value.toLocaleString()}`, '业绩']} />
//             <Bar dataKey="业绩" fill="#8884d8" />
//           </BarChart>
//         </ResponsiveContainer>
//         <Text>这是业绩排行榜的详细图表展示</Text>
//       </div>
//     );
//     setModalVisible(true);
//   };

//   const showDepartmentDistribution = () => {
//     // 按部门统计业绩
//     const departmentData: any = {};
//     filteredData.forEach(item => {
//       if (!departmentData[item.department]) {
//         departmentData[item.department] = 0;
//       }
//       departmentData[item.department] += item.performance;
//     });

//     const pieData = Object.keys(departmentData).map(dept => ({
//       name: dept,
//       value: departmentData[dept]
//     }));

//     setModalContent(
//       <div>
//         <Title level={4}>各部门业绩分布</Title>
//         <ResponsiveContainer width="100%" height={400}>
//           <PieChart>
//             <Pie
//               data={pieData}
//               cx="50%"
//               cy="50%"
//               labelLine={true}
//               outerRadius={100}
//               fill="#8884d8"
//               dataKey="value"
//               label={({ name, percent }) => `${name}: ${percent ? (percent * 100).toFixed(0) : 0}%`}
//             >
//               {pieData.map((entry, index) => (
//                 <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
//               ))}
//             </Pie>
//             <Tooltip formatter={(value) => [`¥${Number(value).toLocaleString()}`, '业绩']} />
//           </PieChart>
//         </ResponsiveContainer>
//         <Text>这是各部门业绩分布的饼图展示</Text>
//       </div>
//     );
//     setModalVisible(true);
//   };

//   return (
//     <div>
//       <Title level={2}>数据统计与分析 - 业绩排行</Title>
      
//       {/* 筛选条件 */}
//       <Card style={{ marginBottom: 20 }}>
//         <Row gutter={16} align="middle">
//           <Col span={8}>
//             <Text strong style={{ marginRight: 10 }}>日期范围:</Text>
//             <RangePicker onChange={(dates) => setDateRange(dates || [])} />
//           </Col>
//           <Col span={8}>
//             <Text strong style={{ marginRight: 10 }}>部门:</Text>
//             <Select defaultValue="all" style={{ width: 200 }} onChange={(value) => setDepartment(value)}>
//               <Option value="all">全部部门</Option>
//               <Option value="销售一部">销售一部</Option>
//               <Option value="销售二部">销售二部</Option>
//               <Option value="销售三部">销售三部</Option>
//             </Select>
//           </Col>
//           <Col span={8}>
//             <Text strong style={{ marginRight: 10 }}>显示排名:</Text>
//             <Radio.Group 
//               value={rankRange} 
//               onChange={(e) => setRankRange(e.target.value)}
//               optionType="button" 
//               buttonStyle="solid"
//             >
//               <Radio.Button value={10}>前10名</Radio.Button>
//               <Radio.Button value={20}>前20名</Radio.Button>
//             </Radio.Group>
//           </Col>
//         </Row>
//         <Row style={{ marginTop: 16 }}>
//           <Col span={24} style={{ textAlign: 'right' }}>
//             <Button type="primary" style={{ marginRight: 8 }}>查询</Button>
//             <Button onClick={() => {
//               setDateRange([]);
//               setDepartment('all');
//               setRankRange(10);
//             }}>重置</Button>
//           </Col>
//         </Row>
//       </Card>

//       {/* 业绩排行榜表格 */}
//       <Card 
//         title="业绩排行榜" 
//         extra={
//           <div>
//             <Button size="small" onClick={showRankingDetail} style={{ marginRight: 8 }}>
//               排行图表
//             </Button>
//             <Button size="small" onClick={showDepartmentDistribution}>
//               部门分布
//             </Button>
//           </div>
//         }
//       >
//         <Table 
//           dataSource={filteredData} 
//           columns={columns} 
//           pagination={false}
//           rowKey="rank"
//         />
//       </Card>

//       {/* 图表展示区域 */}
//       <Row gutter={16} style={{ marginTop: 20 }}>
//         <Col span={16}>
//           <Card title="业绩排行图表">
//             <ResponsiveContainer width="100%" height={400}>
//               <BarChart data={chartData}>
//                 <CartesianGrid strokeDasharray="3 3" />
//                 <XAxis dataKey="name" />
//                 <YAxis />
//                 <Tooltip formatter={(value) => [`¥${Number(value).toLocaleString()}`, '业绩']} />
//                 <Bar dataKey="业绩" fill="#8884d8" />
//               </BarChart>
//             </ResponsiveContainer>
//           </Card>
//         </Col>
//         <Col span={8}>
//           <Card title="Top 5 员工">
//             <div style={{ height: 400 }}>
//               {filteredData.slice(0, 5).map((person, index) => (
//                 <div key={person.rank} style={{ marginBottom: 20 }}>
//                   <div style={{ display: 'flex', justifyContent: 'space-between' }}>
//                     <Text strong>
//                       {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `第${person.rank}名`} {person.name}
//                     </Text>
//                     <Text>¥{person.performance.toLocaleString()}</Text>
//                   </div>
//                   <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#666' }}>
//                     <Text>{person.department}</Text>
//                     <Text>完成率: {person.completion}</Text>
//                   </div>
//                 </div>
//               ))}
//             </div>
//           </Card>
//         </Col>
//       </Row>

//       {/* 弹窗模态框 */}
//       <Modal
//         title="详细数据"
//         open={modalVisible}
//         onCancel={() => setModalVisible(false)}
//         footer={null}
//         width={800}
//       >
//         {modalContent}
//       </Modal>
//     </div>
//   );
// };

// export default PerformanceRanking;
import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Typography, Button, Modal, Statistic, DatePicker, Select, Spin, message } from 'antd';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { statisticsService } from '@/services'; // 使用聚合服务
import { CustomerTrendData, OpportunityFunnelData, PerformanceRankingData } from '@/types';
import { useNavigate } from 'react-router-dom';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

const StatisticsDashboard: React.FC = () => {
  const [modalVisible, setModalVisible] = useState(false);
  const [modalContent, setModalContent] = useState<React.ReactNode>(null);
  const [dateRange, setDateRange] = useState<any[]>([]);
  const [department, setDepartment] = useState<string>('all');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();  // 添加导航钩子


  // 数据状态
  const [customerData, setCustomerData] = useState<CustomerTrendData[]>([]);
  const [opportunityData, setOpportunityData] = useState<{name: string, value: number}[]>([]);
  const [performanceData, setPerformanceData] = useState<PerformanceRankingData[]>([]);
  
  // 统计数据
  const [totalCustomers, setTotalCustomers] = useState(0);
  const [newCustomers, setNewCustomers] = useState(0);
  const [totalOpportunities, setTotalOpportunities] = useState(0);
  const [totalPerformance, setTotalPerformance] = useState(0);

  // 获取统计数据
  const fetchStatisticsData = async () => {
    setLoading(true);
    try {
      // 获取客户增长趋势数据
      const customerTrendData = await statisticsService.getCustomerTrendData();
      setCustomerData(customerTrendData);
      
      // 计算客户统计数据
      const totalCustomersCount = customerTrendData.reduce((sum, item) => sum + item.新增客户 + item.成交客户, 0);
      const newCustomersCount = customerTrendData.reduce((sum, item) => sum + item.新增客户, 0);
      setTotalCustomers(totalCustomersCount);
      setNewCustomers(newCustomersCount);
      
      // 获取商机漏斗数据
      const opportunityFunnelData: OpportunityFunnelData[] = await statisticsService.getOpportunityFunnelData();
      
      // 转换漏斗数据格式以适配Recharts
      const formattedFunnelData = opportunityFunnelData.map(item => ({
        name: item.name,
        value: item.value
      }));
      setOpportunityData(formattedFunnelData);
      
      // 计算商机统计数据
      const totalOpportunitiesCount = opportunityFunnelData.reduce((sum, item) => sum + item.value, 0);
      setTotalOpportunities(totalOpportunitiesCount);
      
      // 获取业绩排行榜数据
      const performanceRankingData = await statisticsService.getPerformanceRankingData();
      setPerformanceData(performanceRankingData);
      
      // 计算业绩统计数据
      const totalPerformanceAmount = performanceRankingData.reduce((sum, item) => sum + item.业绩, 0);
      setTotalPerformance(totalPerformanceAmount);
    } catch (error) {
      message.error('获取统计数据失败: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  // 添加跳转到当月Top10商机项目的函数
  const goToTop10OpportunitiesThisMonth = async () => {
    try {
      // 获取当前用户信息
      const response = await fetch('/api/v1/crm/users/me', {
        method: 'GET',
        credentials: 'include' // 确保发送HttpOnly cookie
      });
      
      if (!response.ok) {
        throw new Error('获取用户信息失败');
      }
      
      const userData = await response.json();
      const userId = userData.id; // 假设用户数据中包含id字段
      
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0'); // 月份从0开始，需要+1
      
      // 计算当月第一天和最后一天
      const startDate = `${year}-${month}-01`;
      const endDate = `${year}-${month}-${new Date(year, now.getMonth() + 1, 0).getDate()}`;
      
      // 跳转到商机列表页并传递参数
      navigate(`/crm/opportunities?assignedTo=${userId}&startDate=${startDate}&endDate=${endDate}&limit=10`);
    } catch (error) {
      console.error('获取用户信息失败:', error);
      message.error('获取用户信息失败，无法跳转到当月top10商机项目');
    }
  };

  useEffect(() => {
    fetchStatisticsData();
  }, []);

  const showCustomerDetail = () => {
    setModalContent(
      <div>
        <Title level={4}>客户详细数据</Title>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={customerData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Bar dataKey="新增客户" fill="#8884d8" />
            <Bar dataKey="成交客户" fill="#82ca9d" />
          </BarChart>
        </ResponsiveContainer>
        <Text>这里是客户数据的详细信息和分析</Text>
      </div>
    );
    setModalVisible(true);
  };

  const showOpportunityDetail = () => {
    setModalContent(
      <div>
        <Title level={4}>商机漏斗分析</Title>
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie
              data={opportunityData}
              cx="50%"
              cy="50%"
              labelLine={true}
              outerRadius={80}
              fill="#8884d8"
              dataKey="value"
              label={({ name, percent }: { name?: string; percent?: number }) => `${name ? name : '未知'}: ${percent ? (percent * 100).toFixed(0) : '0'}%`}
            >
              {opportunityData.map((_entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
        <Text>这里是商机转化漏斗的详细分析</Text>
      </div>
    );
    setModalVisible(true);
  };

  const showPerformanceDetail = () => {
    setModalContent(
      <div>
        <Title level={4}>业绩排行榜</Title>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={performanceData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip formatter={(value) => [`¥${Number(value).toLocaleString()}`, '业绩']} />
            <Bar dataKey="业绩" fill="#ffc658" />
          </BarChart>
        </ResponsiveContainer>
        <Text>这里是销售业绩排行榜的详细信息</Text>
      </div>
    );
    setModalVisible(true);
  };

  return (
    <Spin spinning={loading}>
      <div>
        <Title level={2}>数据统计与分析 - 综合看板</Title>
        
        {/* 筛选条件 */}
        <Card style={{ marginBottom: 20 }}>
          <Row gutter={16}>
            <Col span={8}>
              <Text strong style={{ marginRight: 10 }}>日期范围:</Text>
              <RangePicker onChange={(dates) => setDateRange(dates || [])} />
            </Col>
            <Col span={8}>
              <Text strong style={{ marginRight: 10 }}>部门:</Text>
              <Select defaultValue="all" style={{ width: 200 }} onChange={(value) => setDepartment(value)}>
                <Option value="all">全部部门</Option>
                <Option value="sales">销售部</Option>
                <Option value="marketing">市场部</Option>
                <Option value="support">客服部</Option>
              </Select>
            </Col>
            <Col span={8}>
              <Button type="primary" onClick={fetchStatisticsData}>查询</Button>
            </Col>
          </Row>
        </Card>

        {/* 核心指标卡片 */}
        <Row gutter={16} style={{ marginBottom: 20 }}>
          <Col span={6}>
            <Card onClick={showCustomerDetail} hoverable>
              <Statistic title="客户总数" value={totalCustomers} prefix="👥" />
              <Text type="secondary">较上月增长 12%</Text>
            </Card>
          </Col>
          <Col span={6}>
            <Card onClick={showCustomerDetail} hoverable>
              <Statistic title="新增客户" value={newCustomers} prefix="👤" />
              <Text type="secondary">本周新增</Text>
            </Card>
          </Col>
          <Col span={6}>
            <Card onClick={showOpportunityDetail} hoverable>
              <Statistic title="商机总数" value={totalOpportunities} prefix="💼" />
              <Text type="secondary">转化率 25%</Text>
            </Card>
          </Col>
          <Col span={6}>
            <Card onClick={showPerformanceDetail} hoverable>
              <Statistic title="总业绩" value={totalPerformance} prefix="¥" precision={0} formatter={(value) => Number(value).toLocaleString()} />
              <Text type="secondary">目标完成率 78%</Text>
            </Card>
          </Col>
        </Row>

        {/* 图表区域 */}
        <Row gutter={16}>
          <Col span={12}>
            <Card title="客户增长趋势" extra={<Button size="small" onClick={showCustomerDetail}>查看详情</Button>}>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={customerData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="新增客户" fill="#8884d8" />
                  <Bar dataKey="成交客户" fill="#82ca9d" />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </Col>
          <Col span={12}>
            <Card title="商机转化漏斗" extra={
                <div>
                  <Button size="small" onClick={goToTop10OpportunitiesThisMonth} style={{ marginRight: 8 }}>
                    查看当月top10商机项目
                  </Button>
                  <Button size="small" onClick={showOpportunityDetail}>查看详情</Button>
                </div>
              }
              >
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={opportunityData}
                    cx="50%"
                    cy="50%"
                    labelLine={true}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                    label={({ name, percent }: { name?: string; percent?: number }) => `${name ? name : '未知'}: ${percent ? (percent * 100).toFixed(0) : '0'}%`}
                  >
                    {opportunityData.map((_entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </Card>
          </Col>
        </Row>

        <Row gutter={16} style={{ marginTop: 20 }}>
          <Col span={24}>
            <Card title="业绩排行榜" extra={<Button size="small" onClick={showPerformanceDetail}>查看详情</Button>}>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={performanceData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip formatter={(value) => [`¥${Number(value).toLocaleString()}`, '业绩']} />
                  <Bar dataKey="业绩" fill="#ffc658" />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </Col>
        </Row>

        {/* 弹窗模态框 */}
        <Modal
          title="详细数据"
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

export default StatisticsDashboard;















// import React, { useState } from 'react';
// import { Card, Row, Col, Typography, Button, Modal, Statistic, DatePicker, Select } from 'antd';
// import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

// const { Title, Text } = Typography;
// const { RangePicker } = DatePicker;
// const { Option } = Select;

// // 模拟数据
// const customerData = [
//   { name: '周一', 新增客户: 12, 成交客户: 5 },
//   { name: '周二', 新增客户: 15, 成交客户: 8 },
//   { name: '周三', 新增客户: 8, 成交客户: 3 },
//   { name: '周四', 新增客户: 18, 成交客户: 12 },
//   { name: '周五', 新增客户: 10, 成交客户: 7 },
//   { name: '周六', 新增客户: 5, 成交客户: 2 },
//   { name: '周日', 新增客户: 3, 成交客户: 1 },
// ];

// const opportunityData = [
//   { name: '初步接洽', value: 45 },
//   { name: '需求确认', value: 32 },
//   { name: '方案报价', value: 28 },
//   { name: '谈判阶段', value: 15 },
//   { name: '成交', value: 8 },
// ];

// const performanceData = [
//   { name: '张三', 业绩: 120000 },
//   { name: '李四', 业绩: 98000 },
//   { name: '王五', 业绩: 87000 },
//   { name: '赵六', 业绩: 76000 },
//   { name: '钱七', 业绩: 65000 },
// ];

// const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

// const StatisticsDashboard: React.FC = () => {
//   const [modalVisible, setModalVisible] = useState(false);
//   const [modalContent, setModalContent] = useState<React.ReactNode>(null);
//   const [dateRange, setDateRange] = useState<any[]>([]);
//   const [department, setDepartment] = useState<string>('all');

//   const showCustomerDetail = () => {
//     setModalContent(
//       <div>
//         <Title level={4}>客户详细数据</Title>
//         <ResponsiveContainer width="100%" height={300}>
//           <BarChart data={customerData}>
//             <CartesianGrid strokeDasharray="3 3" />
//             <XAxis dataKey="name" />
//             <YAxis />
//             <Tooltip />
//             <Legend />
//             <Bar dataKey="新增客户" fill="#8884d8" />
//             <Bar dataKey="成交客户" fill="#82ca9d" />
//           </BarChart>
//         </ResponsiveContainer>
//         <Text>这里是客户数据的详细信息和分析</Text>
//       </div>
//     );
//     setModalVisible(true);
//   };

//   const showOpportunityDetail = () => {
//     setModalContent(
//       <div>
//         <Title level={4}>商机漏斗分析</Title>
//         <ResponsiveContainer width="100%" height={300}>
//           <PieChart>
//             <Pie
//               data={opportunityData}
//               cx="50%"
//               cy="50%"
//               labelLine={true}
//               outerRadius={80}
//               fill="#8884d8"
//               dataKey="value"
//               label={({ name, percent }: { name?: string; percent?: number }) => `${name ? name : '未知'}: ${percent ? (percent * 100).toFixed(0) : '0'}%`}
//             >
//               {opportunityData.map((entry, index) => (
//                 <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
//               ))}
//             </Pie>
//             <Tooltip />
//           </PieChart>
//         </ResponsiveContainer>
//         <Text>这里是商机转化漏斗的详细分析</Text>
//       </div>
//     );
//     setModalVisible(true);
//   };

//   const showPerformanceDetail = () => {
//     setModalContent(
//       <div>
//         <Title level={4}>业绩排行榜</Title>
//         <ResponsiveContainer width="100%" height={300}>
//           <BarChart data={performanceData}>
//             <CartesianGrid strokeDasharray="3 3" />
//             <XAxis dataKey="name" />
//             <YAxis />
//             <Tooltip />
//             <Bar dataKey="业绩" fill="#ffc658" />
//           </BarChart>
//         </ResponsiveContainer>
//         <Text>这里是销售业绩排行榜的详细信息</Text>
//       </div>
//     );
//     setModalVisible(true);
//   };

//   return (
//     <div>
//       <Title level={2}>数据统计与分析 - 综合看板</Title>
      
//       {/* 筛选条件 */}
//       <Card style={{ marginBottom: 20 }}>
//         <Row gutter={16}>
//           <Col span={8}>
//             <Text strong style={{ marginRight: 10 }}>日期范围:</Text>
//             <RangePicker onChange={(dates) => setDateRange(dates || [])} />
//           </Col>
//           <Col span={8}>
//             <Text strong style={{ marginRight: 10 }}>部门:</Text>
//             <Select defaultValue="all" style={{ width: 200 }} onChange={(value) => setDepartment(value)}>
//               <Option value="all">全部部门</Option>
//               <Option value="sales">销售部</Option>
//               <Option value="marketing">市场部</Option>
//               <Option value="support">客服部</Option>
//             </Select>
//           </Col>
//           <Col span={8}>
//             <Button type="primary">查询</Button>
//           </Col>
//         </Row>
//       </Card>

//       {/* 核心指标卡片 */}
//       <Row gutter={16} style={{ marginBottom: 20 }}>
//         <Col span={6}>
//           <Card onClick={showCustomerDetail} hoverable>
//             <Statistic title="客户总数" value={1234} prefix="👥" />
//             <Text type="secondary">较上月增长 12%</Text>
//           </Card>
//         </Col>
//         <Col span={6}>
//           <Card onClick={showCustomerDetail} hoverable>
//             <Statistic title="新增客户" value={45} prefix="👤" />
//             <Text type="secondary">本周新增</Text>
//           </Card>
//         </Col>
//         <Col span={6}>
//           <Card onClick={showOpportunityDetail} hoverable>
//             <Statistic title="商机总数" value={89} prefix="💼" />
//             <Text type="secondary">转化率 25%</Text>
//           </Card>
//         </Col>
//         <Col span={6}>
//           <Card onClick={showPerformanceDetail} hoverable>
//             <Statistic title="总业绩" value={1234567} prefix="¥" precision={2} />
//             <Text type="secondary">目标完成率 78%</Text>
//           </Card>
//         </Col>
//       </Row>

//       {/* 图表区域 */}
//       <Row gutter={16}>
//         <Col span={12}>
//           <Card title="客户增长趋势" extra={<Button size="small" onClick={showCustomerDetail}>查看详情</Button>}>
//             <ResponsiveContainer width="100%" height={300}>
//               <BarChart data={customerData}>
//                 <CartesianGrid strokeDasharray="3 3" />
//                 <XAxis dataKey="name" />
//                 <YAxis />
//                 <Tooltip />
//                 <Legend />
//                 <Bar dataKey="新增客户" fill="#8884d8" />
//                 <Bar dataKey="成交客户" fill="#82ca9d" />
//               </BarChart>
//             </ResponsiveContainer>
//           </Card>
//         </Col>
//         <Col span={12}>
//           <Card title="商机转化漏斗" extra={<Button size="small" onClick={showOpportunityDetail}>查看详情</Button>}>
//             <ResponsiveContainer width="100%" height={300}>
//               <PieChart>
//                 <Pie
//                   data={opportunityData}
//                   cx="50%"
//                   cy="50%"
//                   labelLine={true}
//                   outerRadius={80}
//                   fill="#8884d8"
//                   dataKey="value"
//                   label={({ name, percent }: { name?: string; percent?: number }) => `${name ? name : '未知'}: ${percent ? (percent * 100).toFixed(0) : '0'}%`}
//                 >
//                   {opportunityData.map((entry, index) => (
//                     <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
//                   ))}
//                 </Pie>
//                 <Tooltip />
//               </PieChart>
//             </ResponsiveContainer>
//           </Card>
//         </Col>
//       </Row>

//       <Row gutter={16} style={{ marginTop: 20 }}>
//         <Col span={24}>
//           <Card title="业绩排行榜" extra={<Button size="small" onClick={showPerformanceDetail}>查看详情</Button>}>
//             <ResponsiveContainer width="100%" height={300}>
//               <BarChart data={performanceData}>
//                 <CartesianGrid strokeDasharray="3 3" />
//                 <XAxis dataKey="name" />
//                 <YAxis />
//                 <Tooltip />
//                 <Bar dataKey="业绩" fill="#ffc658" />
//               </BarChart>
//             </ResponsiveContainer>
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

// export default StatisticsDashboard;
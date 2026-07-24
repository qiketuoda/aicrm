import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Typography, Button, Modal, Statistic, DatePicker, Select, Spin, message } from 'antd';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts';
import { statisticsService } from '@/services'; // 使用聚合服务
import { OpportunityFunnelData } from '@/types';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

const OpportunityAnalysis: React.FC = () => {
  const [modalVisible, setModalVisible] = useState(false);
  const [modalContent, setModalContent] = useState<React.ReactNode>(null);
  const [dateRange, setDateRange] = useState<any[]>([]);
  const [department, setDepartment] = useState<string>('all');
  const [loading, setLoading] = useState(false);
  
  // 数据状态
  const [opportunityStageData, setOpportunityStageData] = useState<{name: string, value: number}[]>([]);
  const [opportunityTrendData, setOpportunityTrendData] = useState<{name: string, 商机数量: number, 成交数量: number}[]>([]);
  const [opportunityValueData, setOpportunityValueData] = useState<{name: string, 商机数: number}[]>([]);
  const [salesPerformanceData, setSalesPerformanceData] = useState<{name: string, 商机数: number, 成交数: number}[]>([]);
  
  // 统计数据
  const [totalOpportunities, setTotalOpportunities] = useState(0);
  const [conversionRate, setConversionRate] = useState(0);
  const [avgDealSize, setAvgDealSize] = useState(0);
  const [winRate, setWinRate] = useState(0);

  // 获取商机分析数据
  const fetchOpportunityAnalysisData = async () => {
    setLoading(true);
    try {
      // 获取销售漏斗数据
      const funnelData: OpportunityFunnelData[] = await statisticsService.getOpportunityFunnelData();
      // 确保 funnelData 是一个数组，即使它是 undefined 或 null
      const safeFunnelData = Array.isArray(funnelData) ? funnelData : [];
      // 转换漏斗数据格式以适配Recharts
      const formattedFunnelData = safeFunnelData.map(item => ({
        name: item.name,
        value: item.value
      }));
      setOpportunityStageData(formattedFunnelData);
      
      // 获取销售业绩统计数据（用于模拟商机趋势数据）
      const performanceDataResponse = await statisticsService.getSalesPerformanceStats(30);
      // 确保 performanceData 是有效对象
      const performanceData = performanceDataResponse || {};
      
      // 确保 performanceData 及其属性是有效数组
      const safePeriods = Array.isArray(performanceData.periods) ? performanceData.periods : [];
      const safeActualSales = Array.isArray(performanceData.actualSales) ? performanceData.actualSales : [];
      const safeCompletionRates = Array.isArray(performanceData.completionRates) ? performanceData.completionRates : [];
      
      // 处理商机趋势数据
      const trendData = safePeriods.map((period, index) => ({
        name: period,
        商机数量: safeActualSales[index] || 0,
        成交数量: Math.round((safeActualSales[index] || 0) * (safeCompletionRates[index] || 0) / 100)
      }));
      setOpportunityTrendData(trendData);
      
      // 设置统计数据
      const totalOpps = safeFunnelData.reduce((sum, stage) => sum + stage.value, 0);
      // 修复潜在的访问 undefined 数组元素的问题
      const lastStageValue = safeFunnelData.length > 0 ? safeFunnelData[safeFunnelData.length - 1].value : 0;
      setTotalOpportunities(totalOpps);
      setConversionRate(totalOpps > 0 ? Math.round((lastStageValue || 0) / totalOpps * 100) : 0);
      setAvgDealSize(150000); // 模拟数据
      setWinRate(conversionRate);
      
      // 获取商机价值分布数据
      const valueDistributionData = await statisticsService.getOpportunityValueDistribution();
      setOpportunityValueData(valueDistributionData);
      
      // 获取销售业绩对比数据
      const salesPerformanceData = await statisticsService.getSalesPerformanceComparison();
      setSalesPerformanceData(salesPerformanceData);
    } catch (error) {
      console.error('获取商机分析数据失败:', error); // 添加更详细的错误日志
      message.error('获取商机分析数据失败: ' + (error instanceof Error ? error.message : '未知错误'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOpportunityAnalysisData();
  }, []);

  const showStageDetail = () => {
    setModalContent(
      <div>
        <Title level={4}>商机阶段分布详情</Title>
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie
              data={opportunityStageData}
              cx="50%"
              cy="50%"
              labelLine={true}
              outerRadius={80}
              fill="#8884d8"
              dataKey="value"
              label={({ name, percent }: { name?: string; percent?: number }) => `${name ? name : '未知'}: ${(percent ? percent * 100 : 0).toFixed(0)}%`}
            >
              {opportunityStageData.map((_entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
        <Text>这是各阶段商机数量的详细分布情况</Text>
      </div>
    );
    setModalVisible(true);
  };

  const showTrendDetail = () => {
    setModalContent(
      <div>
        <Title level={4}>商机趋势分析</Title>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={opportunityTrendData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="商机数量" stroke="#8884d8" activeDot={{ r: 8 }} />
            <Line type="monotone" dataKey="成交数量" stroke="#82ca9d" />
          </LineChart>
        </ResponsiveContainer>
        <Text>这是商机数量随时间变化的趋势图</Text>
      </div>
    );
    setModalVisible(true);
  };

  const showValueDetail = () => {
    setModalContent(
      <div>
        <Title level={4}>商机价值分析</Title>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={opportunityValueData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Bar dataKey="商机数" fill="#8884d8" />
          </BarChart>
        </ResponsiveContainer>
        <Text>这是不同价值区间商机数量的分布情况</Text>
      </div>
    );
    setModalVisible(true);
  };

  const showPerformanceDetail = () => {
    setModalContent(
      <div>
        <Title level={4}>销售业绩对比</Title>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={salesPerformanceData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Bar dataKey="商机数" fill="#8884d8" />
            <Bar dataKey="成交数" fill="#82ca9d" />
          </BarChart>
        </ResponsiveContainer>
        <Text>这是销售人员商机转化情况对比</Text>
      </div>
    );
    setModalVisible(true);
  };

  return (
    <Spin spinning={loading}>
      <div>
        <Title level={2}>数据统计与分析 - 商机数据分析</Title>
        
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
              <Button type="primary" onClick={fetchOpportunityAnalysisData}>查询</Button>
            </Col>
          </Row>
        </Card>

        {/* 核心指标卡片 */}
        <Row gutter={16} style={{ marginBottom: 20 }}>
          <Col span={6}>
            <Card onClick={showStageDetail} hoverable>
              <Statistic title="商机总数" value={totalOpportunities} prefix="💼" />
              <Text type="secondary">当前所有商机</Text>
            </Card>
          </Col>
          <Col span={6}>
            <Card onClick={showTrendDetail} hoverable>
              <Statistic title="转化率" value={conversionRate} prefix="" suffix="%" />
              <Text type="secondary">成交商机占比</Text>
            </Card>
          </Col>
          <Col span={6}>
            <Card onClick={showValueDetail} hoverable>
              <Statistic title="平均客单价" value={avgDealSize} prefix="¥" suffix="" />
              <Text type="secondary">平均每单价值</Text>
            </Card>
          </Col>
          <Col span={6}>
            <Card onClick={showPerformanceDetail} hoverable>
              <Statistic title="赢单率" value={winRate} prefix="" suffix="%" />
              <Text type="secondary">成功赢单比例</Text>
            </Card>
          </Col>
        </Row>

        {/* 图表区域 */}
        <Row gutter={16}>
          <Col span={12}>
            <Card title="商机阶段分布" extra={<Button size="small" onClick={showStageDetail}>查看详情</Button>}>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={opportunityStageData}
                    cx="50%"
                    cy="50%"
                    labelLine={true}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                    label={({ name, percent }: { name?: string; percent?: number }) => `${name ? name : '未知'}: ${(percent ? percent * 100 : 0).toFixed(0)}%`}
                  >
                    {opportunityStageData.map((_entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </Card>
          </Col>
          <Col span={12}>
            <Card title="商机趋势分析" extra={<Button size="small" onClick={showTrendDetail}>查看详情</Button>}>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={opportunityTrendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="商机数量" stroke="#8884d8" activeDot={{ r: 8 }} />
                  <Line type="monotone" dataKey="成交数量" stroke="#82ca9d" />
                </LineChart>
              </ResponsiveContainer>
            </Card>
          </Col>
        </Row>

        <Row gutter={16} style={{ marginTop: 20 }}>
          <Col span={12}>
            <Card title="商机价值分析" extra={<Button size="small" onClick={showValueDetail}>查看详情</Button>}>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={opportunityValueData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="商机数" fill="#8884d8" />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </Col>
          <Col span={12}>
            <Card title="销售业绩对比" extra={<Button size="small" onClick={showPerformanceDetail}>查看详情</Button>}>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={salesPerformanceData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="商机数" fill="#8884d8" />
                  <Bar dataKey="成交数" fill="#82ca9d" />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </Col>
        </Row>

        {/* 弹窗模态框 */}
        <Modal
          title="商机数据分析详情"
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

export default OpportunityAnalysis;















// import React, { useState } from 'react';
// import { Card, Row, Col, Typography, Button, Modal, Statistic, DatePicker, Select } from 'antd';
// import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts';

// const { Title, Text } = Typography;
// const { RangePicker } = DatePicker;
// const { Option } = Select;

// // 模拟商机数据
// const opportunityStageData = [
//   { name: '初步接洽', value: 45 },
//   { name: '需求确认', value: 32 },
//   { name: '方案报价', value: 28 },
//   { name: '谈判阶段', value: 15 },
//   { name: '成交', value: 8 },
// ];

// const opportunityTrendData = [
//   { name: '1月', 商机数量: 12, 成交数量: 5 },
//   { name: '2月', 商机数量: 15, 成交数量: 8 },
//   { name: '3月', 商机数量: 8, 成交数量: 3 },
//   { name: '4月', 商机数量: 18, 成交数量: 12 },
//   { name: '5月', 商机数量: 10, 成交数量: 7 },
//   { name: '6月', 商机数量: 5, 成交数量: 2 },
// ];

// const opportunityValueData = [
//   { name: '高价值(>50万)', 商机数: 12 },
//   { name: '中等价值(10-50万)', 商机数: 28 },
//   { name: '低价值(<10万)', 商机数: 45 },
// ];

// const salesPerformanceData = [
//   { name: '张三', 商机数: 15, 成交数: 8 },
//   { name: '李四', 商机数: 12, 成交数: 5 },
//   { name: '王五', 商机数: 18, 成交数: 7 },
//   { name: '赵六', 商机数: 9, 成交数: 3 },
//   { name: '钱七', 商机数: 11, 成交数: 6 },
// ];

// const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

// const OpportunityAnalysis: React.FC = () => {
//   const [modalVisible, setModalVisible] = useState(false);
//   const [modalContent, setModalContent] = useState<React.ReactNode>(null);
//   const [dateRange, setDateRange] = useState<any[]>([]);
//   const [department, setDepartment] = useState<string>('all');

//   const showStageDetail = () => {
//     setModalContent(
//       <div>
//         <Title level={4}>商机阶段分布详情</Title>
//         <ResponsiveContainer width="100%" height={300}>
//           <PieChart>
//             <Pie
//               data={opportunityStageData}
//               cx="50%"
//               cy="50%"
//               labelLine={true}
//               outerRadius={80}
//               fill="#8884d8"
//               dataKey="value"
//               label={({ name, percent }: { name?: string; percent?: number }) => `${name ? name : '未知'}: ${(percent ? percent * 100 : 0).toFixed(0)}%`}
//             >
//               {opportunityStageData.map((entry, index) => (
//                 <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
//               ))}
//             </Pie>
//             <Tooltip />
//           </PieChart>
//         </ResponsiveContainer>
//         <Text>这是各阶段商机数量的详细分布情况</Text>
//       </div>
//     );
//     setModalVisible(true);
//   };

//   const showTrendDetail = () => {
//     setModalContent(
//       <div>
//         <Title level={4}>商机趋势分析</Title>
//         <ResponsiveContainer width="100%" height={300}>
//           <LineChart data={opportunityTrendData}>
//             <CartesianGrid strokeDasharray="3 3" />
//             <XAxis dataKey="name" />
//             <YAxis />
//             <Tooltip />
//             <Legend />
//             <Line type="monotone" dataKey="商机数量" stroke="#8884d8" activeDot={{ r: 8 }} />
//             <Line type="monotone" dataKey="成交数量" stroke="#82ca9d" />
//           </LineChart>
//         </ResponsiveContainer>
//         <Text>这是商机数量随时间变化的趋势图</Text>
//       </div>
//     );
//     setModalVisible(true);
//   };

//   const showValueDetail = () => {
//     setModalContent(
//       <div>
//         <Title level={4}>商机价值分布</Title>
//         <ResponsiveContainer width="100%" height={300}>
//           <BarChart data={opportunityValueData}>
//             <CartesianGrid strokeDasharray="3 3" />
//             <XAxis dataKey="name" />
//             <YAxis />
//             <Tooltip />
//             <Legend />
//             <Bar dataKey="商机数" fill="#8884d8" />
//           </BarChart>
//         </ResponsiveContainer>
//         <Text>这是不同价值区间商机的数量分布</Text>
//       </div>
//     );
//     setModalVisible(true);
//   };

//   const showPerformanceDetail = () => {
//     setModalContent(
//       <div>
//         <Title level={4}>销售商机转化排行</Title>
//         <ResponsiveContainer width="100%" height={300}>
//           <BarChart data={salesPerformanceData}>
//             <CartesianGrid strokeDasharray="3 3" />
//             <XAxis dataKey="name" />
//             <YAxis />
//             <Tooltip />
//             <Legend />
//             <Bar dataKey="商机数" fill="#8884d8" />
//             <Bar dataKey="成交数" fill="#82ca9d" />
//           </BarChart>
//         </ResponsiveContainer>
//         <Text>这是销售人员的商机获取和转化情况</Text>
//       </div>
//     );
//     setModalVisible(true);
//   };

//   return (
//     <div>
//       <Title level={2}>数据统计与分析 - 商机数据分析</Title>
      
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
//           <Card onClick={showStageDetail} hoverable>
//             <Statistic title="商机总数" value={128} prefix="💼" />
//             <Text type="secondary">转化率 18%</Text>
//           </Card>
//         </Col>
//         <Col span={6}>
//           <Card onClick={showValueDetail} hoverable>
//             <Statistic title="平均商机价值" value={32.5} prefix="¥" suffix="万" precision={1} />
//             <Text type="secondary">最高价值 120万</Text>
//           </Card>
//         </Col>
//         <Col span={6}>
//           <Card onClick={showPerformanceDetail} hoverable>
//             <Statistic title="本月新增商机" value={24} prefix="➕" />
//             <Text type="secondary">环比增长 8%</Text>
//           </Card>
//         </Col>
//         <Col span={6}>
//           <Card onClick={showTrendDetail} hoverable>
//             <Statistic title="本月成交商机" value={9} prefix="✅" />
//             <Text type="secondary">成交金额 426万</Text>
//           </Card>
//         </Col>
//       </Row>

//       {/* 图表区域 */}
//       <Row gutter={16}>
//         <Col span={12}>
//           <Card title="商机阶段分布" extra={<Button size="small" onClick={showStageDetail}>查看详情</Button>}>
//             <ResponsiveContainer width="100%" height={300}>
//               <PieChart>
//                 <Pie
//                   data={opportunityStageData}
//                   cx="50%"
//                   cy="50%"
//                   labelLine={true}
//                   outerRadius={80}
//                   fill="#8884d8"
//                   dataKey="value"
//                   label={({ name, percent }: { name?: string; percent?: number }) => `${name ? name : '未知'}: ${(percent ? percent * 100 : 0).toFixed(0)}%`}
//                 >
//                   {opportunityStageData.map((entry, index) => (
//                     <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
//                   ))}
//                 </Pie>
//                 <Tooltip />
//               </PieChart>
//             </ResponsiveContainer>
//           </Card>
//         </Col>
//         <Col span={12}>
//           <Card title="商机趋势分析" extra={<Button size="small" onClick={showTrendDetail}>查看详情</Button>}>
//             <ResponsiveContainer width="100%" height={300}>
//               <LineChart data={opportunityTrendData}>
//                 <CartesianGrid strokeDasharray="3 3" />
//                 <XAxis dataKey="name" />
//                 <YAxis />
//                 <Tooltip />
//                 <Legend />
//                 <Line type="monotone" dataKey="商机数量" stroke="#8884d8" activeDot={{ r: 8 }} />
//                 <Line type="monotone" dataKey="成交数量" stroke="#82ca9d" />
//               </LineChart>
//             </ResponsiveContainer>
//           </Card>
//         </Col>
//       </Row>

//       <Row gutter={16} style={{ marginTop: 20 }}>
//         <Col span={12}>
//           <Card title="商机价值分布" extra={<Button size="small" onClick={showValueDetail}>查看详情</Button>}>
//             <ResponsiveContainer width="100%" height={300}>
//               <BarChart data={opportunityValueData}>
//                 <CartesianGrid strokeDasharray="3 3" />
//                 <XAxis dataKey="name" />
//                 <YAxis />
//                 <Tooltip />
//                 <Legend />
//                 <Bar dataKey="商机数" fill="#8884d8" />
//               </BarChart>
//             </ResponsiveContainer>
//           </Card>
//         </Col>
//         <Col span={12}>
//           <Card title="销售商机转化排行" extra={<Button size="small" onClick={showPerformanceDetail}>查看详情</Button>}>
//             <ResponsiveContainer width="100%" height={300}>
//               <BarChart data={salesPerformanceData}>
//                 <CartesianGrid strokeDasharray="3 3" />
//                 <XAxis dataKey="name" />
//                 <YAxis />
//                 <Tooltip />
//                 <Legend />
//                 <Bar dataKey="商机数" fill="#8884d8" />
//                 <Bar dataKey="成交数" fill="#82ca9d" />
//               </BarChart>
//             </ResponsiveContainer>
//           </Card>
//         </Col>
//       </Row>

//       {/* 弹窗模态框 */}
//       <Modal
//         title="商机数据分析详情"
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

// export default OpportunityAnalysis;
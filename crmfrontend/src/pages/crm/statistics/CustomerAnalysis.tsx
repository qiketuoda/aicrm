import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Typography, Button, Modal, Statistic, DatePicker, Select, Spin, message } from 'antd';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts';
import { statisticsService } from '@/services'; // 使用聚合服务
import {  CustomerTrendData } from '@/types';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82ca9d'];

const CustomerAnalysis: React.FC = () => {
  const [modalVisible, setModalVisible] = useState(false);
  const [modalContent, setModalContent] = useState<React.ReactNode>(null);
  const [dateRange, setDateRange] = useState<any[]>([]);
  const [department, setDepartment] = useState<string>('all');
  const [loading, setLoading] = useState(false);
  
  // 数据状态
  const [customerTrendData, setCustomerTrendData] = useState<CustomerTrendData[]>([]);
  const [customerTypeData, setCustomerTypeData] = useState<{name: string, value: number}[]>([]);
  const [customerIndustryData, setCustomerIndustryData] = useState<{name: string, 客户数: number}[]>([]);
  const [customerSourceData, setCustomerSourceData] = useState<{name: string, value: number}[]>([]);
  const [customerRetentionData, setCustomerRetentionData] = useState<{name: string, 客户留存率: number}[]>([]);
  
  // 统计数据
  const [totalCustomers, setTotalCustomers] = useState(0);
  const [newCustomers, setNewCustomers] = useState(0);
  const [convertedCustomers, setConvertedCustomers] = useState(0);
  const [retentionRate, setRetentionRate] = useState(0);

  // 获取客户分析数据
  const fetchCustomerAnalysisData = async () => {
    setLoading(true);
    try {
      // 获取客户分析统计数据
      const analysisData = await statisticsService.getCustomerAnalysisStats();
      
      // 处理客户类型数据
      const typeData = analysisData.categories.map((category, index) => ({
        name: category,
        value: analysisData.counts[index]
      }));
      setCustomerTypeData(typeData);
      
      // 获取客户增长趋势数据
      const trendData = await statisticsService.getCustomerTrendData();
      setCustomerTrendData(trendData);
      
      // 设置统计数据
      const totalCount = analysisData.counts.reduce((a, b) => a + b, 0);
      setTotalCustomers(totalCount);
      setConvertedCustomers(analysisData.counts[2] || 0); // 成交客户
      setNewCustomers(analysisData.counts[0] || 0); // 潜在客户作为新增
      
      // 获取客户行业分布数据
      const industryData = await statisticsService.getCustomerIndustryDistribution();
      setCustomerIndustryData(industryData);
      
      // 获取客户来源分布数据
      const sourceData = await statisticsService.getCustomerSourceDistribution();
      setCustomerSourceData(sourceData);
      
      // 获取客户留存率数据
      const retentionData = await statisticsService.getCustomerRetentionRate();
      setCustomerRetentionData(retentionData);
      
      // 计算平均留存率
      if (retentionData.length > 0) {
        const totalRetention = retentionData.reduce((sum, item) => sum + item.客户留存率, 0);
        const avgRetention = Math.round(totalRetention / retentionData.length);
        setRetentionRate(avgRetention);
      } else {
        setRetentionRate(0);
      }
    } catch (error) {
      message.error('获取客户分析数据失败: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomerAnalysisData();
  }, []);

  const showGrowthDetail = () => {
    setModalContent(
      <div>
        <Title level={4}>客户增长趋势详情</Title>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={customerTrendData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="新增客户" stroke="#8884d8" activeDot={{ r: 8 }} />
            <Line type="monotone" dataKey="成交客户" stroke="#82ca9d" />
          </LineChart>
        </ResponsiveContainer>
        <Text>这是客户增长趋势的详细分析</Text>
      </div>
    );
    setModalVisible(true);
  };

  const showTypeDetail = () => {
    setModalContent(
      <div>
        <Title level={4}>客户类型分布详情</Title>
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie
              data={customerTypeData}
              cx="50%"
              cy="50%"
              labelLine={true}
              outerRadius={80}
              fill="#8884d8"
              dataKey="value"
              label={({ name, percent }: { name?: string; percent?: number }) => `${name ? name : '未知'}: ${(percent ? percent * 100 : 0).toFixed(0)}%`}
            >
              {customerTypeData.map((_entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
        <Text>这是不同类型客户的分布情况</Text>
      </div>
    );
    setModalVisible(true);
  };

  const showIndustryDetail = () => {
    setModalContent(
      <div>
        <Title level={4}>客户行业分布详情</Title>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={customerIndustryData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Bar dataKey="客户数" fill="#8884d8" />
          </BarChart>
        </ResponsiveContainer>
        <Text>这是客户在各行业的分布情况</Text>
      </div>
    );
    setModalVisible(true);
  };

  const showSourceDetail = () => {
    setModalContent(
      <div>
        <Title level={4}>客户来源分布详情</Title>
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie
              data={customerSourceData}
              cx="50%"
              cy="50%"
              labelLine={true}
              outerRadius={80}
              fill="#8884d8"
              dataKey="value"
              label={({ name, percent }: { name?: string; percent?: number }) => `${name ? name : '未知'}: ${(percent ? percent * 100 : 0).toFixed(0)}%`}
            >
              {customerSourceData.map((_entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
        <Text>这是客户来源渠道的分布情况</Text>
      </div>
    );
    setModalVisible(true);
  };

  const showRetentionDetail = () => {
    setModalContent(
      <div>
        <Title level={4}>客户留存率趋势详情</Title>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={customerRetentionData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="客户留存率" stroke="#ffc658" activeDot={{ r: 8 }} />
          </LineChart>
        </ResponsiveContainer>
        <Text>这是客户留存率的变化趋势</Text>
      </div>
    );
    setModalVisible(true);
  };

  return (
    <Spin spinning={loading}>
      <div>
        <Title level={2}>数据统计与分析 - 客户数据分析</Title>
        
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
              <Button type="primary" onClick={fetchCustomerAnalysisData}>查询</Button>
            </Col>
          </Row>
        </Card>

        {/* 核心指标卡片 */}
        <Row gutter={16} style={{ marginBottom: 20 }}>
          <Col span={6}>
            <Card onClick={showGrowthDetail} hoverable>
              <Statistic title="客户总数" value={totalCustomers} prefix="👥" />
              <Text type="secondary">较上月增长 12%</Text>
            </Card>
          </Col>
          <Col span={6}>
            <Card onClick={showGrowthDetail} hoverable>
              <Statistic title="新增客户" value={newCustomers} prefix="👤" />
              <Text type="secondary">本月新增</Text>
            </Card>
          </Col>
          <Col span={6}>
            <Card onClick={showTypeDetail} hoverable>
              <Statistic title="成交客户" value={convertedCustomers} prefix="🤝" />
              <Text type="secondary">转化率 17%</Text>
            </Card>
          </Col>
          <Col span={6}>
            <Card onClick={showRetentionDetail} hoverable>
              <Statistic title="客户留存率" value={retentionRate} prefix="" suffix="%" />
              <Text type="secondary">较上月提升 3%</Text>
            </Card>
          </Col>
        </Row>

        {/* 图表区域 */}
        <Row gutter={16}>
          <Col span={12}>
            <Card title="客户增长趋势" extra={<Button size="small" onClick={showGrowthDetail}>查看详情</Button>}>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={customerTrendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="新增客户" stroke="#8884d8" activeDot={{ r: 8 }} />
                  <Line type="monotone" dataKey="成交客户" stroke="#82ca9d" />
                </LineChart>
              </ResponsiveContainer>
            </Card>
          </Col>
          <Col span={12}>
            <Card title="客户类型分布" extra={<Button size="small" onClick={showTypeDetail}>查看详情</Button>}>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={customerTypeData}
                    cx="50%"
                    cy="50%"
                    labelLine={true}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                    label={({ name, percent }: { name?: string; percent?: number }) => `${name ? name : '未知'}: ${(percent ? percent * 100 : 0).toFixed(0)}%`}
                  >
                    {customerTypeData.map((_entry, index) => (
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
          <Col span={12}>
            <Card title="客户行业分布" extra={<Button size="small" onClick={showIndustryDetail}>查看详情</Button>}>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={customerIndustryData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="客户数" fill="#8884d8" />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </Col>
          <Col span={12}>
            <Card title="客户来源分布" extra={<Button size="small" onClick={showSourceDetail}>查看详情</Button>}>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={customerSourceData}
                    cx="50%"
                    cy="50%"
                    labelLine={true}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                    label={({ name, percent }: { name?: string; percent?: number }) => `${name ? name : '未知'}: ${(percent ? percent * 100 : 0).toFixed(0)}%`}
                  >
                    {customerSourceData.map((_entry, index) => (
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
            <Card title="客户留存率趋势" extra={<Button size="small" onClick={showRetentionDetail}>查看详情</Button>}>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={customerRetentionData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="客户留存率" stroke="#ffc658" activeDot={{ r: 8 }} />
                </LineChart>
              </ResponsiveContainer>
            </Card>
          </Col>
        </Row>

        {/* 弹窗模态框 */}
        <Modal
          title="客户数据分析详情"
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

export default CustomerAnalysis;







// import React, { useState } from 'react';
// import { Card, Row, Col, Typography, Button, Modal, Statistic, DatePicker, Select } from 'antd';
// import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts';

// const { Title, Text } = Typography;
// const { RangePicker } = DatePicker;
// const { Option } = Select;

// // 模拟客户数据
// const customerGrowthData = [
//   { name: '1月', 新增客户: 45, 成交客户: 18 },
//   { name: '2月', 新增客户: 52, 成交客户: 22 },
//   { name: '3月', 新增客户: 48, 成交客户: 19 },
//   { name: '4月', 新增客户: 61, 成交客户: 25 },
//   { name: '5月', 新增客户: 55, 成交客户: 21 },
//   { name: '6月', 新增客户: 67, 成交客户: 28 },
// ];

// const customerTypeData = [
//   { name: '潜在客户', value: 125 },
//   { name: '意向客户', value: 89 },
//   { name: '成交客户', value: 210 },
//   { name: '流失客户', value: 32 },
// ];

// const customerIndustryData = [
//   { name: 'IT/互联网', 客户数: 45 },
//   { name: '金融', 客户数: 38 },
//   { name: '制造业', 客户数: 32 },
//   { name: '教育', 客户数: 28 },
//   { name: '医疗', 客户数: 22 },
//   { name: '其他', 客户数: 41 },
// ];

// const customerSourceData = [
//   { name: '线上推广', value: 85 },
//   { name: '线下活动', value: 42 },
//   { name: '朋友推荐', value: 38 },
//   { name: '自主访问', value: 51 },
//   { name: '电话咨询', value: 29 },
// ];

// const customerRetentionData = [
//   { name: '1月', 客户留存率: 85 },
//   { name: '2月', 客户留存率: 82 },
//   { name: '3月', 客户留存率: 87 },
//   { name: '4月', 客户留存率: 79 },
//   { name: '5月', 客户留存率: 84 },
//   { name: '6月', 客户留存率: 88 },
// ];

// const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82ca9d'];

// const CustomerAnalysis: React.FC = () => {
//   const [modalVisible, setModalVisible] = useState(false);
//   const [modalContent, setModalContent] = useState<React.ReactNode>(null);
//   const [dateRange, setDateRange] = useState<any[]>([]);
//   const [department, setDepartment] = useState<string>('all');

//   const showGrowthDetail = () => {
//     setModalContent(
//       <div>
//         <Title level={4}>客户增长趋势详情</Title>
//         <ResponsiveContainer width="100%" height={300}>
//           <LineChart data={customerGrowthData}>
//             <CartesianGrid strokeDasharray="3 3" />
//             <XAxis dataKey="name" />
//             <YAxis />
//             <Tooltip />
//             <Legend />
//             <Line type="monotone" dataKey="新增客户" stroke="#8884d8" activeDot={{ r: 8 }} />
//             <Line type="monotone" dataKey="成交客户" stroke="#82ca9d" />
//           </LineChart>
//         </ResponsiveContainer>
//         <Text>这是客户增长趋势的详细分析</Text>
//       </div>
//     );
//     setModalVisible(true);
//   };

//   const showTypeDetail = () => {
//     setModalContent(
//       <div>
//         <Title level={4}>客户类型分布详情</Title>
//         <ResponsiveContainer width="100%" height={300}>
//           <PieChart>
//             <Pie
//               data={customerTypeData}
//               cx="50%"
//               cy="50%"
//               labelLine={true}
//               outerRadius={80}
//               fill="#8884d8"
//               dataKey="value"
//               label={({ name, percent }: { name?: string; percent?: number }) => `${name ? name : '未知'}: ${(percent ? percent * 100 : 0).toFixed(0)}%`}
//             >
//               {customerTypeData.map((entry, index) => (
//                 <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
//               ))}
//             </Pie>
//             <Tooltip />
//           </PieChart>
//         </ResponsiveContainer>
//         <Text>这是不同类型客户的分布情况</Text>
//       </div>
//     );
//     setModalVisible(true);
//   };

//   const showIndustryDetail = () => {
//     setModalContent(
//       <div>
//         <Title level={4}>客户行业分布详情</Title>
//         <ResponsiveContainer width="100%" height={300}>
//           <BarChart data={customerIndustryData}>
//             <CartesianGrid strokeDasharray="3 3" />
//             <XAxis dataKey="name" />
//             <YAxis />
//             <Tooltip />
//             <Legend />
//             <Bar dataKey="客户数" fill="#8884d8" />
//           </BarChart>
//         </ResponsiveContainer>
//         <Text>这是客户在各行业的分布情况</Text>
//       </div>
//     );
//     setModalVisible(true);
//   };

//   const showSourceDetail = () => {
//     setModalContent(
//       <div>
//         <Title level={4}>客户来源分布详情</Title>
//         <ResponsiveContainer width="100%" height={300}>
//           <PieChart>
//             <Pie
//               data={customerSourceData}
//               cx="50%"
//               cy="50%"
//               labelLine={true}
//               outerRadius={80}
//               fill="#8884d8"
//               dataKey="value"
//               label={({ name, percent }: { name?: string; percent?: number }) => `${name ? name : '未知'}: ${(percent ? percent * 100 : 0).toFixed(0)}%`}
//             >
//               {customerSourceData.map((entry, index) => (
//                 <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
//               ))}
//             </Pie>
//             <Tooltip />
//           </PieChart>
//         </ResponsiveContainer>
//         <Text>这是客户来源渠道的分布情况</Text>
//       </div>
//     );
//     setModalVisible(true);
//   };

//   const showRetentionDetail = () => {
//     setModalContent(
//       <div>
//         <Title level={4}>客户留存率趋势详情</Title>
//         <ResponsiveContainer width="100%" height={300}>
//           <LineChart data={customerRetentionData}>
//             <CartesianGrid strokeDasharray="3 3" />
//             <XAxis dataKey="name" />
//             <YAxis />
//             <Tooltip />
//             <Legend />
//             <Line type="monotone" dataKey="客户留存率" stroke="#ffc658" activeDot={{ r: 8 }} />
//           </LineChart>
//         </ResponsiveContainer>
//         <Text>这是客户留存率的变化趋势</Text>
//       </div>
//     );
//     setModalVisible(true);
//   };

//   return (
//     <div>
//       <Title level={2}>数据统计与分析 - 客户数据分析</Title>
      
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
//           <Card onClick={showGrowthDetail} hoverable>
//             <Statistic title="客户总数" value={1234} prefix="👥" />
//             <Text type="secondary">较上月增长 12%</Text>
//           </Card>
//         </Col>
//         <Col span={6}>
//           <Card onClick={showGrowthDetail} hoverable>
//             <Statistic title="新增客户" value={67} prefix="👤" />
//             <Text type="secondary">本月新增</Text>
//           </Card>
//         </Col>
//         <Col span={6}>
//           <Card onClick={showTypeDetail} hoverable>
//             <Statistic title="成交客户" value={210} prefix="🤝" />
//             <Text type="secondary">转化率 17%</Text>
//           </Card>
//         </Col>
//         <Col span={6}>
//           <Card onClick={showRetentionDetail} hoverable>
//             <Statistic title="客户留存率" value={88} prefix="" suffix="%" />
//             <Text type="secondary">较上月提升 3%</Text>
//           </Card>
//         </Col>
//       </Row>

//       {/* 图表区域 */}
//       <Row gutter={16}>
//         <Col span={12}>
//           <Card title="客户增长趋势" extra={<Button size="small" onClick={showGrowthDetail}>查看详情</Button>}>
//             <ResponsiveContainer width="100%" height={300}>
//               <LineChart data={customerGrowthData}>
//                 <CartesianGrid strokeDasharray="3 3" />
//                 <XAxis dataKey="name" />
//                 <YAxis />
//                 <Tooltip />
//                 <Legend />
//                 <Line type="monotone" dataKey="新增客户" stroke="#8884d8" activeDot={{ r: 8 }} />
//                 <Line type="monotone" dataKey="成交客户" stroke="#82ca9d" />
//               </LineChart>
//             </ResponsiveContainer>
//           </Card>
//         </Col>
//         <Col span={12}>
//           <Card title="客户类型分布" extra={<Button size="small" onClick={showTypeDetail}>查看详情</Button>}>
//             <ResponsiveContainer width="100%" height={300}>
//               <PieChart>
//                 <Pie
//                   data={customerTypeData}
//                   cx="50%"
//                   cy="50%"
//                   labelLine={true}
//                   outerRadius={80}
//                   fill="#8884d8"
//                   dataKey="value"
//                   label={({ name, percent }: { name?: string; percent?: number }) => `${name ? name : '未知'}: ${(percent ? percent * 100 : 0).toFixed(0)}%`}
//                 >
//                   {customerTypeData.map((entry, index) => (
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
//         <Col span={12}>
//           <Card title="客户行业分布" extra={<Button size="small" onClick={showIndustryDetail}>查看详情</Button>}>
//             <ResponsiveContainer width="100%" height={300}>
//               <BarChart data={customerIndustryData}>
//                 <CartesianGrid strokeDasharray="3 3" />
//                 <XAxis dataKey="name" />
//                 <YAxis />
//                 <Tooltip />
//                 <Legend />
//                 <Bar dataKey="客户数" fill="#8884d8" />
//               </BarChart>
//             </ResponsiveContainer>
//           </Card>
//         </Col>
//         <Col span={12}>
//           <Card title="客户来源分布" extra={<Button size="small" onClick={showSourceDetail}>查看详情</Button>}>
//             <ResponsiveContainer width="100%" height={300}>
//               <PieChart>
//                 <Pie
//                   data={customerSourceData}
//                   cx="50%"
//                   cy="50%"
//                   labelLine={true}
//                   outerRadius={80}
//                   fill="#8884d8"
//                   dataKey="value"
//                   label={({ name, percent }: { name?: string; percent?: number }) => `${name ? name : '未知'}: ${(percent ? percent * 100 : 0).toFixed(0)}%`}
//                 >
//                   {customerSourceData.map((entry, index) => (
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
//           <Card title="客户留存率趋势" extra={<Button size="small" onClick={showRetentionDetail}>查看详情</Button>}>
//             <ResponsiveContainer width="100%" height={300}>
//               <LineChart data={customerRetentionData}>
//                 <CartesianGrid strokeDasharray="3 3" />
//                 <XAxis dataKey="name" />
//                 <YAxis />
//                 <Tooltip />
//                 <Legend />
//                 <Line type="monotone" dataKey="客户留存率" stroke="#ffc658" activeDot={{ r: 8 }} />
//               </LineChart>
//             </ResponsiveContainer>
//           </Card>
//         </Col>
//       </Row>

//       {/* 弹窗模态框 */}
//       <Modal
//         title="客户数据分析详情"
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

// export default CustomerAnalysis;
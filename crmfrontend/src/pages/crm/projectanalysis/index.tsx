import React, { useState, useEffect } from 'react';
import {
  Card,
  Table,
  DatePicker,
  Select,
  Row,
  Col,
  Spin,
  message,
  Button,
  Tag
} from 'antd';
import type { RangePickerProps } from 'antd/es/date-picker';
import { EyeOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { projectAnalysisService } from '@/services';
import styles from './index.module.css';

const { RangePicker } = DatePicker;
const { Option } = Select;

interface ProjectAnalysisItem {
  project_category: string;
  customer_group: number[];
  contact_group: number[];
  project_created_time: string[];
  opportunity_count: number;
  customer_count: number;
  contact_count: number;
}

const ProjectAnalysisPage: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<ProjectAnalysisItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [projectCategories, setProjectCategories] = useState<string[]>([]);
  const [filters, setFilters] = useState({
    projectCategory: undefined as string | undefined,
    dateRange: undefined as RangePickerProps['value'] | undefined
  });

  // 获取项目类别常量
  const fetchProjectCategoryConstants = async () => {
    try {
      const result = await projectAnalysisService.getProjectCategoryConstants();
      setProjectCategories(result.categories || []);
    } catch (error) {
      console.error('获取项目类别常量失败:', error);
      message.error('获取项目类别常量失败');
    }
  };

  // 获取项目分析数据
  const fetchProjectAnalysisData = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (filters.projectCategory) {
        params.projectCategory = filters.projectCategory;
      }
      if (filters.dateRange && filters.dateRange[0] && filters.dateRange[1]) {
        params.startDate = filters.dateRange[0].format('YYYY-MM-DD');
        params.endDate = filters.dateRange[1].format('YYYY-MM-DD');
      }

      const result = await projectAnalysisService.getProjectAnalysis(params);
      setData(result);
    } catch (error) {
      console.error('获取项目分析数据失败:', error);
      message.error('获取项目分析数据失败');
    } finally {
      setLoading(false);
    }
  };

  // 初始加载和筛选条件变化时重新获取数据
  useEffect(() => {
    fetchProjectCategoryConstants();
    fetchProjectAnalysisData();
  }, [filters]);

  // 处理查看详情
  const handleViewDetail = (projectCategory: string) => {
    // 跳转到项目类别详情页
    console.log('查看项目类别详情:', projectCategory);
    // 使用React Router进行导航
    navigate(`/crm/projectanalysis/detail/${encodeURIComponent(projectCategory)}`);
  };

  // 表格列定义
  const columns = [
    {
      title: '项目类别',
      dataIndex: 'project_category',
      key: 'project_category',
      render: (text: string) => (
        <span>{text}</span>
      )
    },
    {
      title: '项目组',
      dataIndex: 'opportunity_count',
      key: 'opportunity_count',
      sorter: (a: any, b: any) => a.opportunity_count - b.opportunity_count,
      render: (count: number) => (
        <span>{count} 个项目</span>
      )
    },
    {
      title: '客户组',
      dataIndex: 'customer_group',
      key: 'customer_group',
      render: (customerIds: number[]) => (
        <span>{customerIds.length} 个客户</span>
      )
    },
    {
      title: '联系人组',
      dataIndex: 'contact_group',
      key: 'contact_group',
      render: (contactIds: number[]) => (
        <span>{contactIds.length} 个联系人</span>
      )
    },
    {
      title: '项目创建时间',
      dataIndex: 'project_created_time',
      key: 'project_created_time',
      render: (dates: string[]) => (
        <span>{dates.join(', ')}</span>
      )
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: ProjectAnalysisItem) => (
        <Button 
          type="primary" 
          icon={<EyeOutlined />} 
          size="small"
          onClick={() => handleViewDetail(record.project_category)}
        >
          查看详情
        </Button>
      ),
    }
  ];

  return (
    <div className={styles['project-analysis-page']}>
      <Card>
        <Row gutter={16} style={{ marginBottom: 16 }}>
          <Col span={8}>
            <div>项目类别:</div>
            <Select
              placeholder="请选择项目类别"
              allowClear
              style={{ width: '100%' }}
              value={filters.projectCategory}
              onChange={(value) => setFilters({ ...filters, projectCategory: value })}
            >
              {projectCategories.map(category => (
                <Option key={category} value={category}>{category}</Option>
              ))}
            </Select>
          </Col>
          <Col span={8}>
            <div>创建时间:</div>
            <RangePicker
              style={{ width: '100%' }}
              value={filters.dateRange}
              onChange={(dates: RangePickerProps['value']) => setFilters({ ...filters, dateRange: dates })}
            />
          </Col>
        </Row>

        <Spin spinning={loading}>
          <Table
            dataSource={data}
            columns={columns}
            rowKey="project_category"
            pagination={{
              defaultPageSize: 10,
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: (total) => `共 ${total} 条记录`,
            }}
          />
        </Spin>
      </Card>
    </div>
  );
};

export default ProjectAnalysisPage;
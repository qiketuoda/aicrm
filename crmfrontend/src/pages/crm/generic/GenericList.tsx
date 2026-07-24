import React, { useEffect, useState } from 'react';
import { 
  Table, 
  Button, 
  Space, 
  Card, 
  Row, 
  Col, 
  Typography, 
  Tag,
  message
} from 'antd';
import { 
  PlusOutlined, 
  EditOutlined, 
  DeleteOutlined,
  UploadOutlined
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import BatchImportModal from '@/components/common/BatchImportModal';

const { Title } = Typography;

interface GenericEntity {
  id: number;
  [key: string]: any;
}

interface GenericListProps {
  entityType: string;
  entityLabel: string;
}

const GenericList: React.FC<GenericListProps> = ({ entityType, entityLabel }) => {
  const [entities, setEntities] = useState<GenericEntity[]>([]);
  const [loading, setLoading] = useState(false);
  const [importModalVisible, setImportModalVisible] = useState(false);

  // 模拟获取数据
  useEffect(() => {
    // 这里应该调用实际的API获取数据
    setLoading(true);
    setTimeout(() => {
      // 模拟数据
      setEntities([
        { id: 1, name: `${entityLabel}示例1`, status: 'active' },
        { id: 2, name: `${entityLabel}示例2`, status: 'inactive' }
      ]);
      setLoading(false);
    }, 500);
  }, [entityType, entityLabel]);

  const handleImportSuccess = () => {
    message.success('数据导入成功');
    setImportModalVisible(false);
    // 重新加载数据
    setLoading(true);
    setTimeout(() => {
      setEntities([
        { id: 1, name: `${entityLabel}示例1`, status: 'active' },
        { id: 2, name: `${entityLabel}示例2`, status: 'inactive' },
        { id: 3, name: `${entityLabel}示例3`, status: 'active' }
      ]);
      setLoading(false);
    }, 500);
  };

  const columns: ColumnsType<GenericEntity> = [
    {
      title: 'ID',
      dataIndex: 'id',
      key: 'id',
    },
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        status === 'active' ? 
        <Tag color="success">启用</Tag> : 
        <Tag color="error">禁用</Tag>
      )
    },
    {
      title: '操作',
      key: 'action',
      render: (_, _record) => (
        <Space size="middle">
          <Button type="primary" icon={<EditOutlined />} size="small">
            编辑
          </Button>
          <Button danger icon={<DeleteOutlined />} size="small">
            删除
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Card>
        <Row justify="space-between" align="middle">
          <Col>
            <Title level={3}>{entityLabel}管理</Title>
          </Col>
          <Col>
            <Space>
              <Button 
                icon={<UploadOutlined />} 
                onClick={() => setImportModalVisible(true)}
              >
                批量导入
              </Button>
              <Button type="primary" icon={<PlusOutlined />}>
                新建{entityLabel}
              </Button>
            </Space>
          </Col>
        </Row>

        <Table
          columns={columns}
          dataSource={entities}
          loading={loading}
          rowKey="id"
          pagination={{
            pageSize: 10,
          }}
        />
      </Card>
      
      <BatchImportModal
        visible={importModalVisible}
        onCancel={() => setImportModalVisible(false)}
        onSuccess={handleImportSuccess}
        entityType={entityType}
        title={`${entityLabel}批量导入`}
      />
    </div>
  );
};

export default GenericList;
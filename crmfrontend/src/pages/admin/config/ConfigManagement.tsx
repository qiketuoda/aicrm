import React, { useEffect, useState } from 'react';
import { 
  Card, 
  Row, 
  Col, 
  Button, 
  Table, 
  Modal, 
  Form, 
  Input, 
  message, 
  Space 
} from 'antd';
import { 
  SyncOutlined, 
  CiOutlined, 
  EditOutlined 
} from '@ant-design/icons';
import apiClient from '@/services/api';
import type { ConfigItem } from '@/types';

const ConfigManagement: React.FC = () => {
  const [configs, setConfigs] = useState<ConfigItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [editModalVisible, setEditModalVisible] = useState<boolean>(false);
  const [cacheKeysModalVisible, setCacheKeysModalVisible] = useState<boolean>(false);
  const [currentConfig, setCurrentConfig] = useState<ConfigItem | null>(null);
  const [cacheKeys, setCacheKeys] = useState<string[]>([]);
  const [filteredCacheKeys, setFilteredCacheKeys] = useState<string[]>([]);
  const [cacheKeyFilter, setCacheKeyFilter] = useState<string>('');
  const [form] = Form.useForm();

  // 获取所有配置项
  const loadConfigs = async () => {
    setLoading(true);
    try {
      const response = await apiClient.get('/admin/conf/configs');
      setConfigs(response.data.items);
    } catch (error) {
      message.error('加载配置项失败');
      console.error('加载配置项失败:', error);
    } finally {
      setLoading(false);
    }
  };

  // 编辑配置项
  const handleEdit = (config: ConfigItem) => {
    setCurrentConfig(config);
    form.setFieldsValue({
      key: config.key,
      value: config.value === '********' ? '' : config.value
    });
    setEditModalVisible(true);
  };

  // 保存配置项
  const handleSave = async (values: { key: string; value: string }) => {
    try {
      await apiClient.put('/admin/conf/configs', values);
      message.success('配置项更新成功');
      setEditModalVisible(false);
      loadConfigs();
    } catch (error) {
      message.error('保存配置项失败');
      console.error('保存配置项失败:', error);
    }
  };

  // 刷新缓存
  const handleRefreshCache = async (pattern?: string) => {
    try {
      const url = pattern 
        ? `/admin/cache/refresh?pattern=${encodeURIComponent(pattern)}`
        : '/admin/cache/refresh';
        
      await apiClient.post(url);
      message.success(pattern ? `缓存键 "${pattern}" 已删除` : '所有缓存已清除');
      
      if (cacheKeysModalVisible) {
        loadCacheKeys();
      }
    } catch (error) {
      message.error('刷新缓存失败');
      console.error('刷新缓存失败:', error);
    }
  };

  // 加载缓存键列表
  const loadCacheKeys = async () => {
    try {
      const response = await apiClient.get('/admin/cache/keys');
      setCacheKeys(response.data.keys);
      setFilteredCacheKeys(response.data.keys);
    } catch (error) {
      message.error('加载缓存键列表失败');
      console.error('加载缓存键列表失败:', error);
    }
  };

  // 过滤缓存键
  const filterCacheKeys = (filter: string) => {
    setCacheKeyFilter(filter);
    if (!filter) {
      setFilteredCacheKeys(cacheKeys);
    } else {
      const filtered = cacheKeys.filter(key => 
        key.toLowerCase().includes(filter.toLowerCase())
      );
      setFilteredCacheKeys(filtered);
    }
  };

  // 删除缓存键
  const handleDeleteCacheKey = async (key: string) => {
    Modal.confirm({
      title: '确认删除',
      content: `确定要删除缓存键 "${key}" 吗？`,
      onOk: async () => {
        await handleRefreshCache(key);
      }
    });
  };

  // 初始化加载
  useEffect(() => {
    loadConfigs();
  }, []);

  // 缓存键模态框打开时加载数据
  useEffect(() => {
    if (cacheKeysModalVisible) {
      loadCacheKeys();
    } else {
      setCacheKeyFilter('');
      setFilteredCacheKeys([]);
    }
  }, [cacheKeysModalVisible]);

  // 缓存键过滤
  useEffect(() => {
    if (cacheKeysModalVisible) {
      filterCacheKeys(cacheKeyFilter);
    }
  }, [cacheKeyFilter, cacheKeys, cacheKeysModalVisible]);

  const columns = [
    {
      title: '配置项',
      dataIndex: 'key',
      key: 'key',
      width: '15%',
      render: (text: string) => <div style={{ wordBreak: 'break-all' }}>{text}</div>
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      width: '20%',
      render: (text: string) => <div style={{ wordBreak: 'break-all' }}>{text || ''}</div>
    },
    {
      title: '分类',
      dataIndex: 'category',
      key: 'category',
      width: '10%'
    },
    {
      title: '当前值',
      dataIndex: 'value',
      key: 'value',
      width: '20%',
      render: (text: string) => <div style={{ wordBreak: 'break-all' }}>{text || ''}</div>
    },
    {
      title: '默认值',
      dataIndex: 'default_value',
      key: 'default_value',
      width: '20%',
      render: (text: string) => <div style={{ wordBreak: 'break-all' }}>{text || ''}</div>
    },
    {
      title: '操作',
      key: 'action',
      width: '15%',
      render: (_: any, record: ConfigItem) => (
        <Space>
          <Button 
            type="primary" 
            icon={<EditOutlined />}
            size="small"
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
        </Space>
      )
    }
  ];

  const cacheKeyColumns = [
    {
      title: '缓存键',
      dataIndex: 'key',
      key: 'key',
      render: (text: string) => <div style={{ wordBreak: 'break-all' }}>{text}</div>
    },
    {
      title: '操作',
      key: 'action',
      width: '120px',
      render: (_: any, record: { key: string }) => (
        <Button 
          danger 
          size="small"
          onClick={() => handleDeleteCacheKey(record.key)}
        >
          删除
        </Button>
      )
    }
  ];

  return (
    <div className="p-4">
      <Card>
        <Row justify="space-between" align="middle" className="mb-4">
          <Col>
            <h4 className="text-lg font-semibold">全局配置管理</h4>
            <p className="text-gray-500">管理系统环境变量配置项</p>
          </Col>
          <Col>
            <Space>
              <Button 
                type="primary" 
                icon={<SyncOutlined />} 
                onClick={() => {
                  Modal.confirm({
                    title: '确认清除',
                    content: '确定要清除所有缓存吗？',
                    onOk: () => handleRefreshCache()
                  });
                }}
              >
                清除所有缓存
              </Button>
              <Button 
                type="default" 
                icon={<CiOutlined />} 
                onClick={() => setCacheKeysModalVisible(true)}
              >
                查看缓存键
              </Button>
            </Space>
          </Col>
        </Row>

        <div className="table-responsive">
          <Table
            dataSource={configs}
            columns={columns}
            rowKey="key"
            loading={loading}
            pagination={false}
            scroll={{ y: '70vh' }}
          />
        </div>
      </Card>

      {/* 编辑配置项模态框 */}
      <Modal
        title={currentConfig ? `编辑配置项: ${currentConfig.key}` : '编辑配置项'}
        open={editModalVisible}
        onCancel={() => setEditModalVisible(false)}
        onOk={() => form.submit()}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSave}
        >
          <Form.Item
            name="key"
            label="配置项"
            hidden
          >
            <Input />
          </Form.Item>
          
          <Form.Item
            name="value"
            label="配置值"
            rules={[{ required: true, message: '请输入配置值' }]}
          >
            <Input placeholder="请输入配置值" />
          </Form.Item>
          
          <div className="text-gray-500 text-sm">
            敏感配置项的值将被加密存储
          </div>
        </Form>
      </Modal>

      {/* 缓存键列表模态框 */}
      <Modal
        title="缓存键列表"
        open={cacheKeysModalVisible}
        onCancel={() => setCacheKeysModalVisible(false)}
        width={800}
        footer={null}
        destroyOnClose
      >
        <div className="mb-4">
          <Input
            placeholder="输入关键词过滤缓存键"
            value={cacheKeyFilter}
            onChange={(e) => filterCacheKeys(e.target.value)}
          />
        </div>
        
        <div className="table-responsive">
          <Table
            dataSource={filteredCacheKeys.map(key => ({ key }))}
            columns={cacheKeyColumns}
            rowKey="key"
            pagination={false}
            scroll={{ y: 400 }}
          />
        </div>
      </Modal>
    </div>
  );
};

export default ConfigManagement;
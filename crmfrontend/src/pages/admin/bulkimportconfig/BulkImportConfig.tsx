import React, { useEffect, useState } from 'react';
import { 
  Card, 
  Form, 
  Input, 
  Button, 
  message, 
  Tabs,
  Space,
  Tag
} from 'antd';
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { bulkImportConfigService, BulkImportTemplateFields } from '@/services/bulkImportConfigService';

const { TabPane } = Tabs;

const BulkImportConfig: React.FC = () => {
  const [form] = Form.useForm();
  const [config, setConfig] = useState<BulkImportTemplateFields>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // 加载配置
  const loadConfig = async () => {
    setLoading(true);
    try {
      const data = await bulkImportConfigService.getTemplateFieldsConfig();
      setConfig(data);
      form.setFieldsValue(data);
    } catch (error) {
      message.error(error instanceof Error ? error.message : '加载配置失败');
    } finally {
      setLoading(false);
    }
  };

  // 保存配置
  const saveConfig = async (values: BulkImportTemplateFields) => {
    setSaving(true);
    try {
      await bulkImportConfigService.updateTemplateFieldsConfig(values);
      message.success('配置保存成功');
      setConfig(values);
    } catch (error) {
      message.error(error instanceof Error ? error.message : '保存配置失败');
    } finally {
      setSaving(false);
    }
  };

  // 添加字段
  const addField = (entityType: string) => {
    const fields = form.getFieldValue(entityType) || [];
    form.setFieldsValue({
      [entityType]: [...fields, '']
    });
  };

  // 删除字段
  const removeField = (entityType: string, index: number) => {
    const fields = form.getFieldValue(entityType) || [];
    form.setFieldsValue({
      [entityType]: fields.filter((_: any, i: number) => i !== index)
    });
  };

  // 添加实体类型
  const addEntityType = () => {
    const newEntityType = `new_entity_${Date.now()}`;
    const newConfig = { ...config, [newEntityType]: [''] };
    setConfig(newConfig);
    form.setFieldsValue(newConfig);
  };

  useEffect(() => {
    loadConfig();
  }, []);

  return (
    <Card title="批量导入模板字段配置" loading={loading}>
      <Form
        form={form}
        onFinish={saveConfig}
        layout="vertical"
      >
        <Tabs
          type="editable-card"
          onEdit={(targetKey, action) => {
            if (action === 'add') {
              addEntityType();
            } else if (action === 'remove') {
              const newConfig = { ...config };
              delete newConfig[targetKey as string];
              setConfig(newConfig);
              form.setFieldsValue(newConfig);
            }
          }}
        >
          {Object.entries(config).map(([entityType, fields]) => (
            <TabPane
              tab={entityType}
              key={entityType}
              closable={true}
            >
              <Space direction="vertical" style={{ width: '100%' }}>
                <div>
                  <h4>字段列表</h4>
                  {fields.map((_field: string, index: number) => (
                    <Space key={index} style={{ display: 'flex', marginBottom: 8 }} align="baseline">
                      <Form.Item
                        name={[entityType, index]}
                        rules={[{ required: true, message: '请输入字段名称' }]}
                      >
                        <Input placeholder="字段名称" style={{ width: 300 }} />
                      </Form.Item>
                      <Button 
                        type="text" 
                        danger 
                        icon={<DeleteOutlined />}
                        onClick={() => removeField(entityType, index)}
                      />
                    </Space>
                  ))}
                  <Button 
                    type="dashed" 
                    onClick={() => addField(entityType)}
                    icon={<PlusOutlined />}
                  >
                    添加字段
                  </Button>
                </div>
              </Space>
            </TabPane>
          ))}
        </Tabs>
        
        <Form.Item>
          <Button type="primary" htmlType="submit" loading={saving}>
            保存配置
          </Button>
        </Form.Item>
      </Form>
      
      <Card title="当前配置预览" size="small" style={{ marginTop: 24 }}>
        {Object.entries(config).map(([entityType, fields]) => (
          <div key={entityType} style={{ marginBottom: 16 }}>
            <h4>{entityType}</h4>
            <div>
              {fields.map((field: string, index: number) => (
                <Tag key={index} color="blue">{field}</Tag>
              ))}
            </div>
          </div>
        ))}
      </Card>
    </Card>
  );
};

export default BulkImportConfig;
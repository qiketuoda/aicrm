import React, { useState } from 'react';
import {
  Card,
  Button,
  Upload,
  Table,
  Alert,
  Space,
  Typography,
  Divider,
  Statistic,
  Row,
  Col,
  message,
  Radio,
  Progress,
  Descriptions,
} from 'antd';
import {
  DownloadOutlined,
  UploadOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  InfoCircleOutlined,
  CloudUploadOutlined,
} from '@ant-design/icons';
import type { UploadFile, UploadProps } from 'antd';
import apiClient from '@/services/api';

const { Title, Paragraph, Text } = Typography;

interface ImportResult {
  total: number;
  success: number;
  failed: number;
  errors: Array<{
    row: number;
    enterprise_user_id: string;
    reason: string;
  }>;
}

const EnterpriseIdentityImport: React.FC = () => {
  const [templateFormat, setTemplateFormat] = useState<'excel' | 'csv'>('excel');
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [fileList, setFileList] = useState<UploadFile[]>([]);

  // 下载导入模板
  const handleDownloadTemplate = async () => {
    try {
      const token = localStorage.getItem('access_token') || '';
      const response = await fetch(
        `/api/v1/crm/bulk-import/enterprise/template?format=${templateFormat}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const blob = await response.blob();
      const disposition = response.headers.get('Content-Disposition');
      let filename = `企业身份导入模板.${templateFormat === 'excel' ? 'xlsx' : 'csv'}`;
      if (disposition && disposition.indexOf('filename=') !== -1) {
        filename = decodeURIComponent(disposition.split('filename=')[1].replace(/"/g, ''));
      }

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      message.success('模板下载成功');
    } catch (error) {
      message.error(`模板下载失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  // 上传文件
  const handleUpload = async () => {
    if (fileList.length === 0) {
      message.warning('请先选择文件');
      return;
    }

    const file = fileList[0].originFileObj as File;
    if (!file) return;

    setImporting(true);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await apiClient.post<{ success: boolean; message: string; data: ImportResult }>(
        '/crm/bulk-import/enterprise/import',
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );

      setResult(response.data.data);
      setFileList([]);

      if (response.data.data.failed === 0) {
        message.success(`导入成功: 共 ${response.data.data.total} 行全部绑定成功`);
      } else {
        message.warning(
          `导入完成: 成功 ${response.data.data.success} 行, 失败 ${response.data.data.failed} 行`
        );
      }
    } catch (error: any) {
      const errMsg = error.response?.data?.detail || error.message || '导入失败';
      message.error(`导入失败: ${errMsg}`);
    } finally {
      setImporting(false);
    }
  };

  // 上传组件配置
  const uploadProps: UploadProps = {
    onRemove: () => {
      setFileList([]);
    },
    beforeUpload: (file) => {
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (!ext || !['csv', 'xlsx', 'xls'].includes(ext)) {
        message.error('请上传 CSV 或 Excel (.xlsx/.xls) 文件');
        return Upload.LIST_IGNORE;
      }
      setFileList([file as unknown as UploadFile]);
      return false; // 阻止自动上传
    },
    fileList,
    maxCount: 1,
    accept: '.csv,.xlsx,.xls',
  };

  // 错误详情表格列
  const errorColumns = [
    {
      title: '行号',
      dataIndex: 'row',
      key: 'row',
      width: 80,
    },
    {
      title: '企业用户ID',
      dataIndex: 'enterprise_user_id',
      key: 'enterprise_user_id',
      width: 200,
    },
    {
      title: '失败原因',
      dataIndex: 'reason',
      key: 'reason',
    },
  ];

  return (
    <div style={{ padding: 24 }}>
      <Card>
        <Title level={4}>
          <CloudUploadOutlined style={{ marginRight: 8 }} />
          TRAE / Workbuddy 企业身份导入
        </Title>
        <Paragraph type="secondary">
          将 TRAE 企业版或 Workbuddy(CodeBuddy) 企业版的用户身份批量导入到 CRM 系统。
          系统会根据导入的手机号（主匹配键）或邮箱自动匹配 CRM 用户并绑定企业身份。
        </Paragraph>
        <Alert
          message="匹配规则说明"
          description={
            <ul style={{ margin: 0, paddingLeft: 20 }}>
              <li>导入时，按 <Text strong>手机号</Text>（优先）或 <Text strong>邮箱</Text>（备用）查找 CRM 用户</li>
              <li>找到匹配的 CRM 用户后，自动绑定对应的企业身份（TRAE 或 Workbuddy）</li>
              <li>未找到匹配用户的行会记录为失败，不会影响已成功绑定的行</li>
              <li>需要先到 TRAE/Workbuddy 企业控制台导出用户列表，填入手机号后再上传</li>
            </ul>
          }
          type="info"
          showIcon
          style={{ marginBottom: 24 }}
        />

        <Divider orientation="left">第一步：下载导入模板</Divider>

        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Space>
            <Radio.Group
              value={templateFormat}
              onChange={(e) => setTemplateFormat(e.target.value)}
            >
              <Radio.Button value="excel">Excel 格式 (.xlsx)</Radio.Button>
              <Radio.Button value="csv">CSV 格式 (.csv)</Radio.Button>
            </Radio.Group>
            <Button
              type="primary"
              icon={<DownloadOutlined />}
              onClick={handleDownloadTemplate}
            >
              下载模板
            </Button>
          </Space>

          <Descriptions size="small" column={1} bordered>
            <Descriptions.Item label="企业平台">trae 或 codebuddy</Descriptions.Item>
            <Descriptions.Item label="企业用户ID">TRAE/Workbuddy 中的用户唯一标识</Descriptions.Item>
            <Descriptions.Item label="企业邮箱">TRAE/Workbuddy 中的用户邮箱（可选）</Descriptions.Item>
            <Descriptions.Item label="手机号">
              <Text strong style={{ color: '#1890ff' }}>CRM 用户手机号，国内默认主匹配键</Text>
            </Descriptions.Item>
            <Descriptions.Item label="邮箱">CRM 用户邮箱，手机号匹配不到时使用</Descriptions.Item>
          </Descriptions>
        </Space>

        <Divider orientation="left">第二步：上传导入文件</Divider>

        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Upload.Dragger {...uploadProps}>
            <p className="ant-upload-drag-icon">
              <UploadOutlined />
            </p>
            <p className="ant-upload-text">点击或拖拽文件到此区域上传</p>
            <p className="ant-upload-hint">
              支持 .csv、.xlsx、.xls 格式，文件内容需与模板列名一致
            </p>
          </Upload.Dragger>

          <Button
            type="primary"
            icon={<UploadOutlined />}
            onClick={handleUpload}
            loading={importing}
            disabled={fileList.length === 0}
            size="large"
          >
            {importing ? '导入中...' : '开始导入'}
          </Button>
        </Space>

        {/* 导入结果 */}
        {result && (
          <>
            <Divider orientation="left">导入结果</Divider>

            <Row gutter={24} style={{ marginBottom: 24 }}>
              <Col span={6}>
                <Card>
                  <Statistic
                    title="总行数"
                    value={result.total}
                    valueStyle={{ color: '#000' }}
                  />
                </Card>
              </Col>
              <Col span={6}>
                <Card>
                  <Statistic
                    title="成功"
                    value={result.success}
                    valueStyle={{ color: '#52c41a' }}
                    prefix={<CheckCircleOutlined />}
                  />
                </Card>
              </Col>
              <Col span={6}>
                <Card>
                  <Statistic
                    title="失败"
                    value={result.failed}
                    valueStyle={{ color: result.failed > 0 ? '#ff4d4f' : '#52c41a' }}
                    prefix={result.failed > 0 ? <CloseCircleOutlined /> : <CheckCircleOutlined />}
                  />
                </Card>
              </Col>
              <Col span={6}>
                <Card>
                  <Statistic
                    title="成功率"
                    value={result.total > 0 ? Math.round((result.success / result.total) * 100) : 0}
                    suffix="%"
                    valueStyle={{ color: result.failed > 0 ? '#faad14' : '#52c41a' }}
                  />
                </Card>
              </Col>
            </Row>

            {result.total > 0 && (
              <Progress
                percent={Math.round((result.success / result.total) * 100)}
                strokeColor={result.failed === 0 ? '#52c41a' : '#faad14'}
                format={() => `${result.success}/${result.total}`}
                style={{ marginBottom: 24 }}
              />
            )}

            {result.errors.length > 0 && (
              <>
                <Alert
                  message="导入失败详情"
                  description="以下行导入失败，请根据失败原因修正后重新导入"
                  type="warning"
                  showIcon
                  style={{ marginBottom: 16 }}
                />
                <Table
                  columns={errorColumns}
                  dataSource={result.errors.map((err, idx) => ({ ...err, key: idx }))}
                  pagination={{ pageSize: 10 }}
                  size="small"
                />
              </>
            )}

            {result.failed === 0 && result.total > 0 && (
              <Alert
                message="导入全部成功"
                description="所有企业用户身份已成功绑定到 CRM 用户，后续可通过 MCP 自动识别"
                type="success"
                showIcon
              />
            )}
          </>
        )}
      </Card>
    </div>
  );
};

export default EnterpriseIdentityImport;
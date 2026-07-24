// d:\官网\CRM系统\crmfrontend\src\components\common\BatchOperations.tsx
import React from 'react';
import { Button, Space, Modal, message } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';

interface BatchOperationsProps {
  selectedRowKeys: React.Key[];
  onBatchDelete: (ids: React.Key[]) => Promise<void>;
  entityType: string;
  entityName: string;
}

const BatchOperations = ({
  selectedRowKeys,
  onBatchDelete,
  entityName
}: BatchOperationsProps) => {
  const [loading, setLoading] = React.useState(false);

  const handleBatchDelete = async () => {
    if (selectedRowKeys.length === 0) {
      message.warning('请先选择要删除的项目');
      return;
    }

    Modal.confirm({
      title: `确认删除${entityName}`,
      content: `您确定要删除选中的 ${selectedRowKeys.length} 个${entityName}吗？此操作不可恢复。`,
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      async onOk() {
        setLoading(true);
        try {
          await onBatchDelete(selectedRowKeys);
          message.success(`成功删除了 ${selectedRowKeys.length} 个${entityName}`);
        } catch (error) {
          message.error(`删除${entityName}失败: ${(error as Error).message}`);
        } finally {
          setLoading(false);
        }
      }
    });
  };

  return (
    <Space size="middle">
      <Button
        type="primary"
        danger
        icon={<DeleteOutlined />}
        onClick={handleBatchDelete}
        disabled={selectedRowKeys.length === 0}
        loading={loading}
      >
        批量删除({selectedRowKeys.length})
      </Button>
    </Space>
  );
};

export default BatchOperations;
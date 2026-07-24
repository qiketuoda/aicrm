import React, { useState } from 'react';
import {
  Modal,
  Checkbox,
  Form,
  Button,
  message,
  Space
} from 'antd';
import {
  SaveOutlined,
  CloseOutlined
} from '@ant-design/icons';

interface AssociationSettingsModalProps {
  visible: boolean;
  onCancel: () => void;
  onOk: (settings: string[]) => void;
}

const AssociationSettingsModal: React.FC<AssociationSettingsModalProps> = ({
  visible,
  onCancel,
  onOk
}) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  // 默认显示的模块
  const defaultModules = [
    { key: 'contacts', label: '联系人' },
    { key: 'followups', label: '跟进记录' },
    { key: 'opportunities', label: '商机' },
    { key: 'contracts', label: '合同' },
    { key: 'orders', label: '订单' },
    { key: 'invoices', label: '发票' }
  ];

  const [checkedModules, setCheckedModules] = useState<string[]>(defaultModules.map(m => m.key));

  const handleOk = async () => {
    setLoading(true);
    try {
      // 模拟保存设置
      await new Promise(resolve => setTimeout(resolve, 500));
      onOk(checkedModules);
      message.success('设置保存成功');
    } catch (error) {
      message.error('保存设置失败');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckboxChange = (key: string, checked: boolean) => {
    if (checked) {
      setCheckedModules([...checkedModules, key]);
    } else {
      setCheckedModules(checkedModules.filter(module => module !== key));
    }
  };

  return (
    <Modal
      title="关联页面设置"
      visible={visible}
      onCancel={onCancel}
      footer={[
        <Button key="cancel" icon={<CloseOutlined />} onClick={onCancel}>
          取消
        </Button>,
        <Button 
          key="save" 
          type="primary" 
          icon={<SaveOutlined />} 
          loading={loading}
          onClick={handleOk}
        >
          保存
        </Button>
      ]}
      width={500}
    >
      <Form form={form} layout="vertical">
        <p>请选择在客户详情页中显示的关联模块：</p>
        <Form.Item>
          <Space direction="vertical" style={{ width: '100%' }}>
            {defaultModules.map(module => (
              <Checkbox
                key={module.key}
                checked={checkedModules.includes(module.key)}
                onChange={e => handleCheckboxChange(module.key, e.target.checked)}
              >
                {module.label}
              </Checkbox>
            ))}
          </Space>
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default AssociationSettingsModal;
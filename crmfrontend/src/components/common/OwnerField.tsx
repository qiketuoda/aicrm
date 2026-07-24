import React, { useEffect, useState } from 'react';
import { Form, Select, Spin, Typography } from 'antd';
import { useOwnerField } from '@/hooks/useOwnerField';
import apiClient from '@/services/api';
import { User } from '@/types';

interface OwnerFieldProps {
  name: string; // 字段名，如 'assignedTo'
  label?: string; // 字段标签，默认为 '归属人'
  mode?: 'hidden' | 'readonly' | 'editable'; // 显示模式
  value?: number; // 当前值
  onChange?: (value: number) => void; // 值变化回调
  required?: boolean; // 是否必填
  disabled?: boolean; // 是否禁用
  users?: User[]; // 可选用户列表，不提供则自动获取
  entityType?: string; // 实体类型，用于权限判断
}

const OwnerField: React.FC<OwnerFieldProps> = ({
  name,
  label = '归属人',
  mode,
  value,
  onChange,
  required = false,
  disabled = false,
  users: propUsers,
  entityType
}) => {
  const { getOwnerFieldMode, getDefaultOwnerId, canEditOwner, canSeeOwner } = useOwnerField();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const form = Form.useFormInstance();

  // 确定最终的显示模式
  const finalMode = mode || getOwnerFieldMode();

  // 即使字段隐藏，也设置默认值到表单
  useEffect(() => {
    if (form && finalMode === 'hidden' && !value) {
      const defaultOwnerId = getDefaultOwnerId();
      if (defaultOwnerId) {
        form.setFieldsValue({ [name]: defaultOwnerId });
      }
    }
  }, [form, name, value, finalMode]);

  // 如果字段应该隐藏，直接返回null
  if (finalMode === 'hidden' || !canSeeOwner()) {
    return null;
  }

  // 获取用户列表
  useEffect(() => {
    const fetchUsers = async () => {
      if (propUsers) {
        setUsers(propUsers);
        return;
      }

      setLoading(true);
      try {
        const response = await apiClient.get<User[]>('/crm/users');
        setUsers(response.data);
      } catch (error) {
        console.error('获取用户列表失败:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
  }, [propUsers]);

  // 设置默认值
  useEffect(() => {
    if (form && !value && finalMode === 'editable') {
      const defaultOwnerId = getDefaultOwnerId();
      if (defaultOwnerId) {
        form.setFieldsValue({ [name]: defaultOwnerId });
      }
    }
  }, [form, name, value, finalMode]);

  // 如果是只读模式
  if (finalMode === 'readonly') {
    const selectedUser = users.find(u => u.id === value);
    return (
      <Form.Item label={label} name={name}>
        <Typography.Text>{selectedUser?.username || '-'}</Typography.Text>
      </Form.Item>
    );
  }

  // 可编辑模式
  return (
    <Form.Item
      label={label}
      name={name}
      rules={required ? [{ required: true, message: `请选择${label}` }] : []}
    >
      <Select
        placeholder={`请选择${label}`}
        disabled={disabled || !canEditOwner()}
        loading={loading}
        onChange={onChange}
      >
        {users.map(user => (
          <Select.Option key={user.id} value={user.id}>
            {user.username}
          </Select.Option>
        ))}
      </Select>
    </Form.Item>
  );
};

export default OwnerField;
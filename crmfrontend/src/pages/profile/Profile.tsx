import React, { useState } from 'react';
import { Card, Button, Form, Input, message, Spin, Divider, Typography, Tag, Descriptions } from 'antd';
import { UserOutlined, MailOutlined, PhoneOutlined, IdcardOutlined } from '@ant-design/icons';
import { useAppSelector } from '@/hooks/redux';
import { useNavigate } from 'react-router-dom';
import apiClient from '@/services/api';

const { Title, Text } = Typography;

const Profile: React.FC = () => {
  const { user, loading } = useAppSelector(state => state.auth);
  const [isEditing, setIsEditing] = useState(false);
  const navigate = useNavigate();

  const onFinish = async (values: any) => {
    try {
      // 添加检查确保 user 不为空
      if (!user) {
        message.error('用户信息不存在');
        return;
      }
      // 根据用户类型调用不同的API接口更新用户信息
      if (user?.is_admin) {
        // 管理员用户使用 /admin/users/ 端点
        await apiClient.put(`/admin/users/${user.admin_user_id}`, values);
      } else {
        // 普通用户使用 /crm/users/ 端点
        await apiClient.put(`/crm/users/${user.user_id}`, values);
      }
      
      message.success('个人信息更新成功');
      setIsEditing(false);
    } catch (error: any) {
      message.error(error.message || '更新失败');
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Spin size="large" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex justify-center items-center h-64">
        <div>未找到用户信息</div>
      </div>
    );
  }

  return (
    <div className="p-4">
      <Card>
        <div className="flex justify-between items-center mb-6">
          <Title level={3}>个人资料</Title>
          <Button 
            type={isEditing ? "default" : "primary"} 
            onClick={() => setIsEditing(!isEditing)}
          >
            {isEditing ? '取消编辑' : '编辑资料'}
          </Button>
        </div>

        {isEditing ? (
          <Form
            name="profile"
            onFinish={onFinish}
            initialValues={{
              username: user.username,
              email: user.email,
              full_name: user.full_name,
              phone: user.phone,
            }}
            layout="vertical"
          >
            <Form.Item
              label="用户名"
              name="username"
              rules={[{ required: true, message: '请输入用户名!' }]}
            >
              <Input prefix={<UserOutlined />} />
            </Form.Item>

            <Form.Item
              label="姓名"
              name="full_name"
              rules={[{ required: true, message: '请输入姓名!' }]}
            >
              <Input prefix={<IdcardOutlined />} />
            </Form.Item>

            <Form.Item
              label="邮箱"
              name="email"
              rules={[
                { required: true, message: '请输入邮箱!' },
                { type: 'email', message: '请输入有效的邮箱地址!' }
              ]}
            >
              <Input prefix={<MailOutlined />} />
            </Form.Item>

            <Form.Item
              label="手机号"
              name="phone"
            >
              <Input prefix={<PhoneOutlined />} />
            </Form.Item>

            <Form.Item>
              <Button type="primary" htmlType="submit">
                保存
              </Button>
            </Form.Item>
          </Form>
        ) : (
          <>
            <Descriptions title="基本信息" column={1} bordered>
              <Descriptions.Item label="用户名">{user.username}</Descriptions.Item>
              <Descriptions.Item label="姓名">{user.full_name || '未设置'}</Descriptions.Item>
              <Descriptions.Item label="邮箱">{user.email || '未设置'}</Descriptions.Item>
              <Descriptions.Item label="手机号">{user.phone || '未设置'}</Descriptions.Item>
              <Descriptions.Item label="用户类型">
                {user.is_admin ? (
                  <Tag color="red">管理员</Tag>
                ) : (
                  <Tag color="blue">普通用户</Tag>
                )}
              </Descriptions.Item>
            </Descriptions>

            <Divider />

            <Descriptions title="企业身份绑定" column={1} bordered>
              <Descriptions.Item label="TRAE 企业版">
                {user.trae_enterprise_id ? (
                  <div>
                    <Tag color="green">已绑定</Tag>
                    <div style={{ marginTop: 8 }}>
                      <div><Text type="secondary">企业ID: </Text>{user.trae_enterprise_id}</div>
                      <div><Text type="secondary">绑定邮箱: </Text>{user.trae_enterprise_email || '未设置'}</div>
                    </div>
                  </div>
                ) : (
                  <Tag color="default">未绑定</Tag>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Workbuddy (CodeBuddy) 企业版">
                {user.codebuddy_enterprise_id ? (
                  <div>
                    <Tag color="green">已绑定</Tag>
                    <div style={{ marginTop: 8 }}>
                      <div><Text type="secondary">企业ID: </Text>{user.codebuddy_enterprise_id}</div>
                      <div><Text type="secondary">绑定邮箱: </Text>{user.codebuddy_enterprise_email || '未设置'}</div>
                    </div>
                  </div>
                ) : (
                  <Tag color="default">未绑定</Tag>
                )}
              </Descriptions.Item>
            </Descriptions>

            <Divider />

            <Descriptions title="账户信息" column={1} bordered>
              <Descriptions.Item label="账户ID">{user.id}</Descriptions.Item>
              <Descriptions.Item label="创建时间">
                {user.created_at ? new Date(user.created_at).toLocaleString() : '未知'}
              </Descriptions.Item>
              <Descriptions.Item label="最后更新">
                {user.updated_at ? new Date(user.updated_at).toLocaleString() : '未知'}
              </Descriptions.Item>
            </Descriptions>

            {user.is_admin && (
              <>
                <Divider />
                <Descriptions title="管理员信息" column={1} bordered>
                  <Descriptions.Item label="管理员ID">{user.id}</Descriptions.Item>
                  <Descriptions.Item label="部门">
                    {user.department ? user.department : '未分配'}
                  </Descriptions.Item>
                  <Descriptions.Item label="职位">{user.job_title || '未设置'}</Descriptions.Item>
                </Descriptions>
              </>
            )}

            <Divider />

            <div className="flex gap-4">
              <Button 
                type="primary" 
                onClick={() => navigate(user.is_admin ? '/admin/dashboard' : '/crm/dashboard')}
              >
                返回仪表板
              </Button>
              <Button 
                onClick={() => {
                  localStorage.removeItem('access_token');
                  window.location.href = '/login';
                }}
              >
                退出登录
              </Button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
};

export default Profile;
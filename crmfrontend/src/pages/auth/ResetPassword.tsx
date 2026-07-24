import React, { useState } from 'react';
import { Button, Form, Input, message, Card } from 'antd';
import { LockOutlined } from '@ant-design/icons';
import { useNavigate, useSearchParams } from 'react-router-dom';
import apiClient from '@/services/api';
import LoginLayout from '@/components/common/LoginLayout';

// const { Title } = Typography;

const ResetPassword: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const onFinish = async (values: any) => {
    if (values.newPassword !== values.confirmPassword) {
      message.error('两次输入的密码不一致');
      return;
    }

    setLoading(true);
    try {
      // 发送密码重置请求
      await apiClient.post('/auth/reset-password', {
        token: token,
        new_password: values.newPassword
      });
      
      setSuccess(true);
      message.success('密码重置成功');
    } catch (error: any) {
      message.error(error.message || '重置失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-100">
        <Card title="无效的重置链接" className="w-full max-w-md">
          <p className="mb-4">重置链接无效或已过期。</p>
          <Button type="primary" onClick={() => navigate('/auth/forgot-password')}>
            重新发送重置链接
          </Button>
        </Card>
      </div>
    );
  }

  if (success) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-100">
        <Card title="密码重置成功" className="w-full max-w-md">
          <p className="mb-4">您的密码已成功重置。</p>
          <Button type="primary" onClick={() => navigate('/login')}>
            前往登录
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <LoginLayout title="重置密码">
      <Form
        name="reset-password"
        onFinish={onFinish}
        layout="vertical"
      >
        <Form.Item
          name="newPassword"
          rules={[
            { required: true, message: '请输入新密码!' },
            { min: 6, message: '密码至少6位字符!' }
          ]}
        >
          <Input.Password
            prefix={<LockOutlined />}
            placeholder="新密码"
          />
        </Form.Item>
        
        <Form.Item
          name="confirmPassword"
          rules={[
            { required: true, message: '请确认新密码!' },
            { min: 6, message: '密码至少6位字符!' }
          ]}
        >
          <Input.Password
            prefix={<LockOutlined />}
            placeholder="确认新密码"
          />
        </Form.Item>
        
        <Form.Item>
          <Button 
            type="primary" 
            htmlType="submit" 
            loading={loading}
            className="w-full"
          >
            重置密码
          </Button>
        </Form.Item>
        
        <div className="text-center">
          <Button type="link" onClick={() => navigate('/login')}>
            返回登录
          </Button>
        </div>
      </Form>
    </LoginLayout>
  );
};

export default ResetPassword;



// import React, { useState } from 'react';
// import { Button, Form, Input, message, Card, Typography } from 'antd';
// import { LockOutlined } from '@ant-design/icons';
// import { useNavigate, useSearchParams } from 'react-router-dom';
// import apiClient from '@/services/api';

// const { Title } = Typography;

// const ResetPassword: React.FC = () => {
//   const [loading, setLoading] = useState(false);
//   const [success, setSuccess] = useState(false);
//   const navigate = useNavigate();
//   const [searchParams] = useSearchParams();
//   const token = searchParams.get('token');


//   const onFinish = async (values: any) => {
//     if (values.newPassword !== values.confirmPassword) {
//       message.error('两次输入的密码不一致');
//       return;
//     }

//     setLoading(true);
//     try {
//       // 发送密码重置请求
//       await apiClient.post('/auth/reset-password', {
//         token: token,
//         new_password: values.newPassword
//       });
      
//       setSuccess(true);
//       message.success('密码重置成功');
//     } catch (error: any) {
//       message.error(error.message || '重置失败，请稍后重试');
//     } finally {
//       setLoading(false);
//     }
//   };

//   if (!token) {
//     return (
//       <div className="flex items-center justify-center min-h-screen bg-gray-100">
//         <Card title="无效的重置链接" className="w-full max-w-md">
//           <p className="mb-4">重置链接无效或已过期。</p>
//           <Button type="primary" onClick={() => navigate('/auth/forgot-password')}>
//             重新发送重置链接
//           </Button>
//         </Card>
//       </div>
//     );
//   }

//   if (success) {
//     return (
//       <div className="flex items-center justify-center min-h-screen bg-gray-100">
//         <Card title="密码重置成功" className="w-full max-w-md">
//           <p className="mb-4">您的密码已成功重置。</p>
//           <Button type="primary" onClick={() => navigate('/login')}>
//             前往登录
//           </Button>
//         </Card>
//       </div>
//     );
//   }

//   return (
//     <div className="flex items-center justify-center min-h-screen bg-gray-100">
//       <div className="login-container">
//         <div className="login-left-panel">
//           <div className="text-center fade-in-staggered">
//             <h1 className="text-4xl font-bold mb-4">CRM系统</h1>
//             <p className="text-xl">客户关系管理，助力企业发展</p>
//             <hr className="my-4 border-white border-opacity-30" />
//             <p>一站式客户管理解决方案</p>
//           </div>
//         </div>
        
//         <div className="login-right-panel">
//           <div className="mb-6 text-center">
//             <Title level={2}>重置密码</Title>
//           </div>
          
//           <Form
//             name="reset-password"
//             onFinish={onFinish}
//             layout="vertical"
//           >
//             <Form.Item
//               name="newPassword"
//               rules={[
//                 { required: true, message: '请输入新密码!' },
//                 { min: 6, message: '密码至少6位字符!' }
//               ]}
//             >
//               <Input.Password
//                 prefix={<LockOutlined />}
//                 placeholder="新密码"
//               />
//             </Form.Item>
            
//             <Form.Item
//               name="confirmPassword"
//               rules={[
//                 { required: true, message: '请确认新密码!' },
//                 { min: 6, message: '密码至少6位字符!' }
//               ]}
//             >
//               <Input.Password
//                 prefix={<LockOutlined />}
//                 placeholder="确认新密码"
//               />
//             </Form.Item>
            
//             <Form.Item>
//               <Button 
//                 type="primary" 
//                 htmlType="submit" 
//                 loading={loading}
//                 className="w-full"
//               >
//                 重置密码
//               </Button>
//             </Form.Item>
            
//             <div className="text-center">
//               <Button type="link" onClick={() => navigate('/login')}>
//                 返回登录
//               </Button>
//             </div>
//           </Form>
//         </div>
//       </div>
      
//       <style>{`
//         .login-container {
//           display: flex;
//           width: 100%;
//           max-width: 900px;
//           height: 500px;
//           background: white;
//           border-radius: 10px;
//           box-shadow: 0 0 20px rgba(0, 0, 0, 0.1);
//           overflow: hidden;
//         }
        
//         .login-left-panel {
//           flex: 1;
//           background: linear-gradient(135deg, #1890ff, #096dd9);
//           color: white;
//           display: flex;
//           flex-direction: column;
//           justify-content: center;
//           padding: 2rem;
//         }
        
//         .login-right-panel {
//           flex: 1;
//           padding: 2rem;
//           display: flex;
//           flex-direction: column;
//           justify-content: center;
//         }
        
//         @media (max-width: 768px) {
//           .login-container {
//             flex-direction: column;
//             height: auto;
//           }
          
//           .login-left-panel {
//             padding: 1rem;
//           }
//         }
//       `}</style>
//     </div>
//   );
// };

// export default ResetPassword;
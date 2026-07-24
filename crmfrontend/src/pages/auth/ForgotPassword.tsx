import React, { useState } from 'react';
import { Button, Form, Input, message } from 'antd';
import { MailOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import apiClient from '@/services/api';
// import config from '@/utils/config';
import LoginLayout from '@/components/common/LoginLayout';

// const { Title } = Typography;

const ForgotPassword: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();

  const onFinish = async (values: any) => {
    setLoading(true);
    try {
      // 发送密码重置请求
      await apiClient.post('/auth/forgot-password', {
        email: values.email
      });
      
      setSuccess(true);
      message.success('密码重置邮件已发送，请检查您的邮箱');
    } catch (error: any) {
      message.error(error.message || '发送失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <LoginLayout title="找回密码">
      {success ? (
        <div className="text-center">
          <p className="mb-4">密码重置链接已发送到您的邮箱，请查收。</p>
          <Button type="primary" onClick={() => navigate('/login')}>
            返回登录
          </Button>
        </div>
      ) : (
        <Form
          name="forgot-password"
          onFinish={onFinish}
          layout="vertical"
        >
          <Form.Item
            name="email"
            rules={[
              { required: true, message: '请输入邮箱地址!' },
              { type: 'email', message: '请输入有效的邮箱地址!' }
            ]}
          >
            <Input
              prefix={<MailOutlined />}
              placeholder="请输入注册时使用的邮箱"
            />
          </Form.Item>
          
          <Form.Item>
            <Button 
              type="primary" 
              htmlType="submit" 
              loading={loading}
              className="w-full"
            >
              发送重置链接
            </Button>
          </Form.Item>
          
          <div className="text-center">
            <Button type="link" onClick={() => navigate('/login')}>
              返回登录
            </Button>
          </div>
        </Form>
      )}
    </LoginLayout>
  );
};

export default ForgotPassword;





// import React, { useState } from 'react';
// import { Button, Form, Input, message, Typography } from 'antd';
// import { MailOutlined } from '@ant-design/icons';
// import { useNavigate } from 'react-router-dom';
// import apiClient from '@/services/api';
// import config from '@/utils/config';

// const { Title } = Typography;

// const ForgotPassword: React.FC = () => {
//   const [loading, setLoading] = useState(false);
//   const [success, setSuccess] = useState(false);
//   const navigate = useNavigate();

//   const onFinish = async (values: any) => {
//     setLoading(true);
//     try {
//       // 发送密码重置请求
//       await apiClient.post('/auth/forgot-password', {
//         email: values.email
//       });
      
//       setSuccess(true);
//       message.success('密码重置邮件已发送，请检查您的邮箱');
//     } catch (error: any) {
//       message.error(error.message || '发送失败，请稍后重试');
//     } finally {
//       setLoading(false);
//     }
//   };

//   return (
//     <div className="flex items-center justify-center min-h-screen bg-gray-100">
//       <div className="login-container">
//         <div className="login-card">
//           <div className="login-left-panel">
//             <div className="text-center fade-in-staggered">
//               <h1 className="text-4xl font-bold mb-4">{config.appName}</h1>
//               <p className="text-xl">客户关系管理，助力企业发展</p>
//               <hr className="my-4 border-white border-opacity-30" />
//               <p>一站式客户管理解决方案</p>
//             </div>
//           </div>
          
//           <div className="login-right-panel">
//             <div className="mb-6 text-center">
//               <Title level={2}>找回密码</Title>
//             </div>
            
//             {success ? (
//               <div className="text-center">
//                 <p className="mb-4">密码重置链接已发送到您的邮箱，请查收。</p>
//                 <Button type="primary" onClick={() => navigate('/login')}>
//                   返回登录
//                 </Button>
//               </div>
//             ) : (
//               <Form
//                 name="forgot-password"
//                 onFinish={onFinish}
//                 layout="vertical"
//               >
//                 <Form.Item
//                   name="email"
//                   rules={[
//                     { required: true, message: '请输入邮箱地址!' },
//                     { type: 'email', message: '请输入有效的邮箱地址!' }
//                   ]}
//                 >
//                   <Input
//                     prefix={<MailOutlined />}
//                     placeholder="请输入注册时使用的邮箱"
//                   />
//                 </Form.Item>
                
//                 <Form.Item>
//                   <Button 
//                     type="primary" 
//                     htmlType="submit" 
//                     loading={loading}
//                     className="w-full"
//                   >
//                     发送重置链接
//                   </Button>
//                 </Form.Item>
                
//                 <div className="text-center">
//                   <Button type="link" onClick={() => navigate('/login')}>
//                     返回登录
//                   </Button>
//                 </div>
//               </Form>
//             )}
//           </div>
//         </div>
        
//         <style>{`
//           .login-container {
//             display: flex;
//             width: 100%;
//             max-width: 900px;
//             height: 500px;
//             background: white;
//             border-radius: 10px;
//             box-shadow: 0 0 20px rgba(0, 0, 0, 0.1);
//             overflow: hidden;
//           }
          
//           .login-left-panel {
//             flex: 1;
//             background: linear-gradient(135deg, #1890ff, #096dd9);
//             color: white;
//             display: flex;
//             flex-direction: column;
//             justify-content: center;
//             padding: 2rem;
//           }
          
//           .login-right-panel {
//             flex: 1;
//             padding: 2rem;
//             display: flex;
//             flex-direction: column;
//             justify-content: center;
//           }
          
//           @media (max-width: 768px) {
//             .login-container {
//               flex-direction: column;
//               height: auto;
//             }
            
//             .login-left-panel {
//               padding: 1rem;
//             }
//           }
//         `}</style>
//       </div>
//     </div>
//   );
// };

// export default ForgotPassword;
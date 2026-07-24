import React, { useState, useEffect } from 'react';
import { Button, Form, Input, message, Checkbox, Spin, Modal } from 'antd';
import { UserOutlined, LockOutlined, WechatOutlined, DingdingOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/hooks/redux';
import { login } from '@/store/slices/authSlice';
import config from '@/utils/config';
import apiClient from '@/services/api';
import LoginLayout from '@/components/common/LoginLayout';
import { PageTransitionProvider } from '@/components/common/PageTransition';



const Login: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [wechatModalVisible, setWechatModalVisible] = useState(false);
  const [dingtalkModalVisible, setDingtalkModalVisible] = useState(false);
  const [qrLoading, setQrLoading] = useState(false);
  const [wechatQRUrl, setWechatQRUrl] = useState('');
  const [dingtalkQRUrl, setDingtalkQRUrl] = useState('');
  const [wechatError, setWechatError] = useState<string | null>(null);
  const [dingtalkError, setDingtalkError] = useState<string | null>(null);
  const [qrContainerId] = useState('wechat-qrcode-container');
  const [pageVisible, setPageVisible] = useState(false); // 控制页面可见性以实现动画
  
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { isAuthenticated, user, loading: authLoading } = useAppSelector(state => state.auth);

  // 页面加载时检查是否已经登录
  useEffect(() => {
    if (isAuthenticated && user) {
      // 根据用户类型重定向到相应仪表板
      if (user.is_admin) {
        navigate('/admin/dashboard');
      } else {
        navigate('/crm/dashboard');
      }
    }
  }, [isAuthenticated, user, navigate]);

  // 控制页面动画显示
  useEffect(() => {
    const timer = setTimeout(() => {
      setPageVisible(true);
    }, 10); // 减少延迟时间以获得更快的响应
    
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    // 只有在使用 JS-SDK 模式时才加载企业微信 JS-SDK
    if (config.enableWechatWorkLogin && config.wechatWorkLoginMode === 'js-sdk') {
      // 动态加载企业微信JS-SDK
      const script = document.createElement('script');
      script.src = 'https://rescdn.qqmail.com/node/ww/wwopenmng/js/sso/wwLogin-1.0.0.js';
      script.async = true;
      script.onload = () => {
        console.log('企业微信JS-SDK加载完成');
      };
      script.onerror = () => {
        console.log('企业微信JS-SDK加载失败');
      };
      document.body.appendChild(script);

      return () => {
        if (document.body.contains(script)) {
          document.body.removeChild(script);
        }
      };
    }
  }, []);

  const onFinish = async (values: any) => {
    setLoading(true);
    try {
      const result = await dispatch(login({
        username: values.username,
        password: values.password
      })).unwrap();
      
      // 处理"记住我"功能
      if (values.remember) {
        // 设置较长时间的本地存储（30天）
        const expireDate = new Date();
        expireDate.setTime(expireDate.getTime() + (30 * 24 * 60 * 60 * 1000));
        // Cookie模式下不需要手动设置cookie，由后端处理
        if (config.authMethod !== 'cookie') {
          document.cookie = `access_token=${result.token}; expires=${expireDate.toUTCString()}; path=/`;
        }
      } else {
        // 仅会话期间有效
        // Cookie模式下不需要手动设置cookie，由后端处理
        if (config.authMethod !== 'cookie') {
          document.cookie = `access_token=${result.token}; path=/`;
        }
      }
      
      // 设置重定向状态
      setRedirecting(true);

      // 根据用户类型重定向到相应仪表板
      setTimeout(() => {
        if (result.user.is_admin) {
          navigate('/admin/dashboard');
        } else {
          navigate('/crm/dashboard');
        }
        message.success('登录成功');
      }, 800);
      
    } catch (error: any) {
      message.error(error.message || '登录失败');
    } finally {
      if (!redirecting) {
        setLoading(false);
      }
    }
  };

  const showWechatQRModal = async () => {
    setQrLoading(true);
    setWechatModalVisible(true);
    setWechatError(null);
    
    try {
      // 根据配置选择不同的企业微信登录方式
      if (config.wechatWorkLoginMode === 'js-sdk') {
        // 使用 JS-SDK 方式需要从后端获取配置参数
        const response = await apiClient.get(`${config.apiBaseUrl}/auth/wechat/js-config`);
        const configData = response.data;
        
        // 确保模态框已打开且DOM元素已创建后再初始化JS-SDK
        setTimeout(() => {
          const container = document.getElementById(qrContainerId);
          if (container) {
            container.innerHTML = ''; // 清空容器内容
            
            // 检查WwLogin是否可用
            if (typeof (window as any).WwLogin !== 'undefined') {
              // 使用JS-SDK生成二维码
              new (window as any).WwLogin({
                "id": qrContainerId,
                "appid": configData.appid,
                "agentid": configData.agentid,
                "redirect_uri": encodeURIComponent(configData.redirect_uri),
                "state": configData.state,
                "href": ""
              });
            } else {
              // 如果JS-SDK不可用，回退到iframe方式
              apiClient.get(`${config.apiBaseUrl}/auth/wechat/qrconnect-url`)
                .then(response => {
                  setWechatQRUrl(response.data.qrconnect_url);
                  setQrLoading(false);
                })
                .catch(error => {
                  console.error('获取二维码失败:', error);
                  setWechatError('获取二维码失败，请稍后重试');
                  setQrLoading(false);
                });
            }
          } else {
            // 如果找不到容器元素，也回退到iframe方式
            apiClient.get(`${config.apiBaseUrl}/auth/wechat/qrconnect-url`)
              .then(response => {
                setWechatQRUrl(response.data.qrconnect_url);
                setQrLoading(false);
              })
              .catch(error => {
                console.error('获取二维码失败:', error);
                setWechatError('获取二维码失败，请稍后重试');
                setQrLoading(false);
              });
          }
        }, 500); // 增加延迟确保DOM元素已创建
      } else {
        // 使用 iframe 方式（默认）
        const response = await apiClient.get(`${config.apiBaseUrl}/auth/wechat/qrconnect-url`);
        const data = response.data;
        setWechatQRUrl(data.qrconnect_url);
        setQrLoading(false);
      }
    } catch (error: any) {
      console.error('获取企业微信登录信息失败:', error);
      setWechatError('获取企业微信登录信息失败: ' + (error.message || '未知错误'));
      setQrLoading(false);
    }
  };

  const showDingtalkQRModal = async () => {
    setQrLoading(true);
    setDingtalkModalVisible(true);
    setDingtalkError(null);
    
    try {
      const response = await apiClient.get(`${config.apiBaseUrl}/auth/dingtalk/login-url`);
      const data = response.data;
      setDingtalkQRUrl(data.qrconnect_url);
      setQrLoading(false);
    } catch (error: any) {
      console.error('获取钉钉登录信息失败:', error);
      setDingtalkError('获取钉钉登录信息失败: ' + (error.message || '未知错误'));
      setQrLoading(false);
    }
  };

  const handleWechatCancel = () => {
    setWechatModalVisible(false);
    setWechatQRUrl('');
    setWechatError(null);
  };

  const handleDingtalkCancel = () => {
    setDingtalkModalVisible(false);
    setDingtalkQRUrl('');
    setDingtalkError(null);
  };

  return (
    <PageTransitionProvider transitionClass="page-fade" timeout={600}>
      <LoginLayout title="登录">
        <div 
          style={{
            opacity: pageVisible ? 1 : 0,
            transform: pageVisible ? 'translateY(0)' : 'translateY(15px)',
            transition: 'opacity 500ms cubic-bezier(0.25, 0.8, 0.25, 1), transform 500ms cubic-bezier(0.25, 0.8, 0.25, 1)',
            width: '100%',
            willChange: 'opacity, transform' // 提示浏览器这些属性将要发生变化，有助于性能优化
          }}
        >
          {redirecting ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 256 }}>
              <Spin size="large" />
              <div style={{ color: '#666', marginTop: 16 }}>登录成功，正在跳转...</div>
            </div>
          ) : authLoading ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 256 }}>
              <Spin size="large" />
              <div style={{ color: '#666', marginTop: 16 }}>正在验证登录状态...</div>
            </div>
          ) : (
            <Form 
              name="normal_login"
              initialValues={{ remember: false }}
              onFinish={onFinish}
              style={{ width: '100%', maxWidth: 'none', margin: '0 auto' }}
            >
              <Form.Item
                name="username"
                rules={[{ required: true, message: '请输入用户名!' }]}
              >
                <Input 
                  prefix={<UserOutlined />} 
                  placeholder="用户名" 
                  style={{ width: '100%' }}
                />
              </Form.Item>
              
              <Form.Item
                name="password"
                rules={[{ required: true, message: '请输入密码!' }]}
              >
                <Input
                  prefix={<LockOutlined />}
                  type="password"
                  placeholder="密码"
                  style={{ width: '100%' }}
                />
              </Form.Item>
              
              <Form.Item name="remember" valuePropName="checked">
                <Checkbox>
                  记住我
                </Checkbox>
              </Form.Item>
              
              <Form.Item>
                <Button 
                  type="primary" 
                  htmlType="submit" 
                  loading={loading}
                  style={{ width: '100%' }}
                >
                  {loading ? '登录中...' : '登录'}
                </Button>
              </Form.Item>

              {/* 添加忘记密码链接 */}
              <div style={{ textAlign: 'center', marginTop: 12 }}>
                <Button 
                  type="link" 
                  onClick={() => navigate('/auth/forgot-password')}
                  style={{ padding: 0 }}
                >
                  忘记密码？
                </Button>
              </div>
              
              {/* 第三方登录 */}
              {(config.enableWechatWorkLogin || config.enableDingtalkLogin) && (
                <div style={{ marginTop: 16 }}>
                  <div>
                    <div style={{ position: 'relative', margin: '16px 0' }}>
                      <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: 1, backgroundColor: '#d9d9d9' }}></div>
                      <div style={{ position: 'relative', textAlign: 'center' }}>
                        <span style={{ padding: '0 8px', backgroundColor: '#fff', color: '#999', fontSize: 14 }}>
                          或使用第三方账号登录
                        </span>
                      </div>
                    </div>
                    
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {config.enableWechatWorkLogin && (
                        <Form.Item>
                          <Button
                            type="default"
                            onClick={showWechatQRModal}
                            block
                            style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#198754', borderColor: '#198754' }}
                          >
                            <WechatOutlined style={{ marginRight: 8 }} />
                            企业微信登录
                          </Button>
                        </Form.Item>
                      )}
                      
                      {config.enableDingtalkLogin && (
                        <Form.Item>
                          <Button
                            type="default"
                            onClick={showDingtalkQRModal}
                            block
                            style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0d6efd', borderColor: '#0d6efd' }}
                          >
                            <DingdingOutlined style={{ marginRight: 8 }} />
                            钉钉登录
                          </Button>
                        </Form.Item>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </Form>
          )}
        </div>
        
        <Modal
          open={wechatModalVisible}
          onCancel={handleWechatCancel}
          title="企业微信登录"
          footer={null}
          
        >
          <div style={{ marginTop: 8 }}>
            {qrLoading ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 256 }}>
                <Spin />
              </div>
            ) : wechatError ? (
              <div style={{ textAlign: 'center', padding: '32px 0' }}>
                <div style={{ color: '#ff4d4f', marginBottom: 16 }}>{wechatError}</div>
                <Button onClick={showWechatQRModal}>重新获取二维码</Button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div id={qrContainerId} style={{ marginBottom: 16, backgroundColor: '#fff', padding: 16, borderRadius: 4 }}>
                  {wechatQRUrl && (
                    <iframe 
                      src={wechatQRUrl} 
                      width="300" 
                      height="300" 
                      frameBorder="0"
                    ></iframe>
                  )}
                </div>
                <p style={{ fontSize: 14, color: '#999', textAlign: 'center' }}>
                  请使用企业微信扫描二维码登录
                </p>
                <p style={{ fontSize: 12, color: '#ccc', textAlign: 'center', marginTop: 8 }}>
                  二维码有效期为5分钟
                </p>
              </div>
            )}
          </div>
        </Modal>
        
        <Modal
          open={dingtalkModalVisible}
          onCancel={handleDingtalkCancel}
          title="钉钉登录"
          footer={null}
        >
          <div style={{ marginTop: 8 }}>
            {qrLoading ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 256 }}>
                <Spin />
              </div>
            ) : dingtalkError ? (
              <div style={{ textAlign: 'center', padding: '32px 0' }}>
                <div style={{ color: '#ff4d4f', marginBottom: 16 }}>{dingtalkError}</div>
                <Button onClick={showDingtalkQRModal}>重新获取二维码</Button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div style={{ marginBottom: 16, backgroundColor: '#fff', padding: 16, borderRadius: 4 }}>
                  {dingtalkQRUrl && (
                    <iframe 
                      src={dingtalkQRUrl} 
                      width="300" 
                      height="300" 
                      frameBorder="0"
                    ></iframe>
                  )}
                </div>
                <p style={{ fontSize: 14, color: '#999', textAlign: 'center' }}>
                  请使用钉钉扫描二维码登录
                </p>
                <p style={{ fontSize: 12, color: '#ccc', textAlign: 'center', marginTop: 8 }}>
                  二维码有效期为5分钟
                </p>
              </div>
            )}
          </div>
        </Modal>
        
        <style>{`
          .btn-outline-success {
            color: #198754;
            border-color: #198754;
          }
          
          .btn-outline-success:hover {
            background-color: #f8fff9;
            border-color: #198754;
          }
          
          .btn-outline-primary {
            color: #0d6efd;
            border-color: #0d6efd;
          }
          
          .btn-outline-primary:hover {
            background-color: #f0f8ff;
            border-color: #0d6efd;
          }
          
          .page-loader {
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: #f8f9fa;
            display: flex;
            justify-content: center;
            align-items: center;
            z-index: 9999;
            transition: opacity 0.5s ease, visibility 0.5s ease;
          }
          
          .page-loader.fade-out {
            opacity: 0;
            visibility: hidden;
          }
          
          .spinner {
            width: 50px;
            height: 50px;
            border: 5px solid rgba(0, 123, 255, 0.3);
            border-top: 5px solid #007bff;
            border-radius: 50%;
            animation: spin 1s linear infinite;
          }
          
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </LoginLayout>
    </PageTransitionProvider>
  );
};

export default Login;













// import React, { useState, useEffect } from 'react';
// import { Button, Form, Input, message, Checkbox, Spin, Modal } from 'antd';
// import { UserOutlined, LockOutlined, WechatOutlined, DingdingOutlined } from '@ant-design/icons';
// import { useNavigate } from 'react-router-dom';
// import { useAppDispatch, useAppSelector } from '@/hooks/redux';
// import { login } from '@/store/slices/authSlice';
// import config from '@/utils/config';
// import apiClient from '@/services/api';
// import LoginLayout from '@/components/common/LoginLayout';
// import { PageTransitionProvider } from '@/components/common/PageTransition';

// const Login: React.FC = () => {
//   const [loading, setLoading] = useState(false);
//   const [redirecting, setRedirecting] = useState(false);
//   const [wechatModalVisible, setWechatModalVisible] = useState(false);
//   const [dingtalkModalVisible, setDingtalkModalVisible] = useState(false);
//   const [qrLoading, setQrLoading] = useState(false);
//   const [wechatQRUrl, setWechatQRUrl] = useState('');
//   const [dingtalkQRUrl, setDingtalkQRUrl] = useState('');
//   const [wechatError, setWechatError] = useState<string | null>(null);
//   const [dingtalkError, setDingtalkError] = useState<string | null>(null);
//   const [qrContainerId] = useState('wechat-qrcode-container');
//   const [pageVisible, setPageVisible] = useState(false); // 控制页面可见性以实现动画
  
//   const dispatch = useAppDispatch();
//   const navigate = useNavigate();
//   const { isAuthenticated, user, loading: authLoading } = useAppSelector(state => state.auth);

//   // 页面加载时检查是否已经登录
//   useEffect(() => {
//     if (isAuthenticated && user) {
//       // 根据用户类型重定向到相应仪表板
//       if (user.is_admin) {
//         navigate('/admin/dashboard');
//       } else {
//         navigate('/crm/dashboard');
//       }
//     }
//   }, [isAuthenticated, user, navigate]);

//   // 控制页面动画显示
//   useEffect(() => {
//     const timer = setTimeout(() => {
//       setPageVisible(true);
//     }, 50);
    
//     return () => clearTimeout(timer);
//   }, []);

//   useEffect(() => {
//     // 只有在使用 JS-SDK 模式时才加载企业微信 JS-SDK
//     if (config.enableWechatWorkLogin && config.wechatWorkLoginMode === 'js-sdk') {
//       // 动态加载企业微信JS-SDK
//       const script = document.createElement('script');
//       script.src = 'https://rescdn.qqmail.com/node/ww/wwopenmng/js/sso/wwLogin-1.0.0.js';
//       script.async = true;
//       script.onload = () => {
//         console.log('企业微信JS-SDK加载完成');
//       };
//       script.onerror = () => {
//         console.log('企业微信JS-SDK加载失败');
//       };
//       document.body.appendChild(script);

//       return () => {
//         if (document.body.contains(script)) {
//           document.body.removeChild(script);
//         }
//       };
//     }
//   }, []);

//   const onFinish = async (values: any) => {
//     setLoading(true);
//     try {
//       const result = await dispatch(login({
//         username: values.username,
//         password: values.password
//       })).unwrap();
      
//       // 处理"记住我"功能
//       if (values.remember) {
//         // 设置较长时间的本地存储（30天）
//         const expireDate = new Date();
//         expireDate.setTime(expireDate.getTime() + (30 * 24 * 60 * 60 * 1000));
//         document.cookie = `access_token=${result.token}; expires=${expireDate.toUTCString()}; path=/`;
//       } else {
//         // 仅会话期间有效
//         document.cookie = `access_token=${result.token}; path=/`;
//       }
      
//       // 重要：将token保存到localStorage，以便API客户端可以访问
//       localStorage.setItem('access_token', result.token);
      
//       // 设置重定向状态
//       setRedirecting(true);

//       // 根据用户类型重定向到相应仪表板
//       setTimeout(() => {
//         if (result.user.is_admin) {
//           navigate('/admin/dashboard');
//         } else {
//           navigate('/crm/dashboard');
//         }
//         message.success('登录成功');
//       }, 800);
      
//     } catch (error: any) {
//       message.error(error.message || '登录失败');
//     } finally {
//       if (!redirecting) {
//         setLoading(false);
//       }
//     }
//   };

//   const showWechatQRModal = async () => {
//     setQrLoading(true);
//     setWechatModalVisible(true);
//     setWechatError(null);
    
//     try {
//       // 根据配置选择不同的企业微信登录方式
//       if (config.wechatWorkLoginMode === 'js-sdk') {
//         // 使用 JS-SDK 方式需要从后端获取配置参数
//         const response = await apiClient.get(`${config.apiBaseUrl}/auth/wechat/js-config`);
//         const configData = response.data;
        
//         // 等待一小段时间确保DOM已更新并且脚本已加载
//         setTimeout(() => {
//           const container = document.getElementById(qrContainerId);
//           if (container) {
//             container.innerHTML = ''; // 清空容器内容
//           }
          
//           // 检查WwLogin是否可用
//           if (typeof (window as any).WwLogin !== 'undefined') {
//             // 使用JS-SDK生成二维码
//             new (window as any).WwLogin({
//               "id": qrContainerId,
//               "appid": configData.appid,
//               "agentid": configData.agentid,
//               "redirect_uri": encodeURIComponent(configData.redirect_uri),
//               "state": configData.state,
//               "href": ""
//             });
//           } else {
//             // 如果JS-SDK不可用，回退到iframe方式
//             apiClient.get(`${config.apiBaseUrl}/auth/wechat/qrconnect-url`)
//               .then(response => {
//                 setWechatQRUrl(response.data.qrconnect_url);
//                 setQrLoading(false);
//               })
//               .catch(error => {
//                 console.error('获取二维码失败:', error);
//                 setWechatError('获取二维码失败，请稍后重试');
//                 setQrLoading(false);
//               });
//           }
//         }, 500);
//       } else {
//         // 使用 iframe 方式（默认）
//         const response = await apiClient.get(`${config.apiBaseUrl}/auth/wechat/qrconnect-url`);
//         const data = response.data;
//         setWechatQRUrl(data.qrconnect_url);
//         setQrLoading(false);
//       }
//     } catch (error: any) {
//       console.error('获取企业微信登录信息失败:', error);
//       setWechatError('获取企业微信登录信息失败: ' + (error.message || '未知错误'));
//       setQrLoading(false);
//     }
//   };

//   const showDingtalkQRModal = async () => {
//     setQrLoading(true);
//     setDingtalkModalVisible(true);
//     setDingtalkError(null);
    
//     try {
//       const response = await apiClient.get(`${config.apiBaseUrl}/auth/dingtalk/login-url`);
//       const data = response.data;
//       setDingtalkQRUrl(data.qrconnect_url);
//       setQrLoading(false);
//     } catch (error: any) {
//       console.error('获取钉钉登录信息失败:', error);
//       setDingtalkError('获取钉钉登录信息失败: ' + (error.message || '未知错误'));
//       setQrLoading(false);
//     }
//   };

//   const handleWechatCancel = () => {
//     setWechatModalVisible(false);
//     setWechatQRUrl('');
//     setWechatError(null);
//   };

//   const handleDingtalkCancel = () => {
//     setDingtalkModalVisible(false);
//     setDingtalkQRUrl('');
//     setDingtalkError(null);
//   };

//   return (
//     <PageTransitionProvider transitionClass="page-fade" timeout={600}>
//       <LoginLayout title="登录">
//         <div 
//           style={{
//             opacity: pageVisible ? 1 : 0,
//             transform: pageVisible ? 'translateY(0)' : 'translateY(20px)',
//             transition: 'opacity 600ms cubic-bezier(0.25, 0.8, 0.25, 1), transform 600ms cubic-bezier(0.25, 0.8, 0.25, 1)',
//             width: '100%'
//           }}
//         >
//           {redirecting ? (
//             <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 256 }}>
//               <Spin size="large" />
//               <div style={{ color: '#666', marginTop: 16 }}>登录成功，正在跳转...</div>
//             </div>
//           ) : authLoading ? (
//             <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 256 }}>
//               <Spin size="large" />
//               <div style={{ color: '#666', marginTop: 16 }}>正在验证登录状态...</div>
//             </div>
//           ) : (
//             <Form 
//               name="normal_login"
//               initialValues={{ remember: false }}
//               onFinish={onFinish}
//               style={{ width: '100%', maxWidth: 'none', margin: '0 auto' }}
//             >
//               <Form.Item
//                 name="username"
//                 rules={[{ required: true, message: '请输入用户名!' }]}
//               >
//                 <Input 
//                   prefix={<UserOutlined />} 
//                   placeholder="用户名" 
//                   style={{ width: '100%' }}
//                 />
//               </Form.Item>
              
//               <Form.Item
//                 name="password"
//                 rules={[{ required: true, message: '请输入密码!' }]}
//               >
//                 <Input
//                   prefix={<LockOutlined />}
//                   type="password"
//                   placeholder="密码"
//                   style={{ width: '100%' }}
//                 />
//               </Form.Item>
              
//               <Form.Item name="remember" valuePropName="checked">
//                 <Checkbox>
//                   记住我
//                 </Checkbox>
//               </Form.Item>
              
//               <Form.Item>
//                 <Button 
//                   type="primary" 
//                   htmlType="submit" 
//                   loading={loading}
//                   style={{ width: '100%' }}
//                 >
//                   {loading ? '登录中...' : '登录'}
//                 </Button>
//               </Form.Item>

//               {/* 添加忘记密码链接 */}
//               <div style={{ textAlign: 'center', marginTop: 12 }}>
//                 <Button 
//                   type="link" 
//                   onClick={() => navigate('/auth/forgot-password')}
//                   style={{ padding: 0 }}
//                 >
//                   忘记密码？
//                 </Button>
//               </div>
              
//               {/* 第三方登录 */}
//               {(config.enableWechatWorkLogin || config.enableDingtalkLogin) && (
//                 <div style={{ marginTop: 16 }}>
//                   <div>
//                     <div style={{ position: 'relative', margin: '16px 0' }}>
//                       <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: 1, backgroundColor: '#d9d9d9' }}></div>
//                       <div style={{ position: 'relative', textAlign: 'center' }}>
//                         <span style={{ padding: '0 8px', backgroundColor: '#fff', color: '#999', fontSize: 14 }}>
//                           或使用第三方账号登录
//                         </span>
//                       </div>
//                     </div>
                    
//                     <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
//                       {config.enableWechatWorkLogin && (
//                         <Form.Item>
//                           <Button
//                             type="default"
//                             onClick={showWechatQRModal}
//                             block
//                             style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#198754', borderColor: '#198754' }}
//                           >
//                             <WechatOutlined style={{ marginRight: 8 }} />
//                             企业微信登录
//                           </Button>
//                         </Form.Item>
//                       )}
                      
//                       {config.enableDingtalkLogin && (
//                         <Form.Item>
//                           <Button
//                             type="default"
//                             onClick={showDingtalkQRModal}
//                             block
//                             style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0d6efd', borderColor: '#0d6efd' }}
//                           >
//                             <DingdingOutlined style={{ marginRight: 8 }} />
//                             钉钉登录
//                           </Button>
//                         </Form.Item>
//                       )}
//                     </div>
//                   </div>
//                 </div>
//               )}
//             </Form>
//           )}
//         </div>
        
//         <Modal
//           open={wechatModalVisible}
//           onCancel={handleWechatCancel}
//           title="企业微信登录"
//           footer={null}
//         >
//           <div style={{ marginTop: 8 }}>
//             {qrLoading ? (
//               <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 256 }}>
//                 <Spin />
//               </div>
//             ) : wechatError ? (
//               <div style={{ textAlign: 'center', padding: '32px 0' }}>
//                 <div style={{ color: '#ff4d4f', marginBottom: 16 }}>{wechatError}</div>
//                 <Button onClick={showWechatQRModal}>重新获取二维码</Button>
//               </div>
//             ) : (
//               <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
//                 <div id={qrContainerId} style={{ marginBottom: 16, backgroundColor: '#fff', padding: 16, borderRadius: 4 }}>
//                   {wechatQRUrl && (
//                     <iframe 
//                       src={wechatQRUrl} 
//                       width="300" 
//                       height="300" 
//                       frameBorder="0"
//                     ></iframe>
//                   )}
//                 </div>
//                 <p style={{ fontSize: 14, color: '#999', textAlign: 'center' }}>
//                   请使用企业微信扫描二维码登录
//                 </p>
//                 <p style={{ fontSize: 12, color: '#ccc', textAlign: 'center', marginTop: 8 }}>
//                   二维码有效期为5分钟
//                 </p>
//               </div>
//             )}
//           </div>
//         </Modal>
        
//         <Modal
//           open={dingtalkModalVisible}
//           onCancel={handleDingtalkCancel}
//           title="钉钉登录"
//           footer={null}
//         >
//           <div style={{ marginTop: 8 }}>
//             {qrLoading ? (
//               <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 256 }}>
//                 <Spin />
//               </div>
//             ) : dingtalkError ? (
//               <div style={{ textAlign: 'center', padding: '32px 0' }}>
//                 <div style={{ color: '#ff4d4f', marginBottom: 16 }}>{dingtalkError}</div>
//                 <Button onClick={showDingtalkQRModal}>重新获取二维码</Button>
//               </div>
//             ) : (
//               <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
//                 <div style={{ marginBottom: 16, backgroundColor: '#fff', padding: 16, borderRadius: 4 }}>
//                   {dingtalkQRUrl && (
//                     <iframe 
//                       src={dingtalkQRUrl} 
//                       width="300" 
//                       height="300" 
//                       frameBorder="0"
//                     ></iframe>
//                   )}
//                 </div>
//                 <p style={{ fontSize: 14, color: '#999', textAlign: 'center' }}>
//                   请使用钉钉扫描二维码登录
//                 </p>
//                 <p style={{ fontSize: 12, color: '#ccc', textAlign: 'center', marginTop: 8 }}>
//                   二维码有效期为5分钟
//                 </p>
//               </div>
//             )}
//           </div>
//         </Modal>
        
//         <style>{`
//           .btn-outline-success {
//             color: #198754;
//             border-color: #198754;
//           }
          
//           .btn-outline-success:hover {
//             background-color: #f8fff9;
//             border-color: #198754;
//           }
          
//           .btn-outline-primary {
//             color: #0d6efd;
//             border-color: #0d6efd;
//           }
          
//           .btn-outline-primary:hover {
//             background-color: #f0f8ff;
//             border-color: #0d6efd;
//           }
          
//           .page-loader {
//             position: fixed;
//             top: 0;
//             left: 0;
//             width: 100%;
//             height: 100%;
//             background: #f8f9fa;
//             display: flex;
//             justify-content: center;
//             align-items: center;
//             z-index: 9999;
//             transition: opacity 0.5s ease, visibility 0.5s ease;
//           }
          
//           .page-loader.fade-out {
//             opacity: 0;
//             visibility: hidden;
//           }
          
//           .spinner {
//             width: 50px;
//             height: 50px;
//             border: 5px solid rgba(0, 123, 255, 0.3);
//             border-top: 5px solid #007bff;
//             border-radius: 50%;
//             animation: spin 1s linear infinite;
//           }
          
//           @keyframes spin {
//             0% { transform: rotate(0deg); }
//             100% { transform: rotate(360deg); }
//           }
//         `}</style>
//       </LoginLayout>
//     </PageTransitionProvider>
//   );
// };

// export default Login;







// import React, { useState, useEffect } from 'react';
// import { Button, Form, Input, message, Checkbox, Spin, Modal } from 'antd';
// import { UserOutlined, LockOutlined, WechatOutlined, DingdingOutlined } from '@ant-design/icons';
// import { useNavigate } from 'react-router-dom';
// import { useAppDispatch, useAppSelector } from '@/hooks/redux';
// import { login } from '@/store/slices/authSlice';
// import config from '@/utils/config';
// import apiClient from '@/services/api';
// import LoginLayout from '@/components/common/LoginLayout';
// import { withPageTransition } from '@/components/common/PageTransition';

// // 使用页面过渡动画包装LoginLayout
// const AnimatedLoginLayout = withPageTransition(LoginLayout);

// const Login: React.FC = () => {
//   const [loading, setLoading] = useState(false);
//   const [redirecting, setRedirecting] = useState(false);
//   const [wechatModalVisible, setWechatModalVisible] = useState(false);
//   const [dingtalkModalVisible, setDingtalkModalVisible] = useState(false);
//   const [qrLoading, setQrLoading] = useState(false);
//   const [wechatQRUrl, setWechatQRUrl] = useState('');
//   const [dingtalkQRUrl, setDingtalkQRUrl] = useState('');
//   const [wechatError, setWechatError] = useState<string | null>(null);
//   const [dingtalkError, setDingtalkError] = useState<string | null>(null);
//   const [qrContainerId] = useState('wechat-qrcode-container');
  
//   const dispatch = useAppDispatch();
//   const navigate = useNavigate();
//   const { isAuthenticated, user, loading: authLoading } = useAppSelector(state => state.auth);

//   // 页面加载时检查是否已经登录
//   useEffect(() => {
//     if (isAuthenticated && user) {
//       // 根据用户类型重定向到相应仪表板
//       if (user.is_admin) {
//         navigate('/admin/dashboard');
//       } else {
//         navigate('/crm/dashboard');
//       }
//     }
//   }, [isAuthenticated, user, navigate]);

//   useEffect(() => {
//     // 只有在使用 JS-SDK 模式时才加载企业微信 JS-SDK
//     if (config.enableWechatWorkLogin && config.wechatWorkLoginMode === 'js-sdk') {
//       // 动态加载企业微信JS-SDK
//       const script = document.createElement('script');
//       script.src = 'https://rescdn.qqmail.com/node/ww/wwopenmng/js/sso/wwLogin-1.0.0.js';
//       script.async = true;
//       script.onload = () => {
//         console.log('企业微信JS-SDK加载完成');
//       };
//       script.onerror = () => {
//         console.log('企业微信JS-SDK加载失败');
//       };
//       document.body.appendChild(script);

//       return () => {
//         if (document.body.contains(script)) {
//           document.body.removeChild(script);
//         }
//       };
//     }
//   }, []);

//   const onFinish = async (values: any) => {
//     setLoading(true);
//     try {
//       const result = await dispatch(login({
//         username: values.username,
//         password: values.password
//       })).unwrap();
      
//       // 处理"记住我"功能
//       if (values.remember) {
//         // 设置较长时间的本地存储（30天）
//         const expireDate = new Date();
//         expireDate.setTime(expireDate.getTime() + (30 * 24 * 60 * 60 * 1000));
//         document.cookie = `access_token=${result.token}; expires=${expireDate.toUTCString()}; path=/`;
//       } else {
//         // 仅会话期间有效
//         document.cookie = `access_token=${result.token}; path=/`;
//       }
      
//       // 重要：将token保存到localStorage，以便API客户端可以访问
//       localStorage.setItem('access_token', result.token);
      
//       // 设置重定向状态
//       setRedirecting(true);

//       // 根据用户类型重定向到相应仪表板
//       setTimeout(() => {
//         if (result.user.is_admin) {
//           navigate('/admin/dashboard');
//         } else {
//           navigate('/crm/dashboard');
//         }
//         message.success('登录成功');
//       }, 800);
      
//     } catch (error: any) {
//       message.error(error.message || '登录失败');
//     } finally {
//       if (!redirecting) {
//         setLoading(false);
//       }
//     }
//   };

//   const showWechatQRModal = async () => {
//     setQrLoading(true);
//     setWechatModalVisible(true);
//     setWechatError(null);
    
//     try {
//       // 根据配置选择不同的企业微信登录方式
//       if (config.wechatWorkLoginMode === 'js-sdk') {
//         // 使用 JS-SDK 方式需要从后端获取配置参数
//         const response = await apiClient.get(`${config.apiBaseUrl}/auth/wechat/js-config`);
//         const configData = response.data;
        
//         // 等待一小段时间确保DOM已更新并且脚本已加载
//         setTimeout(() => {
//           const container = document.getElementById(qrContainerId);
//           if (container) {
//             container.innerHTML = ''; // 清空容器内容
//           }
          
//           // 检查WwLogin是否可用
//           if (typeof (window as any).WwLogin !== 'undefined') {
//             // 使用JS-SDK生成二维码
//             new (window as any).WwLogin({
//               "id": qrContainerId,
//               "appid": configData.appid,
//               "agentid": configData.agentid,
//               "redirect_uri": encodeURIComponent(configData.redirect_uri),
//               "state": configData.state,
//               "href": ""
//             });
//           } else {
//             // 如果JS-SDK不可用，回退到iframe方式
//             apiClient.get(`${config.apiBaseUrl}/auth/wechat/qrconnect-url`)
//               .then(response => {
//                 setWechatQRUrl(response.data.qrconnect_url);
//                 setQrLoading(false);
//               })
//               .catch(error => {
//                 console.error('获取二维码失败:', error);
//                 setWechatError('获取二维码失败，请稍后重试');
//                 setQrLoading(false);
//               });
//           }
//         }, 500);
//       } else {
//         // 使用 iframe 方式（默认）
//         const response = await apiClient.get(`${config.apiBaseUrl}/auth/wechat/qrconnect-url`);
//         const data = response.data;
//         setWechatQRUrl(data.qrconnect_url);
//         setQrLoading(false);
//       }
//     } catch (error: any) {
//       console.error('获取企业微信登录信息失败:', error);
//       setWechatError('获取企业微信登录信息失败: ' + (error.message || '未知错误'));
//       setQrLoading(false);
//     }
//   };

//   const showDingtalkQRModal = async () => {
//     setQrLoading(true);
//     setDingtalkModalVisible(true);
//     setDingtalkError(null);
    
//     try {
//       const response = await apiClient.get(`${config.apiBaseUrl}/auth/dingtalk/login-url`);
//       const data = response.data;
//       setDingtalkQRUrl(data.qrconnect_url);
//       setQrLoading(false);
//     } catch (error: any) {
//       console.error('获取钉钉登录信息失败:', error);
//       setDingtalkError('获取钉钉登录信息失败: ' + (error.message || '未知错误'));
//       setQrLoading(false);
//     }
//   };

//   const handleWechatCancel = () => {
//     setWechatModalVisible(false);
//     setWechatQRUrl('');
//     setWechatError(null);
//   };

//   const handleDingtalkCancel = () => {
//     setDingtalkModalVisible(false);
//     setDingtalkQRUrl('');
//     setDingtalkError(null);
//   };

//   return (
//     <AnimatedLoginLayout title="登录">
//       {redirecting ? (
//         <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 256 }}>
//           <Spin size="large" />
//           <div style={{ color: '#666', marginTop: 16 }}>登录成功，正在跳转...</div>
//         </div>
//       ) : authLoading ? (
//         <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 256 }}>
//           <Spin size="large" />
//           <div style={{ color: '#666', marginTop: 16 }}>正在验证登录状态...</div>
//         </div>
//       ) : (
//         <Form 
//           name="normal_login"
//           initialValues={{ remember: false }}
//           onFinish={onFinish}
//           style={{ width: '100%', maxWidth: 'none', margin: '0 auto' }}
//         >
//           <Form.Item
//             name="username"
//             rules={[{ required: true, message: '请输入用户名!' }]}
//           >
//             <Input 
//               prefix={<UserOutlined />} 
//               placeholder="用户名" 
//               style={{ width: '100%' }}
//             />
//           </Form.Item>
          
//           <Form.Item
//             name="password"
//             rules={[{ required: true, message: '请输入密码!' }]}
//           >
//             <Input
//               prefix={<LockOutlined />}
//               type="password"
//               placeholder="密码"
//               style={{ width: '100%' }}
//             />
//           </Form.Item>
          
//           <Form.Item name="remember" valuePropName="checked">
//             <Checkbox>
//               记住我
//             </Checkbox>
//           </Form.Item>
          
//           <Form.Item>
//             <Button 
//               type="primary" 
//               htmlType="submit" 
//               loading={loading}
//               style={{ width: '100%' }}
//             >
//               {loading ? '登录中...' : '登录'}
//             </Button>
//           </Form.Item>

//           {/* 添加忘记密码链接 */}
//           <div style={{ textAlign: 'center', marginTop: 12 }}>
//             <Button 
//               type="link" 
//               onClick={() => navigate('/auth/forgot-password')}
//               style={{ padding: 0 }}
//             >
//               忘记密码？
//             </Button>
//           </div>
          
//           {/* 第三方登录 */}
//           {(config.enableWechatWorkLogin || config.enableDingtalkLogin) && (
//             <div style={{ marginTop: 16 }}>
//               <div>
//                 <div style={{ position: 'relative', margin: '16px 0' }}>
//                   <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: 1, backgroundColor: '#d9d9d9' }}></div>
//                   <div style={{ position: 'relative', textAlign: 'center' }}>
//                     <span style={{ padding: '0 8px', backgroundColor: '#fff', color: '#999', fontSize: 14 }}>
//                       或使用第三方账号登录
//                     </span>
//                   </div>
//                 </div>
                
//                 <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
//                   {config.enableWechatWorkLogin && (
//                     <Form.Item>
//                       <Button
//                         type="default"
//                         onClick={showWechatQRModal}
//                         block
//                         style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#198754', borderColor: '#198754' }}
//                       >
//                         <WechatOutlined style={{ marginRight: 8 }} />
//                         企业微信登录
//                       </Button>
//                     </Form.Item>
//                   )}
                  
//                   {config.enableDingtalkLogin && (
//                     <Form.Item>
//                       <Button
//                         type="default"
//                         onClick={showDingtalkQRModal}
//                         block
//                         style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0d6efd', borderColor: '#0d6efd' }}
//                       >
//                         <DingdingOutlined style={{ marginRight: 8 }} />
//                         钉钉登录
//                       </Button>
//                     </Form.Item>
//                   )}
//                 </div>
//               </div>
//             </div>
//           )}
//         </Form>
//       )}
      
//       <Modal
//         open={wechatModalVisible}
//         onCancel={handleWechatCancel}
//         title="企业微信登录"
//         footer={null}
//       >
//         <div style={{ marginTop: 8 }}>
//           {qrLoading ? (
//             <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 256 }}>
//               <Spin />
//             </div>
//           ) : wechatError ? (
//             <div style={{ textAlign: 'center', padding: '32px 0' }}>
//               <div style={{ color: '#ff4d4f', marginBottom: 16 }}>{wechatError}</div>
//               <Button onClick={showWechatQRModal}>重新获取二维码</Button>
//             </div>
//           ) : (
//             <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
//               <div id={qrContainerId} style={{ marginBottom: 16, backgroundColor: '#fff', padding: 16, borderRadius: 4 }}>
//                 {wechatQRUrl && (
//                   <iframe 
//                     src={wechatQRUrl} 
//                     width="300" 
//                     height="300" 
//                     frameBorder="0"
//                   ></iframe>
//                 )}
//               </div>
//               <p style={{ fontSize: 14, color: '#999', textAlign: 'center' }}>
//                 请使用企业微信扫描二维码登录
//               </p>
//               <p style={{ fontSize: 12, color: '#ccc', textAlign: 'center', marginTop: 8 }}>
//                 二维码有效期为5分钟
//               </p>
//             </div>
//           )}
//         </div>
//       </Modal>
      
//       <Modal
//         open={dingtalkModalVisible}
//         onCancel={handleDingtalkCancel}
//         title="钉钉登录"
//         footer={null}
//       >
//         <div style={{ marginTop: 8 }}>
//           {qrLoading ? (
//             <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 256 }}>
//               <Spin />
//             </div>
//           ) : dingtalkError ? (
//             <div style={{ textAlign: 'center', padding: '32px 0' }}>
//               <div style={{ color: '#ff4d4f', marginBottom: 16 }}>{dingtalkError}</div>
//               <Button onClick={showDingtalkQRModal}>重新获取二维码</Button>
//             </div>
//           ) : (
//             <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
//               <div style={{ marginBottom: 16, backgroundColor: '#fff', padding: 16, borderRadius: 4 }}>
//                 {dingtalkQRUrl && (
//                   <iframe 
//                     src={dingtalkQRUrl} 
//                     width="300" 
//                     height="300" 
//                     frameBorder="0"
//                   ></iframe>
//                 )}
//               </div>
//               <p style={{ fontSize: 14, color: '#999', textAlign: 'center' }}>
//                 请使用钉钉扫描二维码登录
//               </p>
//               <p style={{ fontSize: 12, color: '#ccc', textAlign: 'center', marginTop: 8 }}>
//                 二维码有效期为5分钟
//               </p>
//             </div>
//           )}
//         </div>
//       </Modal>
      
//       <style>{`
//         .btn-outline-success {
//           color: #198754;
//           border-color: #198754;
//         }
        
//         .btn-outline-success:hover {
//           background-color: #f8fff9;
//           border-color: #198754;
//         }
        
//         .btn-outline-primary {
//           color: #0d6efd;
//           border-color: #0d6efd;
//         }
        
//         .btn-outline-primary:hover {
//           background-color: #f0f8ff;
//           border-color: #0d6efd;
//         }
        
//         .page-loader {
//           position: fixed;
//           top: 0;
//           left: 0;
//           width: 100%;
//           height: 100%;
//           background: #f8f9fa;
//           display: flex;
//           justify-content: center;
//           align-items: center;
//           z-index: 9999;
//           transition: opacity 0.5s ease, visibility 0.5s ease;
//         }
        
//         .page-loader.fade-out {
//           opacity: 0;
//           visibility: hidden;
//         }
        
//         .spinner {
//           width: 50px;
//           height: 50px;
//           border: 5px solid rgba(0, 123, 255, 0.3);
//           border-top: 5px solid #007bff;
//           border-radius: 50%;
//           animation: spin 1s linear infinite;
//         }
        
//         @keyframes spin {
//           0% { transform: rotate(0deg); }
//           100% { transform: rotate(360deg); }
//         }
//       `}</style>
//     </AnimatedLoginLayout>
//   );
// };

// export default Login;












// import React, { useState, useEffect } from 'react';
// import { Button, Form, Input, message, Checkbox, Spin, Modal } from 'antd';
// import { UserOutlined, LockOutlined, WechatOutlined, DingdingOutlined } from '@ant-design/icons';
// import { useNavigate } from 'react-router-dom';
// import { useAppDispatch, useAppSelector } from '@/hooks/redux';
// import { login } from '@/store/slices/authSlice';
// import config from '@/utils/config';
// import apiClient from '@/services/api';
// import LoginLayout from '@/components/common/LoginLayout';

// const Login: React.FC = () => {
//   const [loading, setLoading] = useState(false);
//   const [redirecting, setRedirecting] = useState(false);
//   const [wechatModalVisible, setWechatModalVisible] = useState(false);
//   const [dingtalkModalVisible, setDingtalkModalVisible] = useState(false);
//   const [qrLoading, setQrLoading] = useState(false);
//   const [wechatQRUrl, setWechatQRUrl] = useState('');
//   const [dingtalkQRUrl, setDingtalkQRUrl] = useState('');
//   const [wechatError, setWechatError] = useState<string | null>(null);
//   const [dingtalkError, setDingtalkError] = useState<string | null>(null);
//   const [qrContainerId] = useState('wechat-qrcode-container');
  
//   const dispatch = useAppDispatch();
//   const navigate = useNavigate();
//   const { isAuthenticated, user, loading: authLoading } = useAppSelector(state => state.auth);

//   // 页面加载时检查是否已经登录
//   useEffect(() => {
//     if (isAuthenticated && user) {
//       // 根据用户类型重定向到相应仪表板
//       if (user.is_admin) {
//         navigate('/admin/dashboard');
//       } else {
//         navigate('/crm/dashboard');
//       }
//     }
//   }, [isAuthenticated, user, navigate]);

//   useEffect(() => {
//     // 只有在使用 JS-SDK 模式时才加载企业微信 JS-SDK
//     if (config.enableWechatWorkLogin && config.wechatWorkLoginMode === 'js-sdk') {
//       // 动态加载企业微信JS-SDK
//       const script = document.createElement('script');
//       script.src = 'https://rescdn.qqmail.com/node/ww/wwopenmng/js/sso/wwLogin-1.0.0.js';
//       script.async = true;
//       script.onload = () => {
//         console.log('企业微信JS-SDK加载完成');
//       };
//       script.onerror = () => {
//         console.log('企业微信JS-SDK加载失败');
//       };
//       document.body.appendChild(script);

//       return () => {
//         if (document.body.contains(script)) {
//           document.body.removeChild(script);
//         }
//       };
//     }
//   }, []);

//   const onFinish = async (values: any) => {
//     setLoading(true);
//     try {
//       const result = await dispatch(login({
//         username: values.username,
//         password: values.password
//       })).unwrap();
      
//       // 处理"记住我"功能
//       if (values.remember) {
//         // 设置较长时间的本地存储（30天）
//         const expireDate = new Date();
//         expireDate.setTime(expireDate.getTime() + (30 * 24 * 60 * 60 * 1000));
//         document.cookie = `access_token=${result.token}; expires=${expireDate.toUTCString()}; path=/`;
//       } else {
//         // 仅会话期间有效
//         document.cookie = `access_token=${result.token}; path=/`;
//       }
      
//       // 重要：将token保存到localStorage，以便API客户端可以访问
//       localStorage.setItem('access_token', result.token);
      
//       // 设置重定向状态
//       setRedirecting(true);

//       // 根据用户类型重定向到相应仪表板
//       setTimeout(() => {
//         if (result.user.is_admin) {
//           navigate('/admin/dashboard');
//         } else {
//           navigate('/crm/dashboard');
//         }
//         message.success('登录成功');
//       }, 800);
      
//     } catch (error: any) {
//       message.error(error.message || '登录失败');
//     } finally {
//       if (!redirecting) {
//         setLoading(false);
//       }
//     }
//   };

//   const showWechatQRModal = async () => {
//     setQrLoading(true);
//     setWechatModalVisible(true);
//     setWechatError(null);
    
//     try {
//       // 根据配置选择不同的企业微信登录方式
//       if (config.wechatWorkLoginMode === 'js-sdk') {
//         // 使用 JS-SDK 方式需要从后端获取配置参数
//         const response = await apiClient.get(`${config.apiBaseUrl}/auth/wechat/js-config`);
//         const configData = response.data;
        
//         // 等待一小段时间确保DOM已更新并且脚本已加载
//         setTimeout(() => {
//           const container = document.getElementById(qrContainerId);
//           if (container) {
//             container.innerHTML = ''; // 清空容器内容
//           }
          
//           // 检查WwLogin是否可用
//           if (typeof (window as any).WwLogin !== 'undefined') {
//             // 使用JS-SDK生成二维码
//             new (window as any).WwLogin({
//               "id": qrContainerId,
//               "appid": configData.appid,
//               "agentid": configData.agentid,
//               "redirect_uri": encodeURIComponent(configData.redirect_uri),
//               "state": configData.state,
//               "href": ""
//             });
//           } else {
//             // 如果JS-SDK不可用，回退到iframe方式
//             apiClient.get(`${config.apiBaseUrl}/auth/wechat/qrconnect-url`)
//               .then(response => {
//                 setWechatQRUrl(response.data.qrconnect_url);
//                 setQrLoading(false);
//               })
//               .catch(error => {
//                 console.error('获取二维码失败:', error);
//                 setWechatError('获取二维码失败，请稍后重试');
//                 setQrLoading(false);
//               });
//           }
//         }, 500);
//       } else {
//         // 使用 iframe 方式（默认）
//         const response = await apiClient.get(`${config.apiBaseUrl}/auth/wechat/qrconnect-url`);
//         const data = response.data;
//         setWechatQRUrl(data.qrconnect_url);
//         setQrLoading(false);
//       }
//     } catch (error: any) {
//       console.error('获取企业微信登录信息失败:', error);
//       setWechatError('获取企业微信登录信息失败: ' + (error.message || '未知错误'));
//       setQrLoading(false);
//     }
//   };

//   const showDingtalkQRModal = async () => {
//     setQrLoading(true);
//     setDingtalkModalVisible(true);
//     setDingtalkError(null);
    
//     try {
//       const response = await apiClient.get(`${config.apiBaseUrl}/auth/dingtalk/login-url`);
//       const data = response.data;
//       setDingtalkQRUrl(data.qrconnect_url);
//       setQrLoading(false);
//     } catch (error: any) {
//       console.error('获取钉钉登录信息失败:', error);
//       setDingtalkError('获取钉钉登录信息失败: ' + (error.message || '未知错误'));
//       setQrLoading(false);
//     }
//   };

//   const handleWechatCancel = () => {
//     setWechatModalVisible(false);
//     setWechatQRUrl('');
//     setWechatError(null);
//   };

//   const handleDingtalkCancel = () => {
//     setDingtalkModalVisible(false);
//     setDingtalkQRUrl('');
//     setDingtalkError(null);
//   };

//   return (
//     <LoginLayout title="登录">
//       {redirecting ? (
//         <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 256 }}>
//           <Spin size="large" />
//           <div style={{ color: '#666', marginTop: 16 }}>登录成功，正在跳转...</div>
//         </div>
//       ) : authLoading ? (
//         <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 256 }}>
//           <Spin size="large" />
//           <div style={{ color: '#666', marginTop: 16 }}>正在验证登录状态...</div>
//         </div>
//       ) : (
//         <Form 
//           name="normal_login"
//           initialValues={{ remember: false }}
//           onFinish={onFinish}
//           style={{ width: '100%', maxWidth: 'none', margin: '0 auto' }}
//         >
//           <Form.Item
//             name="username"
//             rules={[{ required: true, message: '请输入用户名!' }]}
//           >
//             <Input 
//               prefix={<UserOutlined />} 
//               placeholder="用户名" 
//               style={{ width: '100%' }}
//             />
//           </Form.Item>
          
//           <Form.Item
//             name="password"
//             rules={[{ required: true, message: '请输入密码!' }]}
//           >
//             <Input
//               prefix={<LockOutlined />}
//               type="password"
//               placeholder="密码"
//               style={{ width: '100%' }}
//             />
//           </Form.Item>
          
//           <Form.Item name="remember" valuePropName="checked">
//             <Checkbox>
//               记住我
//             </Checkbox>
//           </Form.Item>
          
//           <Form.Item>
//             <Button 
//               type="primary" 
//               htmlType="submit" 
//               loading={loading}
//               style={{ width: '100%' }}
//             >
//               {loading ? '登录中...' : '登录'}
//             </Button>
//           </Form.Item>

//           {/* 添加忘记密码链接 */}
//           <div style={{ textAlign: 'center', marginTop: 12 }}>
//             <Button 
//               type="link" 
//               onClick={() => navigate('/auth/forgot-password')}
//               style={{ padding: 0 }}
//             >
//               忘记密码？
//             </Button>
//           </div>
          
//           {/* 第三方登录 */}
//           {(config.enableWechatWorkLogin || config.enableDingtalkLogin) && (
//             <div style={{ marginTop: 16 }}>
//               <div>
//                 <div style={{ position: 'relative', margin: '16px 0' }}>
//                   <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: 1, backgroundColor: '#d9d9d9' }}></div>
//                   <div style={{ position: 'relative', textAlign: 'center' }}>
//                     <span style={{ padding: '0 8px', backgroundColor: '#fff', color: '#999', fontSize: 14 }}>
//                       或使用第三方账号登录
//                     </span>
//                   </div>
//                 </div>
                
//                 <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
//                   {config.enableWechatWorkLogin && (
//                     <Form.Item>
//                       <Button
//                         type="default"
//                         onClick={showWechatQRModal}
//                         block
//                         style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#198754', borderColor: '#198754' }}
//                       >
//                         <WechatOutlined style={{ marginRight: 8 }} />
//                         企业微信登录
//                       </Button>
//                     </Form.Item>
//                   )}
                  
//                   {config.enableDingtalkLogin && (
//                     <Form.Item>
//                       <Button
//                         type="default"
//                         onClick={showDingtalkQRModal}
//                         block
//                         style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0d6efd', borderColor: '#0d6efd' }}
//                       >
//                         <DingdingOutlined style={{ marginRight: 8 }} />
//                         钉钉登录
//                       </Button>
//                     </Form.Item>
//                   )}
//                 </div>
//               </div>
//             </div>
//           )}
//         </Form>
//       )}
      
//       <Modal
//         open={wechatModalVisible}
//         onCancel={handleWechatCancel}
//         title="企业微信登录"
//         footer={null}
//       >
//         <div style={{ marginTop: 8 }}>
//           {qrLoading ? (
//             <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 256 }}>
//               <Spin />
//             </div>
//           ) : wechatError ? (
//             <div style={{ textAlign: 'center', padding: '32px 0' }}>
//               <div style={{ color: '#ff4d4f', marginBottom: 16 }}>{wechatError}</div>
//               <Button onClick={showWechatQRModal}>重新获取二维码</Button>
//             </div>
//           ) : (
//             <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
//               <div id={qrContainerId} style={{ marginBottom: 16, backgroundColor: '#fff', padding: 16, borderRadius: 4 }}>
//                 {wechatQRUrl && (
//                   <iframe 
//                     src={wechatQRUrl} 
//                     width="300" 
//                     height="300" 
//                     frameBorder="0"
//                   ></iframe>
//                 )}
//               </div>
//               <p style={{ fontSize: 14, color: '#999', textAlign: 'center' }}>
//                 请使用企业微信扫描二维码登录
//               </p>
//               <p style={{ fontSize: 12, color: '#ccc', textAlign: 'center', marginTop: 8 }}>
//                 二维码有效期为5分钟
//               </p>
//             </div>
//           )}
//         </div>
//       </Modal>
      
//       <Modal
//         open={dingtalkModalVisible}
//         onCancel={handleDingtalkCancel}
//         title="钉钉登录"
//         footer={null}
//       >
//         <div style={{ marginTop: 8 }}>
//           {qrLoading ? (
//             <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 256 }}>
//               <Spin />
//             </div>
//           ) : dingtalkError ? (
//             <div style={{ textAlign: 'center', padding: '32px 0' }}>
//               <div style={{ color: '#ff4d4f', marginBottom: 16 }}>{dingtalkError}</div>
//               <Button onClick={showDingtalkQRModal}>重新获取二维码</Button>
//             </div>
//           ) : (
//             <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
//               <div style={{ marginBottom: 16, backgroundColor: '#fff', padding: 16, borderRadius: 4 }}>
//                 {dingtalkQRUrl && (
//                   <iframe 
//                     src={dingtalkQRUrl} 
//                     width="300" 
//                     height="300" 
//                     frameBorder="0"
//                   ></iframe>
//                 )}
//               </div>
//               <p style={{ fontSize: 14, color: '#999', textAlign: 'center' }}>
//                 请使用钉钉扫描二维码登录
//               </p>
//               <p style={{ fontSize: 12, color: '#ccc', textAlign: 'center', marginTop: 8 }}>
//                 二维码有效期为5分钟
//               </p>
//             </div>
//           )}
//         </div>
//       </Modal>
      
//       <style>{`
//         .btn-outline-success {
//           color: #198754;
//           border-color: #198754;
//         }
        
//         .btn-outline-success:hover {
//           background-color: #f8fff9;
//           border-color: #198754;
//         }
        
//         .btn-outline-primary {
//           color: #0d6efd;
//           border-color: #0d6efd;
//         }
        
//         .btn-outline-primary:hover {
//           background-color: #f0f8ff;
//           border-color: #0d6efd;
//         }
        
//         .page-loader {
//           position: fixed;
//           top: 0;
//           left: 0;
//           width: 100%;
//           height: 100%;
//           background: #f8f9fa;
//           display: flex;
//           justify-content: center;
//           align-items: center;
//           z-index: 9999;
//           transition: opacity 0.5s ease, visibility 0.5s ease;
//         }
        
//         .page-loader.fade-out {
//           opacity: 0;
//           visibility: hidden;
//         }
        
//         .spinner {
//           width: 50px;
//           height: 50px;
//           border: 5px solid rgba(0, 123, 255, 0.3);
//           border-top: 5px solid #007bff;
//           border-radius: 50%;
//           animation: spin 1s linear infinite;
//         }
        
//         @keyframes spin {
//           0% { transform: rotate(0deg); }
//           100% { transform: rotate(360deg); }
//         }
//       `}</style>
//     </LoginLayout>
//   );
// };

// export default Login;









// import React, { useState, useEffect } from 'react';
// import { Button, Form, Input, message, Checkbox, Spin, Modal } from 'antd';
// import { UserOutlined, LockOutlined, WechatOutlined, DingdingOutlined } from '@ant-design/icons';
// import { useNavigate } from 'react-router-dom';
// import { useAppDispatch, useAppSelector } from '@/hooks/redux';
// import { login } from '@/store/slices/authSlice';
// import config from '@/utils/config';
// import apiClient from '@/services/api';
// import LoginLayout from '@/components/common/LoginLayout';
// import { withPageTransition,TextFloatTransitionProvider } from '@/components/common/PageTransition'; // 新增导入

// // 创建带过渡动画的文本组件
// const AnimatedText: React.FC<{ children: React.ReactNode; delay?: number }> = ({ children, delay = 0 }) => (
//   <TextFloatTransitionProvider timeout={500}>
//     <div style={{ 
//       transition: `all 0.5s ease ${delay}s`,
//       opacity: 0,
//       transform: 'translateY(20px)'
//     }}>
//       {children}
//     </div>
//   </TextFloatTransitionProvider>
// );

// const PageTransitionedForm = withPageTransition(Form);


// const Login: React.FC = () => {
//   const [loading, setLoading] = useState(false);
//   const [redirecting, setRedirecting] = useState(false);
//   const [wechatModalVisible, setWechatModalVisible] = useState(false);
//   const [dingtalkModalVisible, setDingtalkModalVisible] = useState(false);
//   const [qrLoading, setQrLoading] = useState(false);
//   const [wechatQRUrl, setWechatQRUrl] = useState('');
//   const [dingtalkQRUrl, setDingtalkQRUrl] = useState('');
//   const [wechatError, setWechatError] = useState<string | null>(null);
//   const [dingtalkError, setDingtalkError] = useState<string | null>(null);
//   const [qrContainerId] = useState('wechat-qrcode-container');
//   // 添加动画状态
//   const [formLoaded, setFormLoaded] = useState(false);
//   const [showForm, setShowForm] = useState(true); // 添加此行用于控制表单显示
//   const dispatch = useAppDispatch();
//   const navigate = useNavigate();
//   const { isAuthenticated, user, loading: authLoading } = useAppSelector(state => state.auth);

//   // 页面加载时检查是否已经登录
//   useEffect(() => {
//     if (isAuthenticated && user) {
//       // 根据用户类型重定向到相应仪表板
//       if (user.is_admin) {
//         navigate('/admin/dashboard');
//       } else {
//         navigate('/crm/dashboard');
//       }
//     }
//   }, [isAuthenticated, user, navigate]);

//   useEffect(() => {
//     // 只有在使用 JS-SDK 模式时才加载企业微信 JS-SDK
//     if (config.enableWechatWorkLogin && config.wechatWorkLoginMode === 'js-sdk') {
//       // 动态加载企业微信JS-SDK
//       const script = document.createElement('script');
//       script.src = 'https://rescdn.qqmail.com/node/ww/wwopenmng/js/sso/wwLogin-1.0.0.js';
//       script.async = true;
//       script.onload = () => {
//         console.log('企业微信JS-SDK加载完成');
//       };
//       script.onerror = () => {
//         console.log('企业微信JS-SDK加载失败');
//       };
//       document.body.appendChild(script);

//       return () => {
//         if (document.body.contains(script)) {
//           document.body.removeChild(script);
//         }
//       };
//     }
//   }, []);

//   // 页面加载时触发动画
//   useEffect(() => {
//     const timer = setTimeout(() => {
//       setFormLoaded(true);
//     }, 300);
    
//     return () => clearTimeout(timer);
//   }, []);

//   const onFinish = async (values: any) => {
//     setLoading(true);
//     try {
//       const result = await dispatch(login({
//         username: values.username,
//         password: values.password
//       })).unwrap();
      
//       // 处理"记住我"功能
//       if (values.remember) {
//         // 设置较长时间的本地存储（30天）
//         const expireDate = new Date();
//         expireDate.setTime(expireDate.getTime() + (30 * 24 * 60 * 60 * 1000));
//         document.cookie = `access_token=${result.token}; expires=${expireDate.toUTCString()}; path=/`;
//       } else {
//         // 仅会话期间有效
//         document.cookie = `access_token=${result.token}; path=/`;
//       }
      
//       // 重要：将token保存到localStorage，以便API客户端可以访问
//       localStorage.setItem('access_token', result.token);
      
//       // 设置重定向状态并添加过渡效果
//       setRedirecting(true);
//       setShowForm(false); // 触发退出动画

//       // 根据用户类型重定向到相应仪表板
//       setTimeout(() => {
//         if (result.user.is_admin) {
//           navigate('/admin/dashboard');
//         } else {
//           navigate('/crm/dashboard');
//         }
//         message.success('登录成功');
//       }, 800); // 增加过渡时间到800ms
      
//       // 注意：实际跳转现在在useEffect中处理
//     } catch (error: any) {
//       message.error(error.message || '登录失败');
//     } finally {
//       if (!redirecting) {
//         setLoading(false);
//       }
//     }
//   };

//   const showWechatQRModal = async () => {
//     setQrLoading(true);
//     setWechatModalVisible(true);
//     setWechatError(null);
    
//     try {
//       // 根据配置选择不同的企业微信登录方式
//       if (config.wechatWorkLoginMode === 'js-sdk') {
//         // 使用 JS-SDK 方式需要从后端获取配置参数
//         const response = await apiClient.get(`${config.apiBaseUrl}/auth/wechat/js-config`);
//         const configData = response.data;
        
//         // 等待一小段时间确保DOM已更新并且脚本已加载
//         setTimeout(() => {
//           const container = document.getElementById(qrContainerId);
//           if (container) {
//             container.innerHTML = ''; // 清空容器内容
//           }
          
//           // 检查WwLogin是否可用
//           if (typeof (window as any).WwLogin !== 'undefined') {
//             // 使用JS-SDK生成二维码
//             new (window as any).WwLogin({
//               "id": qrContainerId,
//               "appid": configData.appid,
//               "agentid": configData.agentid,
//               "redirect_uri": encodeURIComponent(configData.redirect_uri),
//               "state": configData.state,
//               "href": ""
//             });
//           } else {
//             // 如果JS-SDK不可用，回退到iframe方式
//             apiClient.get(`${config.apiBaseUrl}/auth/wechat/qrconnect-url`)
//               .then(response => {
//                 setWechatQRUrl(response.data.qrconnect_url);
//                 setQrLoading(false);
//               })
//               .catch(error => {
//                 console.error('获取二维码失败:', error);
//                 setWechatError('获取二维码失败，请稍后重试');
//                 setQrLoading(false);
//               });
//           }
//         }, 500);
//       } else {
//         // 使用 iframe 方式（默认）
//         const response = await apiClient.get(`${config.apiBaseUrl}/auth/wechat/qrconnect-url`);
//         const data = response.data;
//         setWechatQRUrl(data.qrconnect_url);
//         setQrLoading(false);
//       }
//     } catch (error: any) {
//       console.error('获取企业微信登录信息失败:', error);
//       setWechatError('获取企业微信登录信息失败: ' + (error.message || '未知错误'));
//       setQrLoading(false);
//     }
//   };

//   const showDingtalkQRModal = async () => {
//     setQrLoading(true);
//     setDingtalkModalVisible(true);
//     setDingtalkError(null);
    
//     try {
//       const response = await apiClient.get(`${config.apiBaseUrl}/auth/dingtalk/login-url`);
//       const data = response.data;
//       setDingtalkQRUrl(data.qrconnect_url);
//       setQrLoading(false);
//     } catch (error: any) {
//       console.error('获取钉钉登录信息失败:', error);
//       setDingtalkError('获取钉钉登录信息失败: ' + (error.message || '未知错误'));
//       setQrLoading(false);
//     }
//   };

//   const handleWechatCancel = () => {
//     setWechatModalVisible(false);
//     setWechatQRUrl('');
//     setWechatError(null);
//   };

//   const handleDingtalkCancel = () => {
//     setDingtalkModalVisible(false);
//     setDingtalkQRUrl('');
//     setDingtalkError(null);
//   };

//   return (
//     <LoginLayout title="登录">
//       {redirecting ? (
//         <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 256 }}>
//           <Spin size="large" />
//           <div style={{ color: '#666', marginTop: 16 }}>登录成功，正在跳转...</div>
//         </div>
//       ) : authLoading ? (
//         <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 256 }}>
//           <Spin size="large" />
//           <div style={{ color: '#666', marginTop: 16 }}>正在验证登录状态...</div>
//         </div>
//       ) : (
//         <PageTransitionedForm 
//           name="normal_login"
//           initialValues={{ remember: false }}
//           onFinish={onFinish}
//           style={{ width: '100%', maxWidth: 'none', margin: '0 auto' }}
//           in={showForm} // 保留原有的渐出效果控制
//         >
//           <Form.Item
//             name="username"
//             rules={[{ required: true, message: '请输入用户名!' }]}
//           >
//             <div style={{ opacity: formLoaded ? 1 : 0, 
//               transition: 'opacity 0.5s ease 0.1s' }}>
//               <AnimatedText>
//                 <Input 
//                   prefix={<UserOutlined />} 
//                   placeholder="用户名" 
//                   style={{ width: '100%' }}
//                 />
//               </AnimatedText>
//             </div>
//           </Form.Item>
          
//           <Form.Item
//             name="password"
//             rules={[{ required: true, message: '请输入密码!' }]}
//           >
//             <div style={{ opacity: formLoaded ? 1 : 0,
//               transition: 'opacity 0.5s ease 0.2s' }}>
//               <AnimatedText>
//                 <Input
//                   prefix={<LockOutlined />}
//                   type="password"
//                   placeholder="密码"
//                   style={{ width: '100%' }}
//                 />
//               </AnimatedText>
//             </div>
//           </Form.Item>
          
//           <Form.Item name="remember" valuePropName="checked">
//             <div style={{ opacity: formLoaded ? 1 : 0,
//               transition: 'opacity 0.5s ease 0.3s' }}>
//               <AnimatedText>
//                 <Checkbox>
//                   记住我
//                 </Checkbox>
//               </AnimatedText>
//             </div>
//           </Form.Item>
          
//           <Form.Item>
//             <div style={{ opacity: formLoaded ? 1 : 0, 
//               transition: 'opacity 0.5s ease' }}>
//               <AnimatedText>
//                 <Button 
//                   type="primary" 
//                   htmlType="submit" 
//                   loading={loading}
//                   style={{ width: '100%' }}
//                 >
//                   {loading ? '登录中...' : '登录'}
//                 </Button>
//               </AnimatedText>
//             </div>
//           </Form.Item>

//           {/* 添加忘记密码链接 */}
//           <div style={{ textAlign: 'center', marginTop: 12, opacity: formLoaded ? 1 : 0, 
//             transition: 'opacity 0.5s ease 0.5s' }}>
//             <AnimatedText>
//               <Button 
//                 type="link" 
//                 onClick={() => navigate('/auth/forgot-password')}
//                 style={{ padding: 0 }}
//               >
//                 忘记密码？
//               </Button>
//             </AnimatedText>
//           </div>
          
//           {/* 第三方登录 */}
//           {(config.enableWechatWorkLogin || config.enableDingtalkLogin) && (
//             <div style={{ marginTop: 16, 
//             opacity: formLoaded ? 1 : 0, 
//             transition: 'opacity 0.5s ease 0.6s' }}>
//               <AnimatedText>
//                 <div>
//                   <div style={{ position: 'relative', margin: '16px 0' }}>
//                     <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: 1, backgroundColor: '#d9d9d9' }}></div>
//                     <div style={{ position: 'relative', textAlign: 'center' }}>
//                       <span style={{ padding: '0 8px', backgroundColor: '#fff', color: '#999', fontSize: 14 }}>
//                         或使用第三方账号登录
//                       </span>
//                     </div>
//                   </div>
                  
//                   <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
//                     {config.enableWechatWorkLogin && (
//                       <Form.Item>
//                       <Button
//                         type="default"
//                         onClick={showWechatQRModal}
//                         block
//                         style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#198754', borderColor: '#198754' }}
//                       >
//                         <WechatOutlined style={{ marginRight: 8 }} />
//                         企业微信登录
//                       </Button>
//                     </Form.Item>
//                     )}
                    
//                     {config.enableDingtalkLogin && (
//                       <Form.Item>
//                       <Button
//                         type="default"
//                         onClick={showDingtalkQRModal}
//                         block
//                         style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0d6efd', borderColor: '#0d6efd' }}
//                       >
//                         <DingdingOutlined style={{ marginRight: 8 }} />
//                         钉钉登录
//                       </Button>
//                     </Form.Item>
//                     )}
//                   </div>
//                 </div>
//               </AnimatedText>
//             </div>
//           )}
//         </PageTransitionedForm>
//       )}
      
//       <Modal
//         open={wechatModalVisible}
//         onCancel={handleWechatCancel}
//         title="企业微信登录"
//         footer={null}
//       >
//         <div style={{ marginTop: 8 }}>
//           {qrLoading ? (
//             <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 256 }}>
//               <Spin />
//             </div>
//           ) : wechatError ? (
//             <div style={{ textAlign: 'center', padding: '32px 0' }}>
//               <div style={{ color: '#ff4d4f', marginBottom: 16 }}>{wechatError}</div>
//               <Button onClick={showWechatQRModal}>重新获取二维码</Button>
//             </div>
//           ) : (
//             <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
//               <div id={qrContainerId} style={{ marginBottom: 16, backgroundColor: '#fff', padding: 16, borderRadius: 4 }}>
//                 {wechatQRUrl && (
//                   <iframe 
//                     src={wechatQRUrl} 
//                     width="300" 
//                     height="300" 
//                     frameBorder="0"
//                   ></iframe>
//                 )}
//               </div>
//               <p style={{ fontSize: 14, color: '#999', textAlign: 'center' }}>
//                 请使用企业微信扫描二维码登录
//               </p>
//               <p style={{ fontSize: 12, color: '#ccc', textAlign: 'center', marginTop: 8 }}>
//                 二维码有效期为5分钟
//               </p>
//             </div>
//           )}
//         </div>
//       </Modal>
      
//       <Modal
//         open={dingtalkModalVisible}
//         onCancel={handleDingtalkCancel}
//         title="钉钉登录"
//         footer={null}
//       >
//         <div style={{ marginTop: 8 }}>
//           {qrLoading ? (
//             <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 256 }}>
//               <Spin />
//             </div>
//           ) : dingtalkError ? (
//             <div style={{ textAlign: 'center', padding: '32px 0' }}>
//               <div style={{ color: '#ff4d4f', marginBottom: 16 }}>{dingtalkError}</div>
//               <Button onClick={showDingtalkQRModal}>重新获取二维码</Button>
//             </div>
//           ) : (
//             <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
//               <div style={{ marginBottom: 16, backgroundColor: '#fff', padding: 16, borderRadius: 4 }}>
//                 {dingtalkQRUrl && (
//                   <iframe 
//                     src={dingtalkQRUrl} 
//                     width="300" 
//                     height="300" 
//                     frameBorder="0"
//                   ></iframe>
//                 )}
//               </div>
//               <p style={{ fontSize: 14, color: '#999', textAlign: 'center' }}>
//                 请使用钉钉扫描二维码登录
//               </p>
//               <p style={{ fontSize: 12, color: '#ccc', textAlign: 'center', marginTop: 8 }}>
//                 二维码有效期为5分钟
//               </p>
//             </div>
//           )}
//         </div>
//       </Modal>
      
//       <style>{`
        
//         /* 确保表单内容占满整个容器 */
//         .login-form-content {
//           width: 100%;
//           max-width: none;
//           margin: 0 auto;
//         }
         
//         .btn-outline-success {
//           color: #198754;
//           border-color: #198754;
//         }
        
//         .btn-outline-success:hover {
//           background-color: #f8fff9;
//           border-color: #198754;
//         }
        
//         .btn-outline-primary {
//           color: #0d6efd;
//           border-color: #0d6efd;
//         }
        
//         .btn-outline-primary:hover {
//           background-color: #f0f8ff;
//           border-color: #0d6efd;
//         }
        
//         .page-loader {
//           position: fixed;
//           top: 0;
//           left: 0;
//           width: 100%;
//           height: 100%;
//           background: #f8f9fa;
//           display: flex;
//           justify-content: center;
//           align-items: center;
//           z-index: 9999;
//           transition: opacity 0.5s ease, visibility 0.5s ease;
//         }
        
//         .page-loader.fade-out {
//           opacity: 0;
//           visibility: hidden;
//         }
        
//         .spinner {
//           width: 50px;
//           height: 50px;
//           border: 5px solid rgba(0, 123, 255, 0.3);
//           border-top: 5px solid #007bff;
//           border-radius: 50%;
//           animation: spin 1s linear infinite;
//         }
        
//         @keyframes spin {
//           0% { transform: rotate(0deg); }
//           100% { transform: rotate(360deg); }
//         }
//       `}</style>
//     </LoginLayout>
//   );
// };




// export default Login;












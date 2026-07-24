import React, { useState, useEffect } from 'react';
import { Layout, Card, Row, Col, Typography, Divider } from 'antd';

const { Header, Footer, Content } = Layout;
const { Title, Text } = Typography;

interface LoginLayoutProps {
  children: React.ReactNode;
  title?: string;
}

const LoginLayout: React.FC<LoginLayoutProps> = ({ children, title }) => {
  const [pageVisible, setPageVisible] = useState(false); // 控制页面可见性以实现动画
  const [textVisible, setTextVisible] = useState(false); // 控制文本部分的动画
  
  // 获取应用名称，优先使用环境变量中的配置，如果没有则使用默认值
  const appName = import.meta.env.VITE_APP_NAME || window.APP_CONFIG?.VITE_APP_NAME || 'CRM管理系统';

  // 控制页面动画显示
  useEffect(() => {
    const timer = setTimeout(() => {
      setPageVisible(true);
    }, 10); // 减少延迟时间以获得更快的响应
    
    // 文本动画延时触发，创造层次感
    const textTimer = setTimeout(() => {
      setTextVisible(true);
    }, 300);
    
    return () => {
      clearTimeout(timer);
      clearTimeout(textTimer);
    };
  }, []);

  return (
    <Layout 
      style={{ 
        minHeight: '100vh',
        opacity: pageVisible ? 1 : 0,
        transform: pageVisible ? 'translateY(0)' : 'translateY(15px)',
        transition: 'opacity 500ms cubic-bezier(0.25, 0.8, 0.25, 1), transform 500ms cubic-bezier(0.25, 0.8, 0.25, 1)',
        willChange: 'opacity, transform'
      }}
    >
      <Header style={{ background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,0.1)', height: 64 }} />
      
      <Content style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>
        <div style={{ width: '100%', height: '100%' }}>
          <Card 
            style={{ 
              display: 'flex', 
              width: '100%', 
              minHeight: 'calc(100vh - 128px)',
              borderRadius: 0,
              boxShadow: 'none',
              margin: 0,
              maxWidth: '100%'
            }} 
           styles={{ body: { 
              display: 'flex', 
              padding: 0,
              height: '100%',
              width: '100%'
            }}}
          >
            <Row style={{ 
              flex: 1,
              margin: 0,
              width: '100%'
            }}>
              <Col 
                xs={24} 
                md={12} 
                style={{ 
                  background: 'linear-gradient(135deg, #007bff, #0056b3)',
                  color: 'white',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  padding: '2rem',
                  width: '100%'
                }}
              >
                <div style={{ 
                  width: '100%', 
                  display: 'flex', 
                  flexDirection: 'column', 
                  alignItems: 'center', 
                  justifyContent: 'center', 
                  height: '100%',
                  padding: '0 2rem'
                }}>
                  <div style={{ textAlign: 'center' }}>
                    <Title 
                      level={1} 
                      style={{ 
                        color: 'white', 
                        marginBottom: '1rem',
                        opacity: textVisible ? 1 : 0,
                        transform: textVisible ? 'translateY(0)' : 'translateY(20px)',
                        transition: 'opacity 600ms cubic-bezier(0.25, 0.8, 0.25, 1), transform 600ms cubic-bezier(0.25, 0.8, 0.25, 1)',
                        transitionDelay: '100ms',
                        willChange: 'opacity, transform'
                      }}
                    >
                      {appName}
                    </Title>
                    <Text 
                      style={{ 
                        fontSize: '20px', 
                        color: 'white', 
                        display: 'block', 
                        marginBottom: '1rem',
                        opacity: textVisible ? 1 : 0,
                        transform: textVisible ? 'translateY(0)' : 'translateY(20px)',
                        transition: 'opacity 600ms cubic-bezier(0.25, 0.8, 0.25, 1), transform 600ms cubic-bezier(0.25, 0.8, 0.25, 1)',
                        transitionDelay: '200ms',
                        willChange: 'opacity, transform'
                      }}
                    >
                      客户关系管理，助力企业发展
                    </Text>
                    <Divider 
                      style={{ 
                        borderColor: 'rgba(255,255,255,0.3)', 
                        width: '75%', 
                        minWidth: '75%',
                        margin: '1rem auto',
                        opacity: textVisible ? 1 : 0,
                        transform: textVisible ? 'scaleX(1)' : 'scaleX(0)',
                        transition: 'opacity 600ms cubic-bezier(0.25, 0.8, 0.25, 1), transform 600ms cubic-bezier(0.25, 0.8, 0.25, 1)',
                        transitionDelay: '300ms',
                        willChange: 'opacity, transform'
                      }} 
                    />
                    <Text 
                      style={{ 
                        color: 'white',
                        opacity: textVisible ? 1 : 0,
                        transform: textVisible ? 'translateY(0)' : 'translateY(20px)',
                        transition: 'opacity 600ms cubic-bezier(0.25, 0.8, 0.25, 1), transform 600ms cubic-bezier(0.25, 0.8, 0.25, 1)',
                        transitionDelay: '400ms',
                        willChange: 'opacity, transform'
                      }}
                    >
                      一站式客户管理解决方案
                    </Text>
                  </div>
                </div>
              </Col>
              
              <Col 
                xs={24} 
                md={12} 
                style={{ 
                  backgroundColor: 'white',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  padding: '2rem',
                  width: '100%'
                }}
              >
                {title && (
                  <div 
                    style={{ 
                      marginBottom: '1.5rem', 
                      textAlign: 'center',
                      opacity: textVisible ? 1 : 0,
                      transform: textVisible ? 'translateY(0)' : 'translateY(20px)',
                      transition: 'opacity 600ms cubic-bezier(0.25, 0.8, 0.25, 1), transform 600ms cubic-bezier(0.25, 0.8, 0.25, 1)',
                      willChange: 'opacity, transform'
                    }}
                  >
                    <Title 
                      level={2} 
                      style={{ 
                        color: 'rgba(0, 0, 0, 0.85)',
                        opacity: textVisible ? 1 : 0,
                        transform: textVisible ? 'translateY(0)' : 'translateY(20px)',
                        transition: 'opacity 600ms cubic-bezier(0.25, 0.8, 0.25, 1), transform 600ms cubic-bezier(0.25, 0.8, 0.25, 1)',
                        willChange: 'opacity, transform'
                      }}
                    >
                      {title}
                    </Title>
                  </div>
                )}
                <div style={{ maxWidth: 300, margin: '0 auto', width: '100%' }}>
                  {children}
                </div>
              </Col>
            </Row>
          </Card>
        </div>
      </Content>
      
      <Footer style={{ background: '#fff', boxShadow: '0 -1px 2px rgba(0,0,0,0.1)', height: 64 }} />
    </Layout>
  );
};

export default LoginLayout;
















// import React, { useState, useEffect } from 'react';
// import { Layout, Card, Row, Col, Typography, Divider } from 'antd';

// const { Header, Footer, Content } = Layout;
// const { Title, Text } = Typography;

// interface LoginLayoutProps {
//   children: React.ReactNode;
//   title?: string;
// }

// const LoginLayout: React.FC<LoginLayoutProps> = ({ children, title }) => {
//   const [pageVisible, setPageVisible] = useState(false); // 控制页面可见性以实现动画
//   const [textVisible, setTextVisible] = useState(false); // 控制文本部分的动画

//   // 控制页面动画显示
//   useEffect(() => {
//     const timer = setTimeout(() => {
//       setPageVisible(true);
//     }, 10); // 减少延迟时间以获得更快的响应
    
//     // 文本动画延时触发，创造层次感
//     const textTimer = setTimeout(() => {
//       setTextVisible(true);
//     }, 300);
    
//     return () => {
//       clearTimeout(timer);
//       clearTimeout(textTimer);
//     };
//   }, []);

//   return (
//     <Layout 
//       style={{ 
//         minHeight: '100vh',
//         opacity: pageVisible ? 1 : 0,
//         transform: pageVisible ? 'translateY(0)' : 'translateY(15px)',
//         transition: 'opacity 500ms cubic-bezier(0.25, 0.8, 0.25, 1), transform 500ms cubic-bezier(0.25, 0.8, 0.25, 1)',
//         willChange: 'opacity, transform'
//       }}
//     >
//       <Header style={{ background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,0.1)', height: 64 }} />
      
//       <Content style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>
//         <div style={{ width: '100%', height: '100%' }}>
//           <Card 
//             style={{ 
//               display: 'flex', 
//               width: '100%', 
//               minHeight: 'calc(100vh - 128px)',
//               borderRadius: 0,
//               boxShadow: 'none',
//               margin: 0,
//               maxWidth: '100%'
//             }} 
//            styles={{ body: { 
//               display: 'flex', 
//               padding: 0,
//               height: '100%',
//               width: '100%'
//             }}}
//           >
//             <Row style={{ 
//               flex: 1,
//               margin: 0,
//               width: '100%'
//             }}>
//               <Col 
//                 xs={24} 
//                 md={12} 
//                 style={{ 
//                   background: 'linear-gradient(135deg, #007bff, #0056b3)',
//                   color: 'white',
//                   display: 'flex',
//                   flexDirection: 'column',
//                   justifyContent: 'center',
//                   padding: '2rem',
//                   width: '100%'
//                 }}
//               >
//                 <div style={{ 
//                   width: '100%', 
//                   display: 'flex', 
//                   flexDirection: 'column', 
//                   alignItems: 'center', 
//                   justifyContent: 'center', 
//                   height: '100%',
//                   padding: '0 2rem'
//                 }}>
//                   <div style={{ textAlign: 'center' }}>
//                     <Title 
//                       level={1} 
//                       style={{ 
//                         color: 'white', 
//                         marginBottom: '1rem',
//                         opacity: textVisible ? 1 : 0,
//                         transform: textVisible ? 'translateY(0)' : 'translateY(20px)',
//                         transition: 'opacity 600ms cubic-bezier(0.25, 0.8, 0.25, 1), transform 600ms cubic-bezier(0.25, 0.8, 0.25, 1)',
//                         transitionDelay: '100ms',
//                         willChange: 'opacity, transform'
//                       }}
//                     >
//                       CRM管理系统
//                     </Title>
//                     <Text 
//                       style={{ 
//                         fontSize: '20px', 
//                         color: 'white', 
//                         display: 'block', 
//                         marginBottom: '1rem',
//                         opacity: textVisible ? 1 : 0,
//                         transform: textVisible ? 'translateY(0)' : 'translateY(20px)',
//                         transition: 'opacity 600ms cubic-bezier(0.25, 0.8, 0.25, 1), transform 600ms cubic-bezier(0.25, 0.8, 0.25, 1)',
//                         transitionDelay: '200ms',
//                         willChange: 'opacity, transform'
//                       }}
//                     >
//                       客户关系管理，助力企业发展
//                     </Text>
//                     <Divider 
//                       style={{ 
//                         borderColor: 'rgba(255,255,255,0.3)', 
//                         width: '75%', 
//                         minWidth: '75%',
//                         margin: '1rem auto',
//                         opacity: textVisible ? 1 : 0,
//                         transform: textVisible ? 'scaleX(1)' : 'scaleX(0)',
//                         transition: 'opacity 600ms cubic-bezier(0.25, 0.8, 0.25, 1), transform 600ms cubic-bezier(0.25, 0.8, 0.25, 1)',
//                         transitionDelay: '300ms',
//                         willChange: 'opacity, transform'
//                       }} 
//                     />
//                     <Text 
//                       style={{ 
//                         color: 'white',
//                         opacity: textVisible ? 1 : 0,
//                         transform: textVisible ? 'translateY(0)' : 'translateY(20px)',
//                         transition: 'opacity 600ms cubic-bezier(0.25, 0.8, 0.25, 1), transform 600ms cubic-bezier(0.25, 0.8, 0.25, 1)',
//                         transitionDelay: '400ms',
//                         willChange: 'opacity, transform'
//                       }}
//                     >
//                       一站式客户管理解决方案
//                     </Text>
//                   </div>
//                 </div>
//               </Col>
              
//               <Col 
//                 xs={24} 
//                 md={12} 
//                 style={{ 
//                   backgroundColor: 'white',
//                   display: 'flex',
//                   flexDirection: 'column',
//                   justifyContent: 'center',
//                   padding: '2rem',
//                   width: '100%'
//                 }}
//               >
//                 {title && (
//                   <div 
//                     style={{ 
//                       marginBottom: '1.5rem', 
//                       textAlign: 'center',
//                       opacity: textVisible ? 1 : 0,
//                       transform: textVisible ? 'translateY(0)' : 'translateY(20px)',
//                       transition: 'opacity 600ms cubic-bezier(0.25, 0.8, 0.25, 1), transform 600ms cubic-bezier(0.25, 0.8, 0.25, 1)',
//                       willChange: 'opacity, transform'
//                     }}
//                   >
//                     <Title 
//                       level={2} 
//                       style={{ 
//                         color: 'rgba(0, 0, 0, 0.85)',
//                         opacity: textVisible ? 1 : 0,
//                         transform: textVisible ? 'translateY(0)' : 'translateY(20px)',
//                         transition: 'opacity 600ms cubic-bezier(0.25, 0.8, 0.25, 1), transform 600ms cubic-bezier(0.25, 0.8, 0.25, 1)',
//                         willChange: 'opacity, transform'
//                       }}
//                     >
//                       {title}
//                     </Title>
//                   </div>
//                 )}
//                 <div style={{ maxWidth: 300, margin: '0 auto', width: '100%' }}>
//                   {children}
//                 </div>
//               </Col>
//             </Row>
//           </Card>
//         </div>
//       </Content>
      
//       <Footer style={{ background: '#fff', boxShadow: '0 -1px 2px rgba(0,0,0,0.1)', height: 64 }} />
//     </Layout>
//   );
// };

// export default LoginLayout;










// // import React from 'react';
// // import { Layout, Card, Row, Col, Typography, Divider } from 'antd';

// // const { Header, Footer, Content } = Layout;
// // const { Title, Text } = Typography;

// // interface LoginLayoutProps {
// //   children: React.ReactNode;
// //   title?: string;
// // }

// // const LoginLayout: React.FC<LoginLayoutProps> = ({ children, title }) => {
// //   return (
// //     <Layout style={{ minHeight: '100vh' }}>
// //       <Header style={{ background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,0.1)', height: 64 }} />
      
// //       <Content style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>
// //         <div style={{ width: '100%', height: '100%' }}>
// //           <Card 
// //             style={{ 
// //               display: 'flex', 
// //               width: '100%', 
// //               minHeight: 'calc(100vh - 128px)',
// //               borderRadius: 0,
// //               boxShadow: 'none',
// //               margin: 0,
// //               maxWidth: '100%'
// //             }} 
// //            styles={{ body: { 
// //               display: 'flex', 
// //               padding: 0,
// //               height: '100%',
// //               width: '100%'
// //             }}}
// //           >
// //             <Row style={{ 
// //               flex: 1,
// //               margin: 0,
// //               width: '100%'
// //             }}>
// //               <Col 
// //                 xs={24} 
// //                 md={12} 
// //                 style={{ 
// //                   background: 'linear-gradient(135deg, #007bff, #0056b3)',
// //                   color: 'white',
// //                   display: 'flex',
// //                   flexDirection: 'column',
// //                   justifyContent: 'center',
// //                   padding: '2rem',
// //                   width: '100%'
// //                 }}
// //               >
// //                 <div style={{ 
// //                   width: '100%', 
// //                   display: 'flex', 
// //                   flexDirection: 'column', 
// //                   alignItems: 'center', 
// //                   justifyContent: 'center', 
// //                   height: '100%',
// //                   padding: '0 2rem'
// //                 }}>
// //                   <div style={{ textAlign: 'center' }}>
// //                     <Title level={1} style={{ color: 'white', marginBottom: '1rem' }}>CRM管理系统</Title>
// //                     <Text style={{ fontSize: '20px', color: 'white', display: 'block', marginBottom: '1rem' }}>
// //                       客户关系管理，助力企业发展
// //                     </Text>
// //                     <Divider style={{ 
// //                       borderColor: 'rgba(255,255,255,0.3)', 
// //                       width: '75%', 
// //                       minWidth: '75%',
// //                       margin: '1rem auto' 
// //                     }} />
// //                     <Text style={{ color: 'white' }}>一站式客户管理解决方案</Text>
// //                   </div>
// //                 </div>
// //               </Col>
              
// //               <Col 
// //                 xs={24} 
// //                 md={12} 
// //                 style={{ 
// //                   backgroundColor: 'white',
// //                   display: 'flex',
// //                   flexDirection: 'column',
// //                   justifyContent: 'center',
// //                   padding: '2rem',
// //                   width: '100%'
// //                 }}
// //               >
// //                 {title && (
// //                   <div style={{ marginBottom: '1.5rem', textAlign: 'center' }}>
// //                     <Title level={2} style={{ color: 'rgba(0, 0, 0, 0.85)' }}>{title}</Title>
// //                   </div>
// //                 )}
// //                 <div style={{ maxWidth: 300, margin: '0 auto', width: '100%' }}>
// //                   {children}
// //                 </div>
// //               </Col>
// //             </Row>
// //           </Card>
// //         </div>
// //       </Content>
      
// //       <Footer style={{ background: '#fff', boxShadow: '0 -1px 2px rgba(0,0,0,0.1)', height: 64 }} />
// //     </Layout>
// //   );
// // };

// // export default LoginLayout;
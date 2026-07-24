import React, { useState } from 'react';
import { Button, Dropdown, Avatar, Row, Col, Tooltip } from 'antd';
import { 
  MenuFoldOutlined, 
  MenuUnfoldOutlined,
  UserOutlined,
  SettingOutlined,
  LogoutOutlined,
  RobotOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/hooks/redux';
import { logout } from '@/store/slices/authSlice';
import type { MenuProps } from 'antd';
import AIAssistantPanel from '../AIAssistant/AIAssistantPanel'; // 导入AI助手面板

interface HeaderProps {
  collapsed: boolean;
  onCollapse: (collapsed: boolean) => void;
  className?: string;
}

const Header: React.FC<HeaderProps> = ({ collapsed, onCollapse,className  }) => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { user } = useAppSelector(state => state.auth);
  const [showAIAssistant, setShowAIAssistant] = useState(false);
  
  // 处理AI助手图标点击
  const handleAIAssistantClick = () => {
    setShowAIAssistant(true);
  };
  
  // 处理下拉菜单点击
  const handleMenuClick: MenuProps['onClick'] = (e) => {
    switch (e.key) {
      case 'profile':
        navigate('/profile');
        break;
      case 'logout':
        // 设置用户主动登出标记
        sessionStorage.setItem('userLoggedOut', 'true');
        // 等待登出操作完成后跳转到登录页面
        dispatch(logout()).then(() => {
          navigate('/login');
        });
        break;
    }
  };

  // 用户下拉菜单项
  const userMenuItems: MenuProps['items'] = [
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: '个人资料',
    },
    {
      key: 'settings',
      icon: <SettingOutlined />,
      label: '账户设置',
    },
    {
      type: 'divider',
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      danger: true,
    },
  ];

  return (
    <>
      <Row 
        justify="space-between" 
        align="middle"
        className={className}
        style={{
          width: '100%',
          padding: '0 16px',
          backgroundColor: '#001529', // Ant Design 深色主题背景
          height: 64
        }}
      >
        {/* 左侧折叠按钮 */}
        <Col>
          <Button
            type="text"
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => onCollapse(!collapsed)}
            style={{ color: 'white' }}
          />
        </Col>
        
        {/* 中间标题 */}
        <Col>
          <div style={{ 
            color: 'white', 
            fontSize: 18, 
            fontWeight: 'bold',
            textAlign: 'center'
          }}>
            CRM管理系统
          </div>
        </Col>
        
        {/* 右侧用户区域 */}
        <Col>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {/* AI助手悬浮气泡 */}
            <Tooltip title="AI助手">
              <Button
                type="text"
                icon={<RobotOutlined style={{ color: 'white', fontSize: '18px' }} />}
                onClick={handleAIAssistantClick}
                style={{ color: 'white' }}
              />
            </Tooltip>
            
            <Dropdown menu={{ items: userMenuItems, onClick: handleMenuClick }} trigger={['click']}>
              <div style={{ 
                display: 'flex', 
                alignItems: 'center', 
                cursor: 'pointer',
                padding: '8px 12px'
              }}>
                <Avatar 
                  src={user?.avatar || undefined} 
                  icon={!user?.avatar && <UserOutlined />}
                  style={{ backgroundColor: '#1890ff' }}
                />
                <span style={{ color: 'white', marginLeft: 8 }}>
                  {user?.username || '管理员'}
                </span>
              </div>
            </Dropdown>
          </div>
        </Col>
      </Row>
      
      {/* AI助手面板 - 只有在需要时才渲染 */}
      {showAIAssistant && (
        <AIAssistantPanel 
          visible={showAIAssistant} 
          onClose={() => setShowAIAssistant(false)} 
        />
      )}
    </>
  );
};

export default Header;











// import React from 'react';
// import { Button, Dropdown, Avatar, Row, Col } from 'antd';
// import { 
//   MenuFoldOutlined, 
//   MenuUnfoldOutlined,
//   UserOutlined,
//   SettingOutlined,
//   LogoutOutlined
// } from '@ant-design/icons';
// import { useNavigate } from 'react-router-dom';
// import { useAppDispatch, useAppSelector } from '@/hooks/redux';
// import { logout } from '@/store/slices/authSlice';
// import type { MenuProps } from 'antd';

// interface HeaderProps {
//   collapsed: boolean;
//   onCollapse: (collapsed: boolean) => void;
//   className?: string;
// }

// const Header: React.FC<HeaderProps> = ({ collapsed, onCollapse,className  }) => {
//   const navigate = useNavigate();
//   const dispatch = useAppDispatch();
//   const { user } = useAppSelector(state => state.auth);
  
//   // 处理下拉菜单点击
//   const handleMenuClick: MenuProps['onClick'] = (e) => {
//     switch (e.key) {
//       case 'profile':
//         navigate('/profile');
//         break;
//       case 'logout':
//         // 设置用户主动登出标记
//         sessionStorage.setItem('userLoggedOut', 'true');
//         // 等待登出操作完成后跳转到登录页面
//         dispatch(logout()).then(() => {
//           navigate('/login');
//         });
//         break;
//     }
//   };

//   // 用户下拉菜单项
//   const userMenuItems: MenuProps['items'] = [
//     {
//       key: 'profile',
//       icon: <UserOutlined />,
//       label: '个人资料',
//     },
//     {
//       key: 'settings',
//       icon: <SettingOutlined />,
//       label: '账户设置',
//     },
//     {
//       type: 'divider',
//     },
//     {
//       key: 'logout',
//       icon: <LogoutOutlined />,
//       label: '退出登录',
//       danger: true,
//     },
//   ];

//   return (
//     <Row 
//       justify="space-between" 
//       align="middle"
//       className={className}
//       style={{
//         width: '100%',
//         padding: '0 16px',
//         backgroundColor: '#001529', // Ant Design 深色主题背景
//         height: 64
//       }}
//     >
//       {/* 左侧折叠按钮 */}
//       <Col>
//         <Button
//           type="text"
//           icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
//           onClick={() => onCollapse(!collapsed)}
//           style={{ color: 'white' }}
//         />
//       </Col>
      
//       {/* 中间标题 */}
//       <Col>
//         <div style={{ 
//           color: 'white', 
//           fontSize: 18, 
//           fontWeight: 'bold',
//           textAlign: 'center'
//         }}>
//           CRM管理系统
//         </div>
//       </Col>
      
//       {/* 右侧用户区域 */}
//       <Col>
//         <Dropdown menu={{ items: userMenuItems, onClick: handleMenuClick }} trigger={['click']}>
//           <div style={{ 
//             display: 'flex', 
//             alignItems: 'center', 
//             cursor: 'pointer',
//             padding: '8px 12px'
//           }}>
//             <Avatar 
//               src={user?.avatar || undefined} 
//               icon={!user?.avatar && <UserOutlined />}
//               style={{ backgroundColor: '#1890ff' }}
//             />
//             <span style={{ color: 'white', marginLeft: 8 }}>
//               {user?.username || '管理员'}
//             </span>
//           </div>
//         </Dropdown>
//       </Col>
//     </Row>
//   );
// };

// export default Header;










// import React from 'react';
// import { Button, Dropdown, Menu, Avatar, Row, Col } from 'antd';
// import { 
//   MenuFoldOutlined, 
//   MenuUnfoldOutlined,
//   UserOutlined,
//   SettingOutlined,
//   LogoutOutlined
// } from '@ant-design/icons';
// import { useNavigate } from 'react-router-dom';
// import { useAppDispatch, useAppSelector } from '@/hooks/redux';
// import { logout } from '@/store/slices/authSlice';

// interface HeaderProps {
//   collapsed: boolean;
//   onCollapse: (collapsed: boolean) => void;
//   className?: string;
// }

// const Header: React.FC<HeaderProps> = ({ collapsed, onCollapse,className  }) => {
//   const navigate = useNavigate();
//   const dispatch = useAppDispatch();
//   const { user } = useAppSelector(state => state.auth);
  
//   // 处理下拉菜单点击
//   const handleMenuClick = (e: any) => {
//     switch (e.key) {
//       case 'profile':
//         navigate('/profile');
//         break;
//       case 'logout':
//         dispatch(logout());
//         navigate('/login');
//         break;
//     }
//   };

//   // 用户下拉菜单
//   const userMenu = (
//     <Menu onClick={handleMenuClick}>
//       <Menu.Item key="profile" icon={<UserOutlined />}>
//         个人资料
//       </Menu.Item>
//       <Menu.Item key="settings" icon={<SettingOutlined />}>
//         账户设置
//       </Menu.Item>
//       <Menu.Divider />
//       <Menu.Item key="logout" icon={<LogoutOutlined />} danger>
//         退出登录
//       </Menu.Item>
//     </Menu>
//   );

//   return (
//     <Row 
//       justify="space-between" 
//       align="middle"
//       className={className}
//       style={{
//         width: '100%',
//         padding: '0 16px',
//         backgroundColor: '#001529', // Ant Design 深色主题背景
//         height: 64
//       }}
//     >
//       {/* 左侧折叠按钮 */}
//       <Col>
//         <Button
//           type="text"
//           icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
//           onClick={() => onCollapse(!collapsed)}
//           style={{ color: 'white' }}
//         />
//       </Col>
      
//       {/* 中间标题 */}
//       <Col>
//         <div style={{ 
//           color: 'white', 
//           fontSize: 18, 
//           fontWeight: 'bold',
//           textAlign: 'center'
//         }}>
//           CRM管理系统
//         </div>
//       </Col>
      
//       {/* 右侧用户区域 */}
//       <Col>
//         <Dropdown menu={{ items: userMenu.props.children }} trigger={['click']}>
//           <div style={{ 
//             display: 'flex', 
//             alignItems: 'center', 
//             cursor: 'pointer',
//             padding: '8px 12px'
//           }}>
//             <Avatar 
//               src={user?.avatar || undefined} 
//               icon={!user?.avatar && <UserOutlined />}
//               style={{ backgroundColor: '#1890ff' }}
//             />
//             <span style={{ color: 'white', marginLeft: 8 }}>
//               {user?.username || '管理员'}
//             </span>
//           </div>
//         </Dropdown>
//       </Col>
//     </Row>
//   );
// };

// export default Header;




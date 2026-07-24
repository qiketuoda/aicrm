import React, { useState, useEffect, useRef } from 'react';
import { 
  Modal,
  Space,
  Tag,
  Button,
  Tabs,
  List,
  Input
} from 'antd';
import { 
  RobotOutlined, 
  CloseCircleOutlined,
  MessageOutlined,
  ThunderboltOutlined,
  HistoryOutlined,
  SendOutlined
} from '@ant-design/icons';
import BasicAIAssistant from './AIAssistantPanel';
import aiAssistantService from '@/services/aiAssistantService';
import './AIAssistantPanel.less';

interface Message {
  id: string;
  content: string;
  sender: 'user' | 'ai';
  timestamp: Date;
}

interface EnhancedAIAssistantProps {
  visible?: boolean;
  onClose?: () => void;
}

const EnhancedAIAssistant: React.FC<EnhancedAIAssistantProps> = ({ visible = false, onClose }) => {
  const [activeTab, setActiveTab] = useState('basic');
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 滚动到底部
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // 同步外部可见性
  useEffect(() => {
    if (!visible) {
      // 当模态框关闭时，重置到基础选项卡
      setActiveTab('basic');
    }
  }, [visible]);

  // 启动会话
  useEffect(() => {
    if (visible && activeTab === 'advanced' && !sessionId) {
      const startSession = async () => {
        try {
          const result = await aiAssistantService.startSession();
          setSessionId(result.session_id);
          
          // 添加欢迎消息
          setMessages([{
            id: 'welcome',
            content: '您好！我是增强版AI助手，可以提供更智能的对话体验。',
            sender: 'ai',
            timestamp: new Date(),
          }]);
        } catch (error) {
          console.error('Failed to start session:', error);
        }
      };
      
      startSession();
    }
  }, [visible, activeTab, sessionId]);

  // 发送消息
  const sendMessage = async () => {
    if (!inputValue.trim() || !sessionId || isLoading) return;

    // 添加用户消息
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      content: inputValue,
      sender: 'user',
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsLoading(true);

    try {
      const result = await aiAssistantService.chat({
        message: inputValue,
        session_id: sessionId
      });

      // 添加AI回复
      const aiMessage: Message = {
        id: `ai-${Date.now()}`,
        content: result.reply,
        sender: 'ai',
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, aiMessage]);
    } catch (error) {
      console.error('AI Chat Error:', error);
      
      // 添加错误消息
      const errorMessage: Message = {
        id: `error-${Date.now()}`,
        content: '抱歉，AI助手暂时无法响应，请稍后再试。',
        sender: 'ai',
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  // 处理键盘事件
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const tabsItems = [
    {
      key: 'basic',
      label: (
        <Space>
          <MessageOutlined />
          <span>基础对话</span>
        </Space>
      ),
      children: (
        <div style={{ height: '60vh' }}>
          <BasicAIAssistant visible={true} onClose={() => {}} />
        </div>
      ),
    },
    {
      key: 'advanced',
      label: (
        <Space>
          <ThunderboltOutlined />
          <span>高级功能</span>
        </Space>
      ),
      children: (
        <div style={{ height: '60vh', display: 'flex', flexDirection: 'column' }}>
          <div style={{ flex: 1, overflowY: 'auto', padding: '16px', backgroundColor: '#fafafa' }}>
            <List
              dataSource={messages}
              renderItem={item => (
                <List.Item 
                  style={{ 
                    justifyContent: item.sender === 'user' ? 'flex-end' : 'flex-start',
                    padding: '8px 0'
                  }}
                >
                  <div 
                    style={{ 
                      maxWidth: '70%',
                      padding: '12px 16px',
                      borderRadius: '16px',
                      backgroundColor: item.sender === 'user' ? '#e6f7ff' : '#ffffff',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.1)',
                      border: '1px solid #f0f0f0'
                    }}
                  >
                    <div style={{ marginBottom: '4px' }}>
                      <strong>{item.sender === 'user' ? '你' : 'AI助手'}</strong>
                    </div>
                    <div>{item.content}</div>
                    <div style={{ fontSize: '12px', color: '#888', marginTop: '4px', textAlign: 'right' }}>
                      {item.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </List.Item>
              )}
            />
            <div ref={messagesEndRef} />
          </div>
          
          <div style={{ padding: '16px', borderTop: '1px solid #f0f0f0' }}>
            <div style={{ display: 'flex', gap: '8px' }}>
              <Input.TextArea
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onPressEnter={handleKeyPress}
                placeholder="输入消息..."
                autoSize={{ minRows: 2, maxRows: 4 }}
                disabled={isLoading}
              />
              <Button
                type="primary"
                icon={<SendOutlined />}
                onClick={sendMessage}
                loading={isLoading}
                disabled={!inputValue.trim() || isLoading}
              >
                发送
              </Button>
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'history',
      label: (
        <Space>
          <HistoryOutlined />
          <span>对话历史</span>
        </Space>
      ),
      children: (
        <div style={{ height: '60vh', overflowY: 'auto', padding: '16px' }}>
          <h3>对话历史</h3>
          <p>这里显示与AI助手的历史对话记录...</p>
          <p>在实际实现中，可以从数据库或Stream Chat的频道历史中获取数据</p>
        </div>
      ),
    },
  ];

  return (
    <Modal
      open={visible}
      onCancel={() => {
        if (onClose) onClose();
      }}
      footer={null}
      width={800}
      centered
      destroyOnClose
      maskClosable={false}
    >
      <div style={{ maxHeight: '80vh', overflow: 'hidden' }}>
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          marginBottom: '16px' 
        }}>
          <Space>
            <RobotOutlined style={{ fontSize: '24px', color: '#52c41a' }} />
            <h3 style={{ margin: 0 }}>增强版AI助手</h3>
            <Tag color="geekblue">基础版</Tag>
            <Tag color="purple">高级版</Tag>
          </Space>
          <Button 
            type="text" 
            icon={<CloseCircleOutlined />} 
            onClick={() => {
              if (onClose) onClose();
            }}
          />
        </div>
        
        <Tabs 
          activeKey={activeTab} 
          onChange={setActiveTab}
          items={tabsItems}
        />
      </div>
    </Modal>
  );
};

export default EnhancedAIAssistant;
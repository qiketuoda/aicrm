// src/components/AIAssistant/AIAssistantPanel.tsx
import React, { useState, useEffect, useRef } from 'react';
import { 
  Card, 
  Input, 
  Button, 
  Typography, 
  FloatButton, 
  Space, 
  Avatar, 
  Spin,
  Tag,
  Upload,
  Progress,
  Tooltip
} from 'antd';
import { 
  RobotOutlined, 
  CloseCircleOutlined, 
  SendOutlined,
  UserOutlined,
  LoadingOutlined,
  PaperClipOutlined,
  AudioOutlined,
  AudioMutedOutlined,
  ThunderboltOutlined
} from '@ant-design/icons';
import { UploadFile } from 'antd/lib/upload/interface';
import aiAssistantService, { AIChatRequest } from '@/services/aiAssistantService';
import './AIAssistantPanel.less';

const { TextArea } = Input;
const { Text, Title } = Typography;

interface Message {
  id: string;
  content: string;
  sender: 'user' | 'ai';
  timestamp: Date;
  type?: 'text' | 'file' | 'voice';
  fileData?: {
    name: string;
    size: string;
    url: string;
  };
  voiceData?: {
    duration: number;
    url: string;
  };
  isTyping?: boolean;
}

interface AIAssistantPanelProps {
  visible?: boolean;
  onClose?: () => void;
}

const AIAssistantPanel: React.FC<AIAssistantPanelProps> = ({ visible, onClose }) => {
  // 默认情况下，初始状态设为false，除非外部传入了true
  const [isOpen, setIsOpen] = useState<boolean>(!!visible);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isStartingSession, setIsStartingSession] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 同步外部visible prop的变化
  useEffect(() => {
    if (typeof visible === 'boolean') {
      setIsOpen(visible);
    }
  }, [visible]);

  // 滚动到底部
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // 启动AI助手会话
  const startSession = async () => {
    setIsStartingSession(true);
    try {
      const result = await aiAssistantService.startSession();
      setSessionId(result.session_id);
      setMessages([{
        id: 'welcome',
        content: '您好！我是您的AI助手，有什么可以帮助您的吗？',
        sender: 'ai',
        timestamp: new Date(),
        type: 'text'
      }]);
    } catch (error) {
      console.error('Failed to start session:', error);
      setMessages([{
        id: 'error',
        content: '无法启动AI助手会话，请稍后重试。',
        sender: 'ai',
        timestamp: new Date(),
        type: 'text'
      }]);
    } finally {
      setIsStartingSession(false);
    }
  };

  // 结束AI助手会话
  const endSession = async (sid: string) => {
    try {
      await aiAssistantService.endSession(sid);
      setSessionId(null);
      setMessages([]);
    } catch (error) {
      console.error('Failed to end session:', error);
    }
  };

  // 发送文本消息到AI助手
  const sendTextMessage = async (data: AIChatRequest) => {
    try {
      setIsLoading(true);
      const result = await aiAssistantService.chat(data);
      
      setMessages(prev => {
        // 移除临时的"正在输入"消息
        const updatedMessages = prev.filter(msg => !msg.isTyping);
        // 添加AI回复
        return [
          ...updatedMessages,
          {
            id: `ai-${Date.now()}`,
            content: result.reply,
            sender: 'ai',
            timestamp: new Date(),
            type: 'text'
          }
        ];
      });
    } catch (error) {
      console.error('AI Chat Error:', error);
      setMessages(prev => {
        // 移除临时的"正在输入"消息
        const updatedMessages = prev.filter(msg => !msg.isTyping);
        return [
          ...updatedMessages,
          {
            id: `error-${Date.now()}`,
            content: '抱歉，AI助手暂时无法响应，请稍后再试。',
            sender: 'ai',
            timestamp: new Date(),
            type: 'text'
          }
        ];
      });
    } finally {
      setIsLoading(false);
    }
  };

  // 发送文件消息
  const sendFileMessage = async (file: File) => {
    setIsUploading(true);
    setUploadProgress(0);
    
    // 模拟上传进度
    const interval = setInterval(() => {
      setUploadProgress(prev => {
        if (prev === null) return 0;
        const newProgress = prev + 10;
        if (newProgress >= 100) {
          clearInterval(interval);
          setTimeout(() => setUploadProgress(null), 500);
          return 100;
        }
        return newProgress;
      });
    }, 200);
    
    // 模拟上传完成
    setTimeout(async () => {
      setIsUploading(false);
      
      // 添加文件消息到列表
      const fileMessage: Message = {
        id: `file-${Date.now()}`,
        content: `已上传文件: ${file.name}`,
        sender: 'user',
        timestamp: new Date(),
        type: 'file',
        fileData: {
          name: file.name,
          size: `${(file.size / 1024 / 1024).toFixed(2)}MB`,
          url: URL.createObjectURL(file)
        }
      };
      
      setMessages(prev => [...prev, fileMessage]);
      
      // 模拟AI处理文件并回复
      setTimeout(async () => {
        const result = await aiAssistantService.chat({
          message: `用户上传了文件: ${file.name}，请帮我处理这个文件。`,
          session_id: sessionId!
        });
        
        // 添加AI回复
        const aiMessage: Message = {
          id: `ai-${Date.now()}`,
          content: result.reply,
          sender: 'ai',
          timestamp: new Date(),
          type: 'text'
        };
        
        setMessages(prev => [...prev, aiMessage]);
      }, 2000);
    }, 2000);
  };

  // 发送语音消息
  const sendVoiceMessage = async (duration: number, audioBlob: Blob) => {
    // 添加语音消息到列表
    const voiceMessage: Message = {
      id: `voice-${Date.now()}`,
      content: `语音消息 (${duration}秒)`,
      sender: 'user',
      timestamp: new Date(),
      type: 'voice',
      voiceData: {
        duration: duration,
        url: URL.createObjectURL(audioBlob)
      }
    };
    
    setMessages(prev => [...prev, voiceMessage]);
    
    // 模拟AI处理语音并回复
    setTimeout(async () => {
      const result = await aiAssistantService.chat({
        message: `用户发送了语音消息（时长: ${duration}秒），请回复相关内容。`,
        session_id: sessionId!
      });
      
      // 添加AI回复
      const aiMessage: Message = {
        id: `ai-${Date.now()}`,
        content: result.reply,
        sender: 'ai',
        timestamp: new Date(),
        type: 'text'
      };
      
      setMessages(prev => [...prev, aiMessage]);
    }, 2000);
  };

  // 处理发送文本消息
  const handleSendText = () => {
    if (!inputValue.trim() || !sessionId || isLoading) return;

    // 添加用户消息到列表
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      content: inputValue,
      sender: 'user',
      timestamp: new Date(),
      type: 'text'
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    
    // 发送消息到AI助手
    sendTextMessage({
      message: inputValue,
      session_id: sessionId
    });
  };

  // 处理文件上传
  const handleFileUpload = (file: UploadFile) => {
    if (file.originFileObj) {
      sendFileMessage(file.originFileObj);
    }
    return false; // 阻止默认上传行为
  };

  // 开始录音
  const startRecording = () => {
    setIsRecording(true);
    setRecordingTime(0);
    
    recordingTimerRef.current = setInterval(() => {
      setRecordingTime(prev => prev + 1);
    }, 1000);
  };

  // 停止录音
  const stopRecording = () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    
    // 模拟录音结束并发送语音消息
    const audioBlob = new Blob([], { type: 'audio/webm' }); // 这里应该是真实的音频数据
    sendVoiceMessage(recordingTime, audioBlob);
    
    setIsRecording(false);
    setRecordingTime(0);
  };

  // 处理回车发送
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendText();
    }
  };

  // 处理开始输入
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputValue(e.target.value);
  };

  // 关闭AI助手面板
  const closePanel = () => {
    if (sessionId) {
      endSession(sessionId);
    }
    setIsOpen(false);
    if (onClose) {
      onClose();
    }
  };

  // 初始化会话
  useEffect(() => {
    if (isOpen && !sessionId && !isStartingSession) {
      startSession();
    }
  }, [isOpen, sessionId, isStartingSession]);

  // 如果不是打开状态，则不渲染面板
  if (!isOpen) {
    // 显示悬浮按钮
    return (
      <FloatButton
        icon={<RobotOutlined />}
        tooltip="AI助手"
        onClick={() => setIsOpen(true)}
        className="ai-assistant-float-btn"
      />
    );
  }

  return (
    <Card
      ref={panelRef}
      title={
        <Space style={{ width: '100%', justifyContent: 'space-between' }}>
          <Space>
            <RobotOutlined /> 
            <span>AI助手</span>
            {sessionId && <Tag color="blue">已连接</Tag>}
            {!sessionId && isStartingSession && <Tag icon={<LoadingOutlined />} color="orange">连接中...</Tag>}
          </Space>
          <Space>
          {/* 新增：打开增强版AI助手的按钮 */}
          <Tooltip title="打开增强版AI助手">
            <Button 
              type="text" 
              icon={<ThunderboltOutlined />} 
              onClick={() => {
                // 这里需要一个方法来打开增强版AI助手
                // 我们可以使用Context或Redux来触发
                window.dispatchEvent(new CustomEvent('open-enhanced-ai-assistant'));
              }}
            />
          </Tooltip>
          <Button 
            type="text" 
            icon={<CloseCircleOutlined />} 
            onClick={closePanel}
          />
        </Space>
      </Space>
    }
      className="ai-assistant-panel"
      style={{
        position: 'fixed',
        top: '20px',
        right: '20px',
        width: '450px',
        height: 'calc(100vh - 40px)',
        zIndex: 1000,
      }}
    >
      <div className="ai-messages-container" style={{ height: 'calc(100% - 150px)', overflowY: 'auto', padding: '16px' }}>
        {messages.length === 0 && !isStartingSession && (
          <div style={{ textAlign: 'center', padding: '40px 20px', color: '#888' }}>
            <RobotOutlined style={{ fontSize: '48px', marginBottom: '16px', color: '#1890ff' }} />
            <Title level={4}>AI助手</Title>
            <p>请输入您的问题，或上传文件、发送语音消息，AI助手将为您提供帮助</p>
          </div>
        )}
        
        {isStartingSession && (
          <div style={{ textAlign: 'center', padding: '20px' }}>
            <Spin tip="正在启动AI助手..." />
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            style={{
              display: 'flex',
              justifyContent: msg.sender === 'user' ? 'flex-end' : 'flex-start',
              marginBottom: '16px',
            }}
          >
            <div style={{ display: 'flex', maxWidth: '85%', gap: '8px' }}>
              {msg.sender === 'ai' && (
                <Avatar 
                  size="small" 
                  icon={<RobotOutlined />} 
                  style={{ backgroundColor: '#52c41a', flexShrink: 0 }} 
                />
              )}
              
              <div
                style={{
                  padding: '12px 16px',
                  borderRadius: '16px',
                  backgroundColor: msg.sender === 'user' ? '#e6f7ff' : '#f0f0f0',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.1)',
                }}
              >
                {msg.type === 'file' && msg.fileData && (
                  <div style={{ marginBottom: '8px' }}>
                    <PaperClipOutlined style={{ marginRight: '8px' }} />
                    <Text strong>{msg.fileData.name}</Text>
                    <br />
                    <Text type="secondary" style={{ fontSize: '12px' }}>{msg.fileData.size}</Text>
                  </div>
                )}
                
                {msg.type === 'voice' && msg.voiceData && (
                  <div style={{ marginBottom: '8px' }}>
                    <AudioOutlined style={{ marginRight: '8px' }} />
                    <Text strong>语音消息</Text>
                    <br />
                    <Text type="secondary" style={{ fontSize: '12px' }}>时长: {msg.voiceData.duration}秒</Text>
                  </div>
                )}
                
                {(msg.type === 'text' || !msg.type) && <Text>{msg.content}</Text>}
                
                <div style={{ fontSize: '11px', color: '#888', marginTop: '4px', textAlign: 'right' }}>
                  {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
              
              {msg.sender === 'user' && (
                <Avatar 
                  size="small" 
                  icon={<UserOutlined />} 
                  style={{ backgroundColor: '#1890ff', flexShrink: 0 }} 
                />
              )}
            </div>
          </div>
        ))}
        
        {isLoading && (
          <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: '16px' }}>
            <div style={{ display: 'flex', maxWidth: '85%', gap: '8px' }}>
              <Avatar 
                size="small" 
                icon={<RobotOutlined />} 
                style={{ backgroundColor: '#52c41a', flexShrink: 0 }} 
              />
              <div
                style={{
                  padding: '12px 16px',
                  borderRadius: '16px',
                  backgroundColor: '#f0f0f0',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <Spin size="small" style={{ marginRight: 8 }} />
                <Text>AI正在思考中...</Text>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
      
      <div className="ai-input-container" style={{ padding: '16px', borderTop: '1px solid #f0f0f0' }}>
        {/* 文件上传和语音录制控件 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
          <Tooltip title="上传文件">
            <Upload
              beforeUpload={handleFileUpload}
              showUploadList={false}
            >
              <Button icon={<PaperClipOutlined />} size="small" />
            </Upload>
          </Tooltip>
          
          <Tooltip title={isRecording ? `录音中... ${recordingTime}s` : "录制语音"}>
            <Button 
              icon={isRecording ? <AudioMutedOutlined /> : <AudioOutlined />} 
              size="small"
              type={isRecording ? "primary" : "default"}
              danger={isRecording}
              onMouseDown={isRecording ? undefined : startRecording}
              onMouseUp={isRecording ? stopRecording : undefined}
              onTouchStart={isRecording ? undefined : startRecording}
              onTouchEnd={isRecording ? stopRecording : undefined}
            >
              {isRecording ? recordingTime : ''}
            </Button>
          </Tooltip>
        </div>
        
        {isUploading && uploadProgress !== null && (
          <div style={{ marginBottom: '8px' }}>
            <Progress percent={uploadProgress} />
            <div style={{ fontSize: '12px', textAlign: 'center' }}>上传中...</div>
          </div>
        )}
        
        {/* 文本输入和发送按钮 */}
        <div style={{ display: 'flex', gap: '8px' }}>
          <TextArea
            value={inputValue}
            onChange={handleInputChange}
            onPressEnter={handleKeyPress}
            placeholder="请输入您的问题，或上传文件、发送语音消息..."
            autoSize={{ minRows: 2, maxRows: 4 }}
            disabled={!sessionId || isLoading || isUploading}
            style={{ marginBottom: '8px' }}
          />
          <Button
            type="primary"
            icon={<SendOutlined />}
            onClick={handleSendText}
            loading={isLoading}
            disabled={!inputValue.trim() || !sessionId || isLoading || isUploading}
            style={{ width: '100px' }}
          >
            发送
          </Button>
        </div>
      </div>
    </Card>
  );
};

export default AIAssistantPanel;
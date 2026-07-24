import { request } from '@/utils/request';
import { BASE_URL } from '@/utils/request';

export interface AISession {
  session_id: string;
  user_id: number;
  message: string;
}

export interface AIChatRequest {
  message: string;
  session_id: string;
}

export interface AIChatResponse {
  reply: string;
  session_id: string;
  request_id: string;
}

export interface AIStreamChatParams {
  session_id: string;
  message: string;
}

class AIAssistantService {
  /**
   * 开始一个新的AI助手会话
   */
  async startSession(): Promise<AISession> {
    return request({
      url: '/crm/ai-assistant/start-session',
      method: 'POST',
    });
  }

  /**
   * 发送聊天消息到AI助手
   */
  async chat(chatData: AIChatRequest): Promise<AIChatResponse> {
    return request({
      url: '/crm/ai-assistant/chat',
      method: 'POST',
      data: chatData,
    });
  }

  /**
   * 结束AI助手会话
   */
  async endSession(sessionId: string): Promise<{ message: string }> {
    return request({
      url: `/crm/ai-assistant/end-session/${sessionId}`,
      method: 'DELETE',
    });
  }

  /**
   * 通过SSE获取AI助手流式响应
   */
  async streamChat(params: AIStreamChatParams): Promise<EventSource> {
    // 对于HttpOnly Cookie认证，不再需要手动处理token
    const url = `${BASE_URL}/api/v1/crm/ai-assistant/stream-chat/${params.session_id}?message=${encodeURIComponent(params.message)}`;
    
    return new EventSource(url, { withCredentials: true });
  }
}

export default new AIAssistantService();
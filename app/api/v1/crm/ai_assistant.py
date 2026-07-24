# d:\官网\CRM系统\app\api\v1\crm\ai_assistant.py
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from app.api.auth import get_current_active_user
from app.models import User
from app.services.crm.session_service import session_service
from app.core.config import settings
from typing import Optional
import json
import os
import uuid
from dashscope import Application
from http import HTTPStatus

router = APIRouter(prefix="/crm/ai-assistant")

@router.post("/start-session")
async def start_ai_session(
    request: Request,
    current_user: User = Depends(get_current_active_user)
):
    """
    开始一个新的AI助手会话
    """
    try:
        # 创建新的AI助手会话
        session_id = session_service.create_session(
            user_id=str(current_user.id),
            business_type="ai_assistant",
            operation_type="start_conversation",
            metadata={"session_type": "ai_assistant"}
        )
        
        return {
            "session_id": session_id,
            "message": "AI助手会话已创建",
            "user_id": current_user.id
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"创建会话失败: {str(e)}")


@router.post("/chat")
async def ai_chat(
    request: Request,
    current_user: User = Depends(get_current_active_user)
):
    """
    AI聊天接口 - 处理单次聊天请求
    """
    try:
        data = await request.json()
        message = data.get("message", "")
        session_id = data.get("session_id", "")
        
        if not message:
            raise HTTPException(status_code=400, detail="消息内容不能为空")
            
        # 验证会话
        session_data = session_service.validate_session(session_id, str(current_user.id))
        if not session_data:
            raise HTTPException(status_code=403, detail="无效的会话ID或会话已过期")
        
        # 配置API密钥
        api_key = os.getenv("DASHSCOPE_API_KEY") or getattr(settings, 'DASHSCOPE_API_KEY', None)
        if not api_key:
            raise HTTPException(status_code=500, detail="AI服务未正确配置API密钥")
        
        # 调用百炼AI应用
        response = Application.call(
            api_key=api_key,
            app_id=getattr(settings, 'BAILIAN_APP_ID', ''),  # 应用ID应该在配置中设置
            prompt=message
        )
        
        if getattr(response, 'status_code') != HTTPStatus.OK:
            raise HTTPException(status_code=500, detail=f"AI服务调用失败: {getattr(response, 'message', '')}")
        
        return {
            "reply": getattr(getattr(response, 'output', None), 'text', ''),
            "session_id": session_id,
            "request_id": getattr(response, 'request_id', ''),
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI聊天处理失败: {str(e)}")


@router.get("/stream-chat/{session_id}")
async def ai_stream_chat(
    session_id: str,
    message: str,
    current_user: User = Depends(get_current_active_user)
):
    """
    AI流式聊天接口 - 使用SSE实现实时消息流
    """
    async def event_generator():
        try:
            # 验证会话
            session_data = session_service.validate_session(session_id, str(current_user.id))
            if not session_data:
                yield {
                    "event": "error",
                    "data": json.dumps({"error": "无效的会话ID或会话已过期"})
                }
                return
            
            # 配置API密钥
            api_key = os.getenv("DASHSCOPE_API_KEY") or getattr(settings, 'DASHSCOPE_API_KEY', None)
            if not api_key:
                yield {
                    "event": "error", 
                    "data": json.dumps({"error": "AI服务未正确配置API密钥"})
                }
                return
            
            # 调用百炼AI应用 - 这里需要根据实际的流式API调用方式修改
            response = Application.call(
                api_key=api_key,
                app_id=getattr(settings, 'BAILIAN_APP_ID', ''),
                prompt=message
            )
            
            if getattr(response, 'status_code') != HTTPStatus.OK:
                yield {
                    "event": "error",
                    "data": json.dumps({"error": f"AI服务调用失败: {getattr(response, 'message', '')}"})
                }
                return
                
            # 流式返回结果
            reply_text = getattr(getattr(response, 'output', None), 'text', '')
            # 模拟流式输出 - 实际应用中应使用真正的流式API
            for i, char in enumerate(reply_text):
                yield f"data: {json.dumps({'text': char, 'index': i})}\n\n"
                
            # 发送完成事件
            yield f"data: {json.dumps({'done': True})}\n\n"
            
        except Exception as e:
            yield f"data: {json.dumps({'error': str(e)})}\n\n"
    
    async def _string_content():
        async for chunk in event_generator():
            if isinstance(chunk, dict):
                yield json.dumps(chunk)
            else:
                yield chunk
    return StreamingResponse(_string_content(), media_type="text/event-stream")


@router.delete("/end-session/{session_id}")
async def end_ai_session(
    session_id: str,
    current_user: User = Depends(get_current_active_user)
):
    """
    结束AI助手会话
    """
    try:
        success = session_service.delete_session(session_id, str(current_user.id))
        if not success:
            raise HTTPException(status_code=404, detail="会话不存在或无权删除")
        
        return {"message": "会话已成功结束"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"结束会话失败: {str(e)}")
# 钉钉Stream服务
"""
钉钉Stream模式服务，用于处理钉钉主动推送的消息
"""
import asyncio
from typing import Optional, Any

from dingtalk_stream import DingTalkStreamClient, Credential, CallbackHandler, CallbackMessage, AckMessage

from app.core.config import settings
from app.services.crm.dingtalk_service import DingTalkService
from app.utils.logger import get_logger

# 使用项目定义的日志服务
logger = get_logger(__name__)


class DingTalkOAuth2Handler(CallbackHandler):
    """处理钉钉OAuth2用户信息推送"""

    def __init__(self, service: 'DingTalkStreamService'):
        super().__init__()
        self._service = service
        self.topic = "dingtalk/oauth2/user_info"

    async def process(self, message: CallbackMessage) -> Any:
        """处理回调消息"""
        try:
            # 验证消息来源
            if not self._service._verify_message_source(message):
                logger.warning("钉钉消息来源验证失败")
                return AckMessage.STATUS_NOT_IMPLEMENT, 'invalid source'

            # 获取授权码
            code = message.data.get("code")
            if not code:
                logger.warning("未收到授权码")
                return AckMessage.STATUS_NOT_IMPLEMENT, 'no auth code'

            # 使用授权码获取用户信息
            user_info = await self._service.dingtalk_service.get_user_info(code)

            # 处理用户信息（复用现有逻辑）
            logger.info(f"处理钉钉用户授权信息: {user_info.get('userid')}")
            return AckMessage.STATUS_OK, 'ok'
        except Exception as e:
            logger.error(f"处理钉钉OAuth2用户信息失败: {e}")
            return AckMessage.STATUS_NOT_IMPLEMENT, str(e)


class DingTalkStreamService:
    """钉钉Stream服务类"""

    def __init__(self):
        self.client_id = settings.DINGTALK_STREAM_CLIENT_ID
        self.client_secret = settings.DINGTALK_STREAM_CLIENT_SECRET
        self.stream_client: Optional[DingTalkStreamClient] = None
        self.dingtalk_service = DingTalkService()
        self.connection_status = "disconnected"
        self.message_count = 0

    def start_stream_client(self):
        """启动Stream客户端"""
        if not settings.ENABLE_DINGTALK_STREAM:
            logger.info("钉钉Stream服务未启用，跳过启动")
            return
        if not self.client_id or not self.client_secret:
            logger.warning("钉钉Stream配置不完整，跳过启动")
            return

        try:
            # 使用 Credential 对象构造客户端
            credential = Credential(self.client_id, self.client_secret)
            self.stream_client = DingTalkStreamClient(credential, logger=logger)

            # 注册回调处理器
            oauth2_handler = DingTalkOAuth2Handler(self)
            self.stream_client.register_callback_handler(
                "dingtalk/oauth2/user_info",
                oauth2_handler
            )

            # 启动客户端
            logger.info("启动钉钉Stream客户端")
            asyncio.create_task(self.stream_client.start())
            self.connection_status = "connected"
        except Exception as e:
            logger.error(f"启动钉钉Stream客户端失败: {e}")
            self.connection_status = "error"

    def _verify_message_source(self, message: CallbackMessage) -> bool:
        """验证消息来源合法性"""
        # 实现消息签名验证逻辑
        # 这里可以使用钉钉提供的签名验证方法
        return True  # 简化处理，实际应实现验证逻辑

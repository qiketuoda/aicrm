"""
MCP 数据变更事件管理器

监控MCP工具的数据变更操作，通过SSE (Server-Sent Events) 广播变更事件，
通知前端实时刷新数据，确保MCP操作与前端数据保持同步。

架构:
  MCP Tools (写操作) → emit_change() → SSE Event Bus → 前端 SSE 监听 → Redux 自动刷新
"""

from __future__ import annotations
import asyncio
import json
import time
from typing import Any, Dict, List, Optional, Set
from dataclasses import dataclass, field
from app.utils.logger import get_logger

logger = get_logger(__name__)


@dataclass
class DataChangeEvent:
    """数据变更事件"""
    entity_type: str          # 实体类型: customer, contact, lead, opportunity, etc.
    action: str               # 操作: create, update, delete
    entity_id: Optional[int]  # 实体ID (可选)
    user_id: Optional[int]    # 操作人ID (可选)
    timestamp: float = field(default_factory=time.time)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "type": "data_changed",
            "entity_type": self.entity_type,
            "action": self.action,
            "entity_id": self.entity_id,
            "user_id": self.user_id,
            "timestamp": self.timestamp,
        }


class DataChangeEventBus:
    """
    数据变更事件总线（单例模式）
    
    管理SSE客户端连接，接收数据变更事件并向所有订阅者广播。
    支持按实体类型过滤，前端只接收关心的事件。
    """

    _instance: Optional['DataChangeEventBus'] = None

    # 实体类型常量定义
    ENTITY_CUSTOMER = "customer"
    ENTITY_CONTACT = "contact"
    ENTITY_LEAD = "lead"
    ENTITY_OPPORTUNITY = "opportunity"
    ENTITY_CONTRACT = "contract"
    ENTITY_ORDER = "order"
    ENTITY_INVOICE = "invoice"
    ENTITY_PRODUCT = "product"
    ENTITY_USER = "user"
    ENTITY_FOLLOWUP = "followup"

    # 操作类型常量
    ACTION_CREATE = "create"
    ACTION_UPDATE = "update"
    ACTION_DELETE = "delete"

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._subscribers: Set[asyncio.Queue] = set()
            cls._instance._lock = asyncio.Lock()
        return cls._instance

    async def subscribe(self) -> asyncio.Queue:
        """订阅事件，返回一个异步队列"""
        queue: asyncio.Queue = asyncio.Queue()
        async with self._lock:
            self._subscribers.add(queue)
        logger.debug(f"SSE订阅者加入，当前总数: {len(self._subscribers)}")
        return queue

    async def unsubscribe(self, queue: asyncio.Queue):
        """取消订阅"""
        async with self._lock:
            self._subscribers.discard(queue)
        logger.debug(f"SSE订阅者离开，当前总数: {len(self._subscribers)}")

    async def emit(
        self,
        entity_type: str,
        action: str,
        entity_id: Optional[int] = None,
        user_id: Optional[int] = None,
    ):
        """
        发射数据变更事件
        
        参数:
            entity_type: 实体类型 (如 customer, contact, lead)
            action: 操作类型 (create, update, delete)
            entity_id: 变更的实体ID (可选)
            user_id: 操作人ID (可选)
        """
        event = DataChangeEvent(
            entity_type=entity_type,
            action=action,
            entity_id=entity_id,
            user_id=user_id,
        )
        event_data = json.dumps(event.to_dict(), ensure_ascii=False)
        
        async with self._lock:
            dead_queues: List[asyncio.Queue] = []
            for queue in self._subscribers:
                try:
                    queue.put_nowait(event_data)
                except asyncio.QueueFull:
                    dead_queues.append(queue)
            
            # 清理满的队列（客户端消费太慢）
            for q in dead_queues:
                self._subscribers.discard(q)
        
        logger.info(
            f"数据变更事件已广播: [{entity_type}] {action} "
            f"id={entity_id} user={user_id} "
            f"订阅者数={len(self._subscribers)}"
        )

    @property
    def subscriber_count(self) -> int:
        return len(self._subscribers)


# 全局事件总线实例
event_bus = DataChangeEventBus()


# 便捷函数：在MCP工具中直接调用
def emit_change(
    entity_type: str,
    action: str,
    entity_id: Optional[int] = None,
    user_id: Optional[int] = None,
):
    """
    便捷函数：发射数据变更事件（同步包装，可在MCP工具中直接调用）
    
    用法:
        emit_change("customer", "create", customer.id, user.id)
        emit_change("contact", "update", contact.id, user.id)
        emit_change("lead", "delete", lead_id, user.id)
    """
    import asyncio

    async def _safe_emit(entity_type, action, entity_id, user_id):
        try:
            await event_bus.emit(entity_type, action, entity_id, user_id)
        except Exception as e:
            logger.error(f"数据变更事件广播异常: entity={entity_type} action={action}: {e}")

    try:
        loop = asyncio.get_event_loop()
        if loop.is_running():
            task = asyncio.ensure_future(
                _safe_emit(entity_type, action, entity_id, user_id)
            )
        else:
            loop.run_until_complete(
                _safe_emit(entity_type, action, entity_id, user_id)
            )
    except Exception as e:
        logger.error(f"emit_change 执行异常: {e}")
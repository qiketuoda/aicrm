# app/services/crm/number_service.py
"""
编号生成服务
用于生成合同编号和订单编号
"""

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime
from app.core.config import settings
from app.models.contracts import Contract
from app.models.orders import Order
from app.utils.logger import get_logger

logger = get_logger(__name__)


class NumberService:
    """编号生成服务类"""
    
    @staticmethod
    async def generate_contract_number(db: AsyncSession) -> str:
        """
        生成合同编号
        
        格式：前缀 + 日期 + 序号
        例如：HT + 年月日 + 4位序号 = HT202602180001
        
        :param db: 数据库会话
        :return: 生成的合同编号
        """
        prefix = settings.CONTRACT_NUMBER_PREFIX
        try:
            # 获取配置
            date_format = settings.CONTRACT_NUMBER_DATE_FORMAT
            sequence_length = settings.CONTRACT_NUMBER_SEQUENCE_LENGTH
            
            # 获取当前日期字符串
            date_str = datetime.now().strftime(date_format)
            
            # 构建查询条件：查找今天创建的合同
            date_pattern = f"{prefix}{date_str}%"
            
            # 查询今天最大的合同编号
            stmt = select(func.max(Contract.contract_number)).where(
                Contract.contract_number.like(date_pattern)
            )
            result = await db.execute(stmt)
            max_number = result.scalar_one_or_none()
            
            # 计算下一个序号
            if max_number:
                # 提取序号部分
                sequence_str = max_number[len(prefix) + len(date_str):]
                try:
                    sequence = int(sequence_str) + 1
                except ValueError:
                    sequence = 1
            else:
                sequence = 1
            
            # 格式化序号，补前导零
            sequence_formatted = str(sequence).zfill(sequence_length)
            
            # 组装最终的合同编号
            contract_number = f"{prefix}{date_str}{sequence_formatted}"
            
            logger.info(f"生成合同编号: {contract_number}")
            return contract_number
            
        except Exception as e:
            logger.error(f"生成合同编号失败: {str(e)}", exc_info=True)
            # 如果生成失败，使用一个备用的编号
            prefix = prefix or settings.CONTRACT_NUMBER_PREFIX or "HT"
            backup_number = f"{prefix}{datetime.now().strftime('%Y%m%d%H%M%S')}"
            logger.warning(f"使用备用合同编号: {backup_number}")
            return backup_number
    
    @staticmethod
    async def generate_order_number(db: AsyncSession) -> str:
        """
        生成订单编号
        
        格式：前缀 + 日期 + 序号
        例如：DD + 年月日 + 4位序号 = DD202602180001
        
        :param db: 数据库会话
        :return: 生成的订单编号
        """
        prefix = ""
        try:
            # 获取配置
            prefix = settings.ORDER_NUMBER_PREFIX
            date_format = settings.ORDER_NUMBER_DATE_FORMAT
            sequence_length = settings.ORDER_NUMBER_SEQUENCE_LENGTH
            
            # 获取当前日期字符串
            date_str = datetime.now().strftime(date_format)
            
            # 构建查询条件：查找今天创建的订单
            date_pattern = f"{prefix}{date_str}%"
            
            # 查询今天最大的订单编号
            stmt = select(func.max(Order.order_number)).where(
                Order.order_number.like(date_pattern)
            )
            result = await db.execute(stmt)
            max_number = result.scalar_one_or_none()
            
            # 计算下一个序号
            if max_number:
                # 提取序号部分
                sequence_str = max_number[len(prefix) + len(date_str):]
                try:
                    sequence = int(sequence_str) + 1
                except ValueError:
                    sequence = 1
            else:
                sequence = 1
            
            # 格式化序号，补前导零
            sequence_formatted = str(sequence).zfill(sequence_length)
            
            # 组装最终的订单编号
            order_number = f"{prefix}{date_str}{sequence_formatted}"
            
            logger.info(f"生成订单编号: {order_number}")
            return order_number
            
        except Exception as e:
            logger.error(f"生成订单编号失败: {str(e)}", exc_info=True)
            # 如果生成失败，使用一个备用的编号
            prefix = prefix or settings.ORDER_NUMBER_PREFIX or "DD"
            backup_number = f"{prefix}{datetime.now().strftime('%Y%m%d%H%M%S')}"
            logger.warning(f"使用备用订单编号: {backup_number}")
            return backup_number


# 创建单例实例
number_service = NumberService()
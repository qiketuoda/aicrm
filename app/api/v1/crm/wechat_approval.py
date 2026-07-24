# 新建文件：d:\官网\CRM系统\app\api\v1\crm\wechat_approval.py
"""企微自建应用审批回调API"""

from fastapi import APIRouter, Request, HTTPException, status, Depends, Query, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import xml.etree.ElementTree as ET
from datetime import datetime
from typing import Optional, Any
from urllib.parse import unquote

from app.database import get_db
from app.core.deps import get_current_user
from app.models.users import User
from app.models.contracts import Contract, ContractApproval
from app.services.crm.contract_service import contract_service
from app.utils.logger import get_logger
from app.core.config import settings
from app.utils.wechat_crypto import WeChatCrypto

logger = get_logger(__name__)

router = APIRouter(prefix="/crm/wechat", tags=["企微审批回调"])

from pydantic import BaseModel, Field


class InitiateApprovalRequest(BaseModel):
    """发起审批请求"""
    approval_third_no: str = Field(..., description="企微审批单号")
    approval_template_id: str = Field(..., description="审批模板ID")


def parse_xml(xml_string: str) -> dict[str, Any]:
    """解析XML数据"""
    root = ET.fromstring(xml_string)
    result = {}
    for child in root:
        result[child.tag] = child.text
    return result


# async def update_contract_from_approval(
#     db: AsyncSession,
#     third_no: str,
#     open_sp_status: str,
#     approval_data: dict
# ):
#     """根据审批回调更新合同状态"""
#     try:
#         # 解析third_no获取合同ID，格式：contract_{合同ID}_{timestamp}
#         if not third_no.startswith("contract_"):
#             logger.warning(f"无效的审批单号格式: {third_no}")
#             return None
        
#         # 分割并获取合同ID
#         parts = third_no.split("_")
#         if len(parts) < 2:
#             logger.warning(f"无效的审批单号格式: {third_no}")
#             return None
        
#         try:
#             contract_id = int(parts[1])
#         except ValueError:
#             logger.warning(f"无效的合同ID格式: {third_no}")
#             return None
        
#         # 查找合同
#         result = await db.execute(select(Contract).where(Contract.id == contract_id))
#         contract = result.scalar_one_or_none()
        
#         if not contract:
#             logger.warning(f"未找到合同: {contract_id}")
#             return None
        
#         # 企微状态映射到CRM状态
#         status_mapping = {
#             "1": "pending_approval",  # 审批中
#             "2": "approved",          # 已通过
#             "3": "draft",             # 已驳回，退回草稿
#             "4": "draft"              # 已撤销，退回草稿
#         }
        
#         new_status = status_mapping.get(open_sp_status, contract.status)
        
#         # 更新合同状态
#         contract.status = new_status  # type: ignore
        
#         # 如果审批单号还没有设置，设置一下
#         approval_third_no_val = getattr(contract, 'approval_third_no', None)
#         if not approval_third_no_val:
#             contract.approval_third_no = third_no  # type: ignore
        
#         # 创建审批记录
#         approval_record = ContractApproval(
#             contract_id=contract_id,
#             approval_system="wechat_work",
#             approval_id=approval_data.get("ThirdNo", ""),
#             approval_status=new_status,
#             result="已审批" if open_sp_status == "2" else "已拒绝" if open_sp_status == "3" else "待审批",
#             approver=approval_data.get("ApplyUserId", ""),
#             approval_date=datetime.utcnow(),
#             comments=approval_data.get("ApplyUserId", "")
#         )
        
#         db.add(approval_record)
#         await db.commit()
#         await db.refresh(contract)
        
#         logger.info(f"合同 {contract_id} 审批状态已更新为: {new_status}")
#         return contract
        
#     except Exception as e:
#         await db.rollback()
#         logger.error(f"更新合同审批状态失败: {str(e)}")
#         raise


async def update_contract_from_approval(
    db: AsyncSession,
    third_no: str,
    open_sp_status: str,
    approval_data: dict[str, Any]
):
    """根据审批回调更新合同状态"""
    try:
        # 解析third_no获取合同ID，格式：contract_{合同ID}_{timestamp}
        if not third_no.startswith("contract_"):
            logger.warning(f"无效的审批单号格式: {third_no}")
            return None
        
        # 分割并获取合同ID
        parts = third_no.split("_")
        if len(parts) < 2:
            logger.warning(f"无效的审批单号格式: {third_no}")
            return None
        
        try:
            contract_id = int(parts[1])
        except ValueError:
            logger.warning(f"无效的合同ID格式: {third_no}")
            return None
        
        # 查找合同
        result = await db.execute(select(Contract).where(Contract.id == contract_id))
        contract = result.scalar_one_or_none()
        
        if not contract:
            logger.warning(f"未找到合同: {contract_id}")
            return None
        
        # 企微状态映射到CRM状态
        status_mapping = {
            "1": "pending_approval",  # 审批中
            "2": "approved",          # 已通过
            "3": "rejected",          # 已驳回
            "4": "cancelled"          # 已撤销
        }
        
        new_status = status_mapping.get(open_sp_status, getattr(contract, 'status'))
        
        # 更新合同状态
        setattr(contract, 'status', new_status)
        
        # 如果审批单号还没有设置，设置一下
        approval_third_no_val = getattr(contract, 'approval_third_no', None)
        if not approval_third_no_val:
            setattr(contract, 'approval_third_no', third_no)
        
        # 创建审批记录
        approval_record = ContractApproval(
            contract_id=contract_id,
            approval_system="wechat_work",
            approval_id=approval_data.get("ThirdNo", ""),
            approval_status=new_status,
            result="已通过" if open_sp_status == "2" else "已驳回" if open_sp_status == "3" else "已撤销" if open_sp_status == "4" else "审批中",
            approver=approval_data.get("ApplyUserId", ""),
            approval_date=datetime.utcnow(),
            comments=approval_data.get("Comments", "")
        )
        
        db.add(approval_record)
        await db.commit()
        await db.refresh(contract)
        
        logger.info(f"合同 {contract_id} 审批状态已更新为: {new_status}")
        return contract
        
    except Exception as e:
        await db.rollback()
        logger.error(f"更新合同审批状态失败: {str(e)}")
        raise


async def initiate_contract_approval(
    db: AsyncSession,
    contract_id: int,
    approval_third_no: str,
    approval_template_id: str,
    current_user: User
):
    """发起审批成功后更新合同信息"""
    try:
        # 查找合同
        result = await db.execute(select(Contract).where(Contract.id == contract_id))
        contract = result.scalar_one_or_none()
        
        if not contract:
            logger.warning(f"未找到合同: {contract_id}")
            return None
        
        # 检查权限
        user_type = getattr(current_user, '_user_type', '')
        is_admin = user_type == "admin" or getattr(current_user, 'is_superuser', False)
        contract_assigned_to = getattr(contract, 'assigned_to', None)
        if not is_admin and contract_assigned_to != getattr(current_user, 'id'):
            logger.warning(f"用户 {getattr(current_user, 'id')} 没有权限更新合同 {contract_id}")
            return None
        
        # 更新合同审批信息
        setattr(contract, 'approval_third_no', approval_third_no)
        setattr(contract, 'approval_template_id', approval_template_id)
        setattr(contract, 'approval_initiated_at', datetime.utcnow())
        setattr(contract, 'status', Contract.STATUS_PENDING_APPROVAL)
        setattr(contract, 'updated_at', datetime.utcnow())
        
        # 创建审批记录
        approval_record = ContractApproval(
            contract_id=contract_id,
            approval_system="wechat_work",
            approval_id=approval_third_no,
            approval_status="待审批",
            result="待审批",
            approver=current_user.username or current_user.user_id or "",
            approval_date=datetime.utcnow(),
            comments="发起审批"
        )
        
        db.add(approval_record)
        await db.commit()
        await db.refresh(contract)
        
        logger.info(f"合同 {contract_id} 发起审批成功，审批单号: {approval_third_no}")
        return contract
        
    except Exception as e:
        await db.rollback()
        logger.error(f"发起审批更新合同信息失败: {str(e)}")
        raise


@router.get("/approval-callback", summary="企微回调URL验证")
async def wechat_approval_callback_verify(
    msg_signature: Optional[str] = Query(None, description="消息签名"),
    timestamp: Optional[str] = Query(None, description="时间戳"),
    nonce: Optional[str] = Query(None, description="随机字符串"),
    echostr: Optional[str] = Query(None, description="加密的随机字符串")
):
    """
    企微回调URL验证接口 - 完整签名验证版本
    """
    try:
        logger.info(f"=== 收到企微回调URL验证请求 ===")
        logger.info(f"msg_signature: {msg_signature}")
        logger.info(f"timestamp: {timestamp}")
        logger.info(f"nonce: {nonce}")
        logger.info(f"echostr: {echostr}")
        
        if not echostr:
            logger.warning("没有echostr参数")
            return Response(content="success", media_type="text/plain")
        
        # URL解码echostr
        from urllib.parse import unquote
        echostr = unquote(echostr) if echostr else echostr
        logger.info(f"URL解码后的echostr: {echostr}")
        
        # 检查是否配置了Token和EncodingAESKey
        if not settings.WECHAT_WORK_CALLBACK_TOKEN or not settings.WECHAT_WORK_ENCODING_AES_KEY:
            logger.warning("未配置企微回调Token或EncodingAESKey，使用兼容模式直接返回echostr")
            logger.info(f"返回echostr: {echostr}")
            return Response(content=echostr, media_type="text/plain")
        
        # 初始化加解密工具
        crypto = WeChatCrypto()
        
        # 验证并解密echostr
        logger.info("开始验证签名并解密echostr...")
        if msg_signature is None or timestamp is None or nonce is None:
            logger.warning("企微回调验证缺少必要参数，使用兼容模式")
            return Response(content=echostr or "success", media_type="text/plain")
        decrypted_echostr = crypto.verify_url(msg_signature, timestamp, nonce, echostr)
        
        logger.info(f"签名验证成功，解密后的echostr: {decrypted_echostr}")
        logger.info(f"返回解密后的echostr: {decrypted_echostr}")
        return Response(content=decrypted_echostr, media_type="text/plain")
        
    except Exception as e:
        logger.error(f"企微回调URL验证失败: {str(e)}", exc_info=True)
        # 验证失败时，尝试直接返回echostr（兼容模式）
        try:
            from urllib.parse import unquote
            decoded_echostr = unquote(echostr) if echostr else "success"
            logger.warning(f"验证失败，使用兼容模式返回echostr: {decoded_echostr}")
            return Response(content=decoded_echostr, media_type="text/plain")
        except:
            return Response(content="success", media_type="text/plain")


@router.post("/approval-callback", summary="企微审批状态回调")
async def wechat_approval_callback(
    request: Request,
    msg_signature: Optional[str] = Query(None, description="消息签名"),
    timestamp: Optional[str] = Query(None, description="时间戳"),
    nonce: Optional[str] = Query(None, description="随机字符串"),
    db: AsyncSession = Depends(get_db)
):
    """
    接收企微审批状态变化回调
    
    企微会POST XML格式的回调数据到这个接口
    """
    try:
        # 读取请求体
        body = await request.body()
        xml_string = body.decode("utf-8")
        
        logger.info(f"收到企微审批回调: {xml_string}")
        
        # 如果配置了加解密，则先解密消息
        if settings.WECHAT_WORK_CALLBACK_TOKEN and settings.WECHAT_WORK_ENCODING_AES_KEY:
            if msg_signature and timestamp and nonce:
                try:
                    crypto = WeChatCrypto()
                    # 解析XML获取Encrypt
                    encrypt_data = parse_xml(xml_string)
                    encrypt_msg = encrypt_data.get("Encrypt", "")
                    if encrypt_msg:
                        xml_string = crypto.decrypt_message(msg_signature, timestamp, nonce, encrypt_msg)
                        logger.info(f"解密后的消息: {xml_string}")
                except Exception as e:
                    logger.error(f"解密消息失败，使用原始消息: {e}")
        
        # 解析XML
        callback_data = parse_xml(xml_string)
        
        # 检查事件类型
        event = callback_data.get("Event", "")
        if event != "open_approval_change":
            logger.warning(f"非审批回调事件: {event}")
            return {"code": 200, "message": "success"}
        
        # 提取关键信息
        third_no = callback_data.get("ThirdNo", "")
        open_sp_status = callback_data.get("OpenSpStatus", "")
        
        if not third_no:
            logger.warning("回调数据缺少ThirdNo")
            return {"code": 200, "message": "success"}
        
        # 更新合同状态
        await update_contract_from_approval(db, third_no, open_sp_status, callback_data)
        
        # 返回成功响应（企微期望的格式）
        return {"code": 200, "message": "success"}
        
    except Exception as e:
        logger.error(f"处理企微审批回调失败: {str(e)}")
        # 即使失败也要返回200，避免企微重试
        return {"code": 200, "message": "success"}


@router.post("/contracts/{contract_id}/initiate-approval", summary="发起审批后更新合同信息")
async def initiate_approval_update(
    contract_id: int,
    approval_data: InitiateApprovalRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    发起审批成功后更新合同信息
    
    :param contract_id: 合同ID
    :param approval_data: 审批信息数据
    :param db: 数据库会话
    :param current_user: 当前登录用户
    :return: 更新后的合同信息
    """
    try:
        logger.info(f"开始更新合同 {contract_id} 的审批信息")
        
        # 更新合同审批信息
        contract = await initiate_contract_approval(
            db,
            contract_id,
            approval_data.approval_third_no,
            approval_data.approval_template_id,
            current_user
        )
        
        if not contract:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="合同不存在或权限不足"
            )
        
        logger.info(f"合同 {contract_id} 审批信息更新成功")
        
        return {
            "code": 200,
            "message": "合同审批信息更新成功",
            "data": contract
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"更新合同审批信息异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"更新合同审批信息异常: {str(e)}"
        )
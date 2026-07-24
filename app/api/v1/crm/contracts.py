"""合同管理API接口"""

from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Response
from typing import Optional,List
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, func
from decimal import Decimal
import os

from app.database import get_db
from app.core.deps import get_current_user
from app.models.users import User
from app.models.contracts import Contract, ContractAttachment
from app.models.contracts import Contract as ContractModel
from app.schemas.contracts import (
    ContractCreate, ContractUpdate, 
    ContractQuery, ContractResponse,ContractResponseData,
    ContractListData, ContractListResponse,
    ContractAttachmentCreate, ContractAttachmentResponse,
    ContractApprovalCreate, ContractApprovalResponse,
    ContractCreateWithAttachments,ContractAttachmentResponseData,
    OrderIdsRequest
)
from app.schemas.contacts import ContactIdsRequest, Contact
from app.schemas.orders import Order
from app.services.crm.contract_service import contract_service
from app.services.admin.permission_service import FineGrainedPermissionService
from app.services.crm.file_service import file_service
from app.utils.logger import get_logger
from app.services.crm import BusinessConstantsService
from app.core.config import settings


logger = get_logger(__name__)

router = APIRouter(prefix="/crm", tags=["CRM合同管理api"])


@router.post("/contracts", response_model=ContractResponse, summary="创建合同")
async def create_contract(
    contract_data: ContractCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    创建新合同
    
    :param contract_data: 合同创建数据
    :param db: 数据库会话
    :param current_user: 当前登录用户
    :return: 创建的合同信息
    """
    try:
        # 创建合同
        contract = await contract_service.create_contract(db, contract_data, current_user)
        
        return {
            "code": 200,
            "message": "合同创建成功",
            "data": contract
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"创建合同异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"创建合同异常: {str(e)}"
        )


@router.get("/contracts/{contract_id}", response_model=ContractResponse, summary="获取合同详情")
async def get_contract(
    contract_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    获取合同详情
    
    :param contract_id: 合同ID
    :param db: 数据库会话
    :param current_user: 当前登录用户
    :return: 合同详情
    """
    try:
        user_type = getattr(current_user, '_user_type', 'crm')
        
        # 检查数据权限
        has_permission = await FineGrainedPermissionService.check_data_permission(
            getattr(current_user, 'id'), "contract", contract_id, ContractModel, db, user_type
        )
        if not has_permission:
            raise HTTPException(status_code=403, detail="权限不足")
        
        contract = await contract_service.get_contract(db, contract_id)
        
        if not contract:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="合同不存在"
            )
        
        return {
            "code": 200,
            "message": "获取合同详情成功",
            "data": contract
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"获取合同详情异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"获取合同详情异常: {str(e)}"
        )


@router.get("/contracts", response_model=List[ContractResponseData])
async def list_contracts(
    skip: int = 0, 
    limit: int = settings.LIST_API_DEFAULT_LIMIT_CONTRACT or 1000,
    search: Optional[str] = None,
    status: Optional[str] = None,
    customer_id: Optional[int] = None,
    contract_number: Optional[str] = None,
    name: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    signing_start_date: Optional[str] = None,
    signing_end_date: Optional[str] = None,
    min_amount: Optional[float] = None,
    max_amount: Optional[float] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    response: Response = Response()
):
    """
    获取合同列表（支持分页和筛选）
    
    :param skip: 跳过的记录数
    :param limit: 返回的记录数
    :param search: 搜索关键词
    :param status: 合同状态
    :param customer_id: 客户ID
    :param contract_number: 合同编号
    :param name: 合同名称
    :param start_date: 创建日期开始
    :param end_date: 创建日期结束
    :param signing_start_date: 签署日期开始
    :param signing_end_date: 签署日期结束
    :param min_amount: 最小金额
    :param max_amount: 最大金额
    :param db: 数据库会话
    :param current_user: 当前登录用户
    :param response: 响应对象
    :return: 合同列表
    """
    try:
        # 获取基础查询
        base_query = select(ContractModel)

        # 应用搜索过滤
        if search:
            base_query = await contract_service.apply_search_filter(base_query, search)
            
        # 应用状态过滤
        if status:
            base_query = await contract_service.apply_status_filter(base_query, status)
            
        # 应用客户ID过滤
        if customer_id:
            base_query = base_query.where(ContractModel.customer_id == customer_id)
            
        # 应用合同编号过滤
        if contract_number:
            base_query = base_query.where(ContractModel.contract_number.contains(contract_number))
            
        # 应用合同名称过滤
        if name:
            base_query = base_query.where(ContractModel.name.contains(name))
            
        # 应用创建日期范围过滤
        if start_date or end_date:
            base_query = await contract_service.apply_date_range_filter(base_query, start_date, end_date)
            
        # 应用签署日期范围过滤
        if signing_start_date or signing_end_date:
            base_query = await contract_service.apply_signing_date_range_filter(base_query, signing_start_date, signing_end_date)
            
        # 应用金额范围过滤
        if min_amount is not None or max_amount is not None:
            base_query = await contract_service.apply_amount_range_filter(base_query, min_amount, max_amount)
        
        # 应用数据范围过滤
        user_type = getattr(current_user, '_user_type', 'crm')
        filtered_query = await FineGrainedPermissionService.filter_by_data_scope(
            base_query, getattr(current_user, 'id'), "contract", ContractModel, user_type
        )
        
        # 计算总数
        count_query = select(func.count()).select_from(filtered_query.subquery())
        count_result = await db.execute(count_query)
        total = count_result.scalar()
        
        # 设置响应头，传递总数信息
        response.headers['X-Total-Count'] = str(total)
        response.headers['X-Page'] = str(skip // limit + 1)
        response.headers['X-Page-Size'] = str(limit)
            
        # 应用分页
        filtered_query = filtered_query.offset(skip).limit(limit)
        
        # 执行查询
        result = await db.execute(filtered_query)
        contracts = result.scalars().all()
        
        return contracts
    except Exception as e:
        logger.error(f"获取合同列表异常: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail=f"获取合同列表异常: {str(e)}"
        )


@router.put("/contracts/{contract_id}", response_model=ContractResponse, summary="更新合同")
async def update_contract(
    contract_id: int,
    contract_data: ContractUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    更新合同信息
    
    :param contract_id: 合同ID
    :param contract_data: 合同更新数据
    :param db: 数据库会话
    :param current_user: 当前登录用户
    :return: 更新后的合同信息
    """
    try:
        contract = await contract_service.update_contract(db, contract_id, contract_data, current_user)
        
        if not contract:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="合同不存在"
            )
        
        return {
            "code": 200,
            "message": "合同更新成功",
            "data": contract
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"更新合同异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"更新合同异常: {str(e)}"
        )


@router.delete("/contracts/{contract_id}", summary="删除合同")
async def delete_contract(
    contract_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    删除合同
    
    :param contract_id: 合同ID
    :param db: 数据库会话
    :param current_user: 当前登录用户
    :return: 删除结果
    """
    try:
        result = await contract_service.delete_contract(db, contract_id, current_user)
        
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="合同不存在"
            )
        
        return {
            "code": 200,
            "message": "合同删除成功"
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"删除合同异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"删除合同异常: {str(e)}"
        )


@router.post("/contracts/{contract_id}/attachments", response_model=ContractAttachmentResponse, summary="添加合同附件")
async def add_contract_attachment(
    contract_id: int,
    attachment_data: ContractAttachmentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    为合同添加附件
    
    :param contract_id: 合同ID
    :param attachment_data: 附件数据
    :param db: 数据库会话
    :param current_user: 当前登录用户
    :return: 添加的附件信息
    """
    try:
        # 验证合同是否存在
        contract = await contract_service.get_contract_by_id(db, contract_id)
        if not contract:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="合同不存在"
            )
        
        # 检查权限
        if getattr(contract, 'assigned_to') != getattr(current_user, 'id'):
            # 这里应该检查是否为管理员或有权限的用户
            pass
        
        # 添加附件
        attachment = await contract_service.add_attachment(db, attachment_data, current_user)
        
        return {
            "code": 200,
            "message": "附件添加成功",
            "data": attachment
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"添加合同附件异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"添加合同附件异常: {str(e)}"
        )


@router.post("/contracts/{contract_id}/attachments/upload", summary="上传合同附件文件")
async def upload_contract_attachment(
    contract_id: int,
    file: UploadFile = File(...),
    description: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    上传合同附件文件
    
    :param contract_id: 合同ID
    :param file: 上传的文件
    :param description: 文件描述
    :param db: 数据库会话
    :param current_user: 当前登录用户
    :return: 上传结果
    """
    try:
        # 验证合同是否存在
        contract = await contract_service.get_contract_by_id(db, contract_id)
        if not contract:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="合同不存在"
            )
        
        # 检查权限
        if getattr(contract, 'assigned_to') != getattr(current_user, 'id'):
            # 这里应该检查是否为管理员或有权限的用户
            pass
        
        # 读取文件内容
        contents = await file.read()
        
        # 上传文件（传递用户ID）
        attachment = await contract_service.upload_attachment_file(
            file_data=contents,
            filename=file.filename or "unnamed_file",
            contract_id=contract_id,
            current_user=current_user,
            description=description,
            user_id=str(current_user.user_id)
        )
        
        # 保存附件记录到数据库
        db.add(attachment)
        await db.commit()
        await db.refresh(attachment)
        
        return {
            "code": 200,
            "message": "文件上传成功",
            "data": {
                "id": attachment.id,
                "name": attachment.name,
                "storage_path": attachment.storage_path,
                "file_size": attachment.file_size,
                "file_type": attachment.file_type,
                "description": attachment.description,
                "uploaded_by": attachment.uploaded_by,
                "uploaded_at": attachment.uploaded_at
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        logger.error(f"上传合同附件文件异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"上传合同附件文件异常: {str(e)}"
        )


@router.get("/contracts/{contract_id}/attachments", response_model=dict, summary="获取合同附件列表")
async def get_contract_attachments(
    contract_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    获取合同附件列表
    
    :param contract_id: 合同ID
    :param db: 数据库会话
    :param current_user: 当前登录用户
    :return: 附件列表
    """
    try:
        # 验证合同是否存在
        contract = await contract_service.get_contract_by_id(db, contract_id)
        if not contract:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="合同不存在"
            )
        
        # 检查权限
        if getattr(contract, 'assigned_to') != getattr(current_user, 'id'):
            # 这里应该检查是否为管理员或有权限的用户
            pass
        
        # 获取附件列表
        attachments = await contract_service.get_contract_attachments(db, contract_id)
        
        # 将ContractAttachment对象转换为ContractAttachmentResponseData对象
        attachment_responses = []
        for attachment in attachments:
            attachment_responses.append(ContractAttachmentResponseData(
                id=getattr(attachment, 'id'),
                contract_id=getattr(attachment, 'contract_id'),
                name=getattr(attachment, 'name'),
                storage_path=getattr(attachment, 'storage_path'),
                file_size=getattr(attachment, 'file_size'),
                file_type=getattr(attachment, 'file_type'),
                description=getattr(attachment, 'description'),
                uploaded_by=getattr(attachment, 'uploaded_by'),
                uploaded_at=getattr(attachment, 'uploaded_at')
            ))
        
        return {
            "code": 200,
            "message": "获取附件列表成功",
            "data": {
                "items": attachment_responses,
                "total": len(attachment_responses)
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"获取合同附件列表异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"获取合同附件列表异常: {str(e)}"
        )


@router.get("/contracts/attachments/{attachment_id}/download", summary="下载合同附件文件")
async def download_contract_attachment(
    attachment_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    下载合同附件文件
    
    :param attachment_id: 附件ID
    :param db: 数据库会话
    :param current_user: 当前登录用户
    :return: 文件下载响应
    """
    try:
        logger.info(f"开始下载合同附件: attachment_id={attachment_id}")
        
        # 获取附件记录
        stmt = select(ContractAttachment).where(ContractAttachment.id == attachment_id)
        result = await db.execute(stmt)
        attachment = result.scalar_one_or_none()
        if not attachment:
            logger.warning(f"合同附件不存在: attachment_id={attachment_id}")
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="附件不存在"
            )
        
        logger.info(f"找到合同附件: {attachment.name}, storage_path={attachment.storage_path}")
        
        # 检查权限
        contract = await contract_service.get_contract_by_id(db, getattr(attachment, 'contract_id'))
        if not contract:
            logger.warning(f"合同不存在: contract_id={attachment.contract_id}")
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="合同不存在"
            )
        
        # 检查用户权限：管理员或负责人可以下载
        is_admin = bool(getattr(current_user, 'is_admin') or getattr(current_user, 'is_superuser'))
        if not is_admin and getattr(contract, 'assigned_to') != getattr(current_user, 'id'):
            logger.warning(f"用户无权限下载合同附件: user_id={getattr(current_user, 'id')}, contract_id={getattr(attachment, 'contract_id')}")
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="无权限下载该附件"
            )
        
        # 获取文件内容（传递用户ID以支持新模式）
        logger.info(f"开始获取文件内容: storage_path={attachment.storage_path}")
        content = contract_service.get_attachment_file(str(attachment.storage_path), user_id=str(getattr(current_user, 'user_id')))
        if content is None:
            logger.error(f"获取文件内容失败: storage_path={attachment.storage_path}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="获取文件内容失败"
            )
        
        logger.info(f"成功获取文件内容，大小: {len(content)} bytes")
        
        # 对文件名进行URL编码，避免中文文件名乱码
        from urllib.parse import quote
        encoded_filename = quote(str(attachment.name))
        
        # 返回文件流
        from fastapi.responses import StreamingResponse
        return StreamingResponse(
            iter([content]),
            media_type="application/octet-stream",
            headers={"Content-Disposition": f"attachment; filename*=UTF-8''{encoded_filename}"}
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"下载合同附件文件异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"下载合同附件文件异常: {str(e)}"
        )


@router.delete("/contracts/attachments/{attachment_id}", summary="删除合同附件")
async def delete_contract_attachment(
    attachment_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    删除合同附件
    
    :param attachment_id: 附件ID
    :param db: 数据库会话
    :param current_user: 当前登录用户
    :return: 删除结果
    """
    try:
        result = await contract_service.delete_attachment(db, attachment_id, current_user)
        
        if not result:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="附件不存在"
            )
        
        return {
            "code": 200,
            "message": "附件删除成功"
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"删除合同附件异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"删除合同附件异常: {str(e)}"
        )


@router.post("/contracts/{contract_id}/approvals", response_model=ContractApprovalResponse, summary="添加审批记录")
async def add_contract_approval(
    contract_id: int,
    approval_data: ContractApprovalCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    为合同添加审批记录
    
    :param contract_id: 合同ID
    :param approval_data: 审批记录数据
    :param db: 数据库会话
    :param current_user: 当前登录用户
    :return: 添加的审批记录信息
    """
    try:
        # 验证合同是否存在
        contract = await contract_service.get_contract_by_id(db, contract_id)
        if not contract:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="合同不存在"
            )
        
        # 添加审批记录
        approval = await contract_service.add_approval_record(db, approval_data)
        
        # 根据审批结果更新合同状态
        approval_result = getattr(approval, 'result')
        if approval_result:
            contract_service.update_contract_status_from_approval(db, contract_id, approval_result)
        
        return {
            "code": 200,
            "message": "审批记录添加成功",
            "data": approval
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"添加合同审批记录异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"添加合同审批记录异常: {str(e)}"
        )


# 获取合同相关常量字段
@router.get("/contracts/constants")
async def get_contract_constants(db: AsyncSession = Depends(get_db)):
    """获取合同相关常量"""
    statuses = await BusinessConstantsService.get_contract_statuses(db)
    
    return {
        "statuses": statuses
    }


@router.post("/contracts/create-with-attachments", response_model=ContractResponse, summary="创建带附件的合同")
async def create_contract_with_attachments(
    request_data: ContractCreateWithAttachments,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    创建合同并关联临时附件
    """
    try:
        # 提取合同数据和附件数据
        contract_data = ContractCreate(
            contract_number=request_data.contract_number,
            name=request_data.name,
            description=request_data.description,
            amount=Decimal(str(request_data.amount)),
            currency=request_data.currency,
            signing_date=request_data.signing_date,
            effective_date=request_data.effective_date,
            expiration_date=request_data.expiration_date,
            customer_id=request_data.customer_id,
            opportunity_id=request_data.opportunity_id,
            contact_id=request_data.contact_id,
            assigned_to=request_data.assigned_to,
            status=request_data.status
        )
        
        # 检查合同编号是否已存在
        stmt = select(Contract).where(
            Contract.contract_number == contract_data.contract_number
        )
        result = await db.execute(stmt)
        existing_contract = result.scalar_one_or_none()
        
        if existing_contract:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="合同编号已存在"
            )
        
        # 使用服务层的带附件创建方法
        # 将TempFile对象转换为dict，因为服务层方法期望的是dict
        temp_attachments = []
        if request_data.temp_attachments:
            for temp_file in request_data.temp_attachments:
                temp_attachments.append(temp_file.model_dump())
        
        contract = await contract_service.create_contract_with_attachments(
            contract_data, 
            temp_attachments, 
            current_user
        )
        
        return {
            "code": 200,
            "message": "合同创建成功",
            "data": contract
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"创建带附件的合同异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"创建带附件的合同异常: {str(e)}"
        )


# 新增：合同关联联系人相关接口
@router.post("/contracts/{contract_id}/contacts")
async def associate_contacts_with_contract(
    contract_id: int,
    request: ContactIdsRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """批量关联联系人到合同"""
    result = await contract_service.associate_contacts_with_contract(db, contract_id, request.contact_ids)
    return {"message": "Contacts associated with contract successfully", "result": result}


@router.delete("/contracts/{contract_id}/contacts")
async def remove_contacts_from_contract(
    contract_id: int,
    request: ContactIdsRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """批量解除合同与联系人的关联"""
    result = await contract_service.remove_contacts_from_contract(db, contract_id, request.contact_ids)
    return {"message": "Contacts removed from contract successfully", "result": result}


@router.get("/contracts/{contract_id}/contacts")
async def get_contract_contacts(
    contract_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取合同关联的联系人列表"""
    contacts = await contract_service.get_contract_contacts(db, contract_id)
    return contacts


# 新增：合同关联订单相关接口
@router.post("/contracts/{contract_id}/orders")
async def associate_orders_with_contract(
    contract_id: int,
    request: OrderIdsRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """批量关联订单到合同"""
    result = await contract_service.associate_orders_with_contract(db, contract_id, request.order_ids)
    return {"message": "Orders associated with contract successfully", "result": result}


@router.delete("/contracts/{contract_id}/orders")
async def remove_orders_from_contract(
    contract_id: int,
    request: OrderIdsRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """批量解除合同与订单的关联"""
    result = await contract_service.remove_orders_from_contract(db, contract_id, request.order_ids)
    return {"message": "Orders removed from contract successfully", "result": result}


@router.get("/contracts/{contract_id}/orders")
async def get_contract_orders(
    contract_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """获取合同关联的订单列表"""
    orders = await contract_service.get_contract_orders(db, contract_id)
    return orders


@router.post("/admin/files/migrate", summary="批量迁移文件到新结构")
async def migrate_files_to_new_structure(
    batch_size: int = 100,
    force: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    批量迁移文件到新的目录结构

    :param batch_size: 每批处理的数量
    :param force: 是否强制重新迁移
    :param db: 数据库会话
    :param current_user: 当前用户
    :return: 迁移结果
    """
    # 只有管理员可以执行迁移
    if not (getattr(current_user, 'is_admin') or getattr(current_user, 'is_superuser')):
        raise HTTPException(status_code=403, detail="权限不足")
    
    try:
        # 获取所有需要迁移的文件记录
        from app.models.filestorage import FileStorage
        from sqlalchemy import select
        
        # 查询所有以 contracts/ 开头的文件记录
        stmt = select(FileStorage).where(FileStorage.storage_path.like('contracts/%'))
        result = await db.execute(stmt)
        files = result.scalars().all()
        
        migrated_count = 0
        failed_count = 0
        
        for file_record in files:
            try:
                # 解析新路径
                old_path = str(file_record.storage_path)
                # 假设存储路径格式为 'contracts/{contract_id}/{filename}'
                path_parts = old_path.split('/')
                if len(path_parts) >= 2:
                    contract_id_val = path_parts[1]
                    filename = '/'.join(path_parts[2:])
                    
                    # 构造新路径
                    new_path = f"users/{getattr(file_record, 'user_id')}/contracts/{contract_id_val}/{filename}"
                    
                    # 执行迁移（强制迁移，忽略自动迁移开关）
                    if file_service._migrate_if_needed(old_path, new_path, force=True):
                        # 更新数据库记录
                        setattr(file_record, 'storage_path', new_path)
                        migrated_count += 1
                    else:
                        failed_count += 1
            except Exception as e:
                logger.error(f"迁移文件失败: {file_record.id}, 错误: {str(e)}")
                failed_count += 1
        
        # 提交数据库更新
        await db.commit()
        
        return {
            "code": 200,
            "message": "文件迁移完成",
            "data": {
                "total": len(files),
                "migrated": migrated_count,
                "failed": failed_count
            }
        }
    except Exception as e:
        await db.rollback()
        logger.error(f"批量迁移文件异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"批量迁移文件异常: {str(e)}"
        )
    return orders

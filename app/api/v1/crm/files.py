# CRM文件管理API接口

from fastapi import APIRouter, UploadFile, File, Depends, HTTPException, status
from fastapi.responses import StreamingResponse, Response
from typing import Optional,List, Any
from sqlalchemy import select
import os
import uuid
from app.services.crm.file_service import file_service
from app.core.deps import get_current_user
from app.models.users import User
from app.utils.logger import get_logger
from app.schemas.filestorage import FileStorageResponse, FileStorageListResponse
from app.database.database import SessionLocal
from app.models.filestorage import FileStorage



logger = get_logger(__name__)

router = APIRouter(prefix="/crm/files", tags=["文件管理"])

@router.post("/upload", summary="上传文件", response_model=FileStorageResponse)
async def upload_file(
    file: UploadFile = File(...),
    description: Optional[str] = None,
    current_user: User = Depends(get_current_user)
):
    """
    上传文件到存储系统（支持本地存储和OSS存储）
    
    :param file: 上传的文件
    :param description: 文件描述
    :param current_user: 当前登录用户
    :return: 上传结果和文件信息
    """
    try:
        # 读取文件内容
        contents = await file.read()
        
        # 生成唯一文件名
        original_filename = file.filename or "unnamed_file"
        unique_filename = f"{uuid.uuid4().hex}_{original_filename}"
        
        # 根据用户唯一ID创建文件夹路径（使用user_id而非数据库id）
        folder = f"users/{str(getattr(current_user, 'user_id'))}/uploads"
        
        # 上传文件到存储系统
        storage_path = file_service.upload_file_stream(
            data=contents,
            filename=unique_filename,
            folder=folder
        )
        
        if storage_path:
            # 创建文件记录
            file_record = await file_service.create_file_record(
                user_id=str(getattr(current_user, 'user_id')),
                storage_path=storage_path,
                original_name=original_filename,
                file_size=len(contents),
                file_type=file.content_type or "application/octet-stream",
                description=description
            )
            
            return {
                "code": 200,
                "message": "文件上传成功",
                "data": file_record
            }
        else:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="文件上传失败"
            )
    except Exception as e:
        logger.error(f"文件上传异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"文件上传异常: {str(e)}"
        )


@router.post("/upload-temp", summary="上传临时文件")
async def upload_temp_file(
    file: UploadFile = File(...),
    session_id: Optional[str] = None,
    business_type: str = "generic",
    business_id: Optional[str] = None,
    operation_type: str = "upload",
    current_user: User = Depends(get_current_user)
):
    """
    上传临时文件到存储系统（支持本地存储和OSS存储）
    
    :param file: 上传的文件
    :param session_id: 会话ID（可选，如果没有会自动创建）
    :param business_type: 业务类型
    :param business_id: 业务ID
    :param operation_type: 操作类型
    :param current_user: 当前登录用户
    :return: 上传结果和文件信息
    """
    try:
        from app.services.crm.session_service import session_service
        
        # 验证或创建会话
        session = None
        if session_id:
            session = session_service.validate_session(session_id, str(getattr(current_user, 'user_id')))
        
        # 如果会话无效或不存在，创建新会话
        if not session:
            session_id = session_service.create_session(
                user_id=str(getattr(current_user, 'user_id')),
                business_type=business_type,
                business_id=business_id,
                operation_type=operation_type
            )
            session = session_service.get_session(session_id)
        # 如果会话有效，但仍需确保属于当前用户（额外的安全检查）
        elif session.get('user_id') != str(getattr(current_user, 'user_id')):
            # 即使会话存在，但如果不属于当前用户，则创建新会话
            session_id = session_service.create_session(
                user_id=str(getattr(current_user, 'user_id')),
                business_type=business_type,
                business_id=business_id,
                operation_type=operation_type
            )
            session = session_service.get_session(session_id)
        
        # 读取文件内容
        contents = await file.read()
        
        # 生成唯一文件名
        original_filename = file.filename
        unique_filename = f"{uuid.uuid4().hex}_{original_filename}"
        
        # 上传文件到临时存储区
        temp_storage_path = file_service.upload_temp_file_stream(
            data=contents,
            filename=unique_filename,
            session_id=session_id or ""
        )
        
        if temp_storage_path:
            return {
                "code": 200,
                "message": "临时文件上传成功",
                "data": {
                    "temp_file_id": None,
                    "tempFileId": None,
                    "session_id": session_id,
                    "sessionId": session_id,
                    "storage_path": temp_storage_path,
                    "storagePath": temp_storage_path,
                    "original_name": original_filename,
                    "originalName": original_filename,
                    "size": len(contents),
                    "content_type": file.content_type,
                    "contentType": file.content_type,
                    "storage_type": file_service.storage_type,
                    "storageType": file_service.storage_type
                }
            }
        else:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="临时文件上传失败"
            )
    except Exception as e:
        logger.error(f"临时文件上传异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"临时文件上传异常: {str(e)}"
        )


@router.post("/finalize-temp-files/{business_id}", summary="将临时文件转为正式文件")
async def finalize_temp_files(
    business_id: int,
    temp_files: List[dict[str, Any]],  # [{"temp_file_id": 1, "formal_folder": "contracts/1"}, ...]
    business_type: str = "contract",
    current_user: User = Depends(get_current_user)
):
    """
    将临时文件移动到正式位置并与业务数据关联
    
    :param business_id: 业务ID（如合同ID）
    :param temp_files: 临时文件信息列表
    :param business_type: 业务类型
    :param current_user: 当前登录用户
    :return: 处理结果
    """
    try:
        from app.services.crm.session_service import session_service
        
        finalized_files = []
        
        for temp_file_info in temp_files:
            temp_file_id = temp_file_info.get("temp_file_id")
            formal_folder = temp_file_info.get("formal_folder", f"{business_type}s/{business_id}")
            
            # 获取临时文件记录
            get_temp_file_record = getattr(file_service, 'get_temp_file_record')
            temp_file_record = await get_temp_file_record(temp_file_id)
            if not temp_file_record:
                continue
                
            # 验证会话权限
            session = session_service.get_session(temp_file_record.session_id)
            if not session or session.get("user_id") != str(getattr(current_user, 'user_id')):
                continue
            
            # 生成正式文件名
            formal_filename = f"{uuid.uuid4().hex}_{temp_file_record.original_name}"
            
            # 移动文件到正式位置
            formal_storage_path = file_service.move_temp_file_to_formal(
                temp_storage_path=temp_file_record.storage_path,
                formal_folder=formal_folder,
                formal_filename=formal_filename
            )
            
            if formal_storage_path:
                finalized_files.append({
                    "temp_file_id": temp_file_id,
                    "formal_storage_path": formal_storage_path,
                    "original_name": temp_file_record.original_name
                })
                
                # 删除临时文件记录
                delete_temp_file_record = getattr(file_service, 'delete_temp_file_record')
                await delete_temp_file_record(temp_file_id)
        
        return {
            "code": 200,
            "message": "临时文件转正成功",
            "data": {
                "finalized_files": finalized_files
            }
        }
    except Exception as e:
        logger.error(f"临时文件转正异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"临时文件转正异常: {str(e)}"
        )

@router.get("/{storage_path:path}", summary="获取文件")
async def get_file(
    storage_path: str,
    current_user: User = Depends(get_current_user)
):
    """
    从存储系统获取文件内容（非流式，支持本地存储和OSS存储）
    
    :param storage_path: 存储路径
    :param current_user: 当前登录用户
    :return: 文件内容
    """
    try:
        # 检查文件是否存在
        if not file_service.file_exists(storage_path):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="文件不存在"
            )
        
        # 检查用户是否有权访问此文件（管理员可以访问所有文件）
        if not file_service.check_file_access_permission(storage_path, str(getattr(current_user, 'user_id')), getattr(current_user, 'is_admin')):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="无权访问此文件"
            )
        
        # 获取文件内容
        content = file_service.get_file_content(storage_path)
        if content is None:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="获取文件内容失败"
            )
        
        # 获取文件记录以获取MIME类型
        file_record = await file_service.get_file_record_by_path(storage_path)
        content_type = getattr(file_record, 'file_type') if file_record else "application/octet-stream"
        
        # 根据文件扩展名确定内容类型（如果没有记录）
        if content_type == "application/octet-stream":
            file_extension = storage_path.split('.')[-1].lower() if '.' in storage_path else ''
            
            if file_extension in ['jpg', 'jpeg']:
                content_type = "image/jpeg"
            elif file_extension == 'png':
                content_type = "image/png"
            elif file_extension == 'gif':
                content_type = "image/gif"
            elif file_extension == 'pdf':
                content_type = "application/pdf"
            elif file_extension in ['txt', 'log']:
                content_type = "text/plain"
            elif file_extension == 'html':
                content_type = "text/html"
            elif file_extension == 'css':
                content_type = "text/css"
            elif file_extension == 'js':
                content_type = "application/javascript"
        
        return Response(
            content=content,
            media_type=content_type,
            headers={"Content-Disposition": f"inline; filename={storage_path.split('/')[-1]}"}
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"获取文件异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"获取文件异常: {str(e)}"
        )

@router.get("/download/{storage_path:path}", summary="下载文件")
async def download_file(
    storage_path: str,
    current_user: User = Depends(get_current_user)
):
    """
    从存储系统下载文件（支持本地存储和OSS存储）
    
    :param storage_path: 存储路径
    :param current_user: 当前登录用户
    :return: 文件下载响应
    """
    try:
        # 检查文件是否存在
        if not file_service.file_exists(storage_path):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="文件不存在"
            )
        
        # 检查用户是否有权访问此文件（管理员可以访问所有文件）
        if not file_service.check_file_access_permission(storage_path, str(getattr(current_user, 'user_id')), getattr(current_user, 'is_admin')):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="无权访问此文件"
            )
        
        # 获取文件内容
        content = file_service.get_file_content(storage_path)
        if content is None:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="获取文件内容失败"
            )
        
        # 获取文件记录以获取原始名称
        file_record = await file_service.get_file_record_by_path(storage_path)
        filename = file_record.original_name if file_record else storage_path.split('/')[-1]
        
        # 返回文件流
        return StreamingResponse(
            iter([content]),
            media_type="application/octet-stream",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"下载文件异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"下载文件异常: {str(e)}"
        )

@router.get("/stream/{storage_path:path}", summary="流式获取文件")
async def stream_file(
    storage_path: str,
    range_header: Optional[str] = None,
    current_user: User = Depends(get_current_user)
):
    """
    从存储系统流式获取文件内容（支持断点续传）
    
    :param storage_path: 存储路径
    :param range_header: Range请求头，用于断点续传
    :param current_user: 当前登录用户
    :return: 文件流响应
    """
    try:
        # 检查文件是否存在
        if not file_service.file_exists(storage_path):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="文件不存在"
            )
        
        # 检查用户是否有权访问此文件（管理员可以访问所有文件）
        if not file_service.check_file_access_permission(storage_path, str(getattr(current_user, 'user_id')), getattr(current_user, 'is_admin')):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="无权访问此文件"
            )
        
        # 如果有Range请求头，处理断点续传
        if range_header:
            # 解析Range头，格式如: bytes=0-1023
            try:
                range_type, range_value = range_header.split('=')
                if range_type == 'bytes':
                    start, end = range_value.split('-')
                    start = int(start)
                    end = int(end) if end else None
                    
                    # 获取文件大小
                    # 这里简化处理，实际应用中可能需要先获取文件元信息
                    content = file_service.get_file_content(storage_path)
                    if content is None:
                        raise HTTPException(
                            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                            detail="获取文件内容失败"
                        )
                    
                    file_size = len(content)
                    
                    # 如果没有指定结束位置，则读取到文件末尾
                    if end is None:
                        end = file_size - 1
                    
                    # 限制结束位置不超过文件大小
                    end = min(end, file_size - 1)
                    
                    # 获取指定范围的内容
                    range_content = content[start:end+1]
                    
                    # 返回部分内容
                    headers = {
                        "Content-Range": f"bytes {start}-{end}/{file_size}",
                        "Accept-Ranges": "bytes",
                        "Content-Length": str(len(range_content))
                    }
                    
                    return StreamingResponse(
                        iter([range_content]),
                        status_code=206,  # Partial Content
                        media_type="application/octet-stream",
                        headers=headers
                    )
            except Exception as e:
                logger.error(f"解析Range头异常: {str(e)}")
                # 如果Range头解析失败，继续执行完整文件下载
        
        # 获取完整文件内容
        content = file_service.get_file_content(storage_path)
        if content is None:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="获取文件内容失败"
            )
        
        # 返回完整文件流
        return StreamingResponse(
            iter([content]),
            media_type="application/octet-stream",
            headers={
                "Accept-Ranges": "bytes",
                "Content-Length": str(len(content)),
                "Content-Disposition": f"inline; filename={storage_path.split('/')[-1]}"
            }
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"流式获取文件异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"流式获取文件异常: {str(e)}"
        )

@router.delete("/{storage_path:path}", summary="删除文件")
async def delete_file(
    storage_path: str,
    current_user: User = Depends(get_current_user)
):
    """
    从存储系统删除文件（支持本地存储和OSS存储）
    
    :param storage_path: 存储路径
    :param current_user: 当前登录用户
    :return: 删除结果
    """
    try:
        # 检查文件是否存在
        if not file_service.file_exists(storage_path):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="文件不存在"
            )
        
        # 检查用户是否有权访问此文件（管理员可以访问所有文件）
        if not file_service.check_file_access_permission(storage_path, str(getattr(current_user, 'user_id')), getattr(current_user, 'is_admin')):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="无权访问此文件"
            )
        
        # 删除文件
        result = file_service.delete_file(storage_path)
        if result:
            # 从数据库中删除文件记录
            async with SessionLocal() as db:
                stmt = select(FileStorage).where(FileStorage.storage_path == storage_path)
                result = await db.execute(stmt)
                file_record = result.scalar_one_or_none()
                if file_record:
                    await db.delete(file_record)
                    await db.commit()
            
            return {
                "code": 200,
                "message": "文件删除成功"
            }
        else:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="文件删除失败"
            )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"删除文件异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"删除文件异常: {str(e)}"
        )

@router.get("/info/{storage_path:path}", summary="获取文件信息", response_model=FileStorageResponse)
async def get_file_info(
    storage_path: str,
    current_user: User = Depends(get_current_user)
):
    """
    获取存储系统文件信息（支持本地存储和OSS存储）
    
    :param storage_path: 存储路径
    :param current_user: 当前登录用户
    :return: 文件信息
    """
    try:
        # 检查文件是否存在
        exists = file_service.file_exists(storage_path)
        if not exists:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="文件不存在"
            )
        
        # 检查用户是否有权访问此文件（管理员可以访问所有文件）
        if not file_service.check_file_access_permission(storage_path, str(getattr(current_user, 'user_id')), getattr(current_user, 'is_admin')):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="无权访问此文件"
            )
        
        # 从数据库获取文件记录
        file_record = await file_service.get_file_record_by_path(storage_path)
        if not file_record:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="文件记录不存在"
            )
        
        return {
            "code": 200,
            "message": "文件信息获取成功",
            "data": file_record
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"获取文件信息异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"获取文件信息异常: {str(e)}"
        )
    


@router.get("/list", summary="列出用户文件", response_model=FileStorageListResponse)
async def list_user_files(
    current_user: User = Depends(get_current_user)
):
    """
    列出当前用户的所有文件
    
    :param current_user: 当前登录用户
    :return: 文件列表
    """
    try:
        async with SessionLocal() as db:
            stmt = select(FileStorage).where(FileStorage.user_id == str(getattr(current_user, 'user_id')))
            result = await db.execute(stmt)
            files = result.scalars().all()
            
            return {
                "code": 200,
                "message": "文件列表获取成功",
                "data": files
            }
    except Exception as e:
        logger.error(f"获取文件列表异常: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"获取文件列表异常: {str(e)}"
        )
# 对象存储服务，用于处理CRM系统中的媒体文件上传和下载

from typing import Optional, Union, BinaryIO
from app.utils.oss import oss_service
from app.core.config import settings
from app.utils.logger import get_logger
import uuid
import os
from pathlib import Path
from app.models.filestorage import FileStorage
from app.database.database import SessionLocal
from datetime import datetime
from sqlalchemy import select


logger = get_logger(__name__)


class CRMFileService:
    """
    CRM文件服务类，提供文件上传、下载等操作
    支持本地存储和OSS存储两种方式
    """
    
    def __init__(self):
        """
        初始化文件服务
        """
        # 从配置获取存储方式，默认使用本地存储
        self.storage_type = getattr(settings, 'FILE_STORAGE_TYPE', 'local')  # 'local' 或 'oss'
        self.local_storage_path = getattr(settings, 'LOCAL_STORAGE_PATH', './local_storage')
        
        # 获取目录结构模式
        self.structure_mode = getattr(settings, 'FILE_STORAGE_STRUCTURE', 'legacy')
        
        # 获取自动迁移开关
        self.auto_migration = getattr(settings, 'FILE_AUTO_MIGRATION', True)
        
        # 确保本地存储目录存在
        if self.storage_type == 'local':
            Path(self.local_storage_path).mkdir(parents=True, exist_ok=True)
    
    async def create_file_record(self, user_id: str, storage_path: str, original_name: str, 
                                file_size: int, file_type: str, description: Optional[str] = None) -> FileStorage:
        """
        创建文件记录
        
        :param user_id: 用户ID
        :param storage_path: 存储路径
        :param original_name: 原始文件名
        :param file_size: 文件大小
        :param file_type: 文件类型
        :param description: 描述
        :return: FileStorage对象
        """
        async with SessionLocal() as db:
            file_record = FileStorage(
                user_id=user_id,
                storage_path=storage_path,
                original_name=original_name,
                file_size=file_size,
                file_type=file_type,
                description=description
            )
            db.add(file_record)
            await db.commit()
            await db.refresh(file_record)
            return file_record
    
    async def get_file_record_by_path(self, storage_path: str) -> Optional[FileStorage]:
        """
        根据存储路径获取文件记录
        
        :param storage_path: 存储路径
        :return: FileStorage对象或None
        """
        async with SessionLocal() as db:
            result = await db.execute(select(FileStorage).where(FileStorage.storage_path == storage_path))
            file_record = result.scalar_one_or_none()
            return file_record
        
    @staticmethod
    def check_file_access_permission(storage_path: str, user_id: str, is_admin: bool = False, structure_mode: str = 'legacy') -> bool:
        """
        检查用户是否有权访问指定文件（支持新旧两种模式）

        :param storage_path: 存储路径
        :param user_id: 用户ID
        :param is_admin: 是否为管理员
        :param structure_mode: 目录结构模式
        :return: 是否有访问权限
        """
        # 管理员可以访问所有文件
        if is_admin:
            return True
        
        if structure_mode == 'user-based':
            # 新模式：检查是否在用户目录下
            path_parts = storage_path.split('/')
            if len(path_parts) >= 3 and path_parts[0] == 'users':
                file_owner_id = path_parts[1]
                return file_owner_id == user_id
            return False
        else:
            # 旧模式：检查用户文件目录
            path_parts = storage_path.split('/')
            if len(path_parts) >= 2 and path_parts[0] == 'users':
                file_owner_id = path_parts[1]
                return file_owner_id == user_id
            return False
        
    @staticmethod
    def check_file_ownership(storage_path: str, user_id: str) -> bool:
        """
        检查文件是否属于指定用户

        :param storage_path: 存储路径
        :param user_id: 用户唯一ID
        :return: 是否拥有所有权
        """
        # 解析路径中的用户ID
        path_parts = storage_path.split('/')
        if len(path_parts) >= 2 and path_parts[0] == 'users':
            try:
                file_owner_id = path_parts[1]
                return file_owner_id == user_id
            except (ValueError, IndexError):
                return False
        return False
    
    def _resolve_storage_path(self, folder: str, user_id: Optional[str] = None) -> str:
        """
        解析存储路径，支持新旧两种模式

        :param folder: 文件夹路径（如 'contracts/123'）
        :param user_id: 用户ID
        :return: 解析后的存储路径
        """
        if self.structure_mode == 'user-based' and user_id:
            # 新模式：用户目录下
            return f"users/{user_id}/{folder}"
        else:
            # 旧模式：直接使用文件夹路径
            return folder
    
    def _migrate_if_needed(self, old_path: str, new_path: str, force: bool = False) -> bool:
        """
        如果需要，将文件从旧路径迁移到新路径

        :param old_path: 旧路径
        :param new_path: 新路径
        :param force: 是否强制迁移（忽略自动迁移开关）
        :return: 迁移是否成功
        """
        if self.structure_mode != 'user-based':
            return True  # 不需要迁移
        
        # 检查是否启用自动迁移
        if not self.auto_migration and not force:
            logger.info(f"自动迁移已禁用，跳过迁移: {old_path} -> {new_path}")
            return False
        
        try:
            # 检查旧路径是否存在
            old_full_path = os.path.join(self.local_storage_path, old_path)
            if not os.path.exists(old_full_path):
                return True  # 旧路径不存在，无需迁移
            
            # 检查新路径是否已存在
            new_full_path = os.path.join(self.local_storage_path, new_path)
            if os.path.exists(new_full_path):
                logger.info(f"新路径已存在，跳过迁移: {new_path}")
                return True
            
            # 执行迁移
            if self.storage_type == 'oss':
                # OSS迁移：复制对象
                if oss_service.copy_file(old_path, new_path):
                    logger.info(f"OSS文件迁移成功: {old_path} -> {new_path}")
                    # 可选：删除旧文件
                    # oss_service.delete_object(old_path)
                    return True
                return False
            else:
                # 本地迁移：移动文件
                import shutil
                os.makedirs(os.path.dirname(new_full_path), exist_ok=True)
                shutil.move(old_full_path, new_full_path)
                logger.info(f"本地文件迁移成功: {old_path} -> {new_path}")
                return True
                
        except Exception as e:
            logger.error(f"文件迁移失败: {old_path} -> {new_path}, 错误: {str(e)}")
            return False
    


    @staticmethod
    def generate_unique_filename(original_filename: str) -> str:
        """
        生成唯一的文件名
        
        :param original_filename: 原始文件名
        :return: 唯一文件名
        """
        name, ext = os.path.splitext(original_filename)
        unique_name = f"{name}_{uuid.uuid4().hex}{ext}"
        return unique_name
    
    def upload_local_file(self, file_path: str, 
                          folder: str = "uploads", 
                          original_filename: Optional[str] = None) -> Optional[str]:
        """
        上传本地文件
        
        :param file_path: 本地文件路径
        :param folder: 存储文件夹路径
        :param original_filename: 原始文件名
        :return: 文件存储路径，失败返回None
        """
        try:
            # 获取文件名
            if not original_filename:
                original_filename = os.path.basename(file_path)
            
            # 生成唯一文件名
            unique_filename = self.generate_unique_filename(original_filename)
            
            # 构造存储路径
            storage_path = f"{folder}/{unique_filename}"
            
            if self.storage_type == 'oss':
                # 使用OSS存储
                # 对中文文件名进行URL编码，避免HTTP header编码问题
                from urllib.parse import quote
                encoded_filename = quote(original_filename)
                metadata = {
                    'Content-Disposition': f"inline; filename*=UTF-8''{encoded_filename}"
                }
                if oss_service.upload_file(file_path, storage_path, metadata):
                    logger.info(f"本地文件上传OSS成功: {storage_path}")
                    return storage_path
                else:
                    logger.error(f"本地文件上传OSS失败: {file_path}")
                    return None
            else:
                # 使用本地存储
                local_full_path = os.path.join(self.local_storage_path, storage_path)
                # 确保目录存在
                os.makedirs(os.path.dirname(local_full_path), exist_ok=True)
                
                # 复制文件
                with open(file_path, 'rb') as src, open(local_full_path, 'wb') as dst:
                    dst.write(src.read())
                
                logger.info(f"本地文件存储成功: {storage_path}")
                return storage_path
                
        except Exception as e:
            logger.error(f"上传本地文件异常: {str(e)}")
            return None
    
    def upload_file_stream(self, data: Union[bytes, BinaryIO], 
                           filename: str, 
                           folder: str = "uploads",
                           user_id: Optional[str] = None) -> Optional[str]:
        """
        上传文件流（支持新旧两种模式）

        :param data: 文件数据（字节或文件流）
        :param filename: 文件名
        :param folder: 存储文件夹路径
        :param user_id: 用户ID（新模式需要）
        :return: 文件存储路径，失败返回None
        """
        try:
            # 解析存储路径
            storage_path = self._resolve_storage_path(folder, user_id)
            
            # 生成唯一文件名
            unique_filename = self.generate_unique_filename(filename)
            full_storage_path = f"{storage_path}/{unique_filename}"
            
            if self.storage_type == 'oss':
                # 使用OSS存储
                # 对中文文件名进行URL编码，避免HTTP header编码问题
                from urllib.parse import quote
                encoded_filename = quote(filename)
                metadata = {
                    'Content-Disposition': f"inline; filename*=UTF-8''{encoded_filename}"
                }
                
                if oss_service.upload_stream(data, full_storage_path, metadata):
                    logger.info(f"文件流上传OSS成功: {full_storage_path}")
                    return full_storage_path
                else:
                    logger.error(f"文件流上传OSS失败: {filename}")
                    return None
            else:
                # 使用本地存储
                local_full_path = os.path.join(self.local_storage_path, full_storage_path)
                # 确保目录存在
                os.makedirs(os.path.dirname(local_full_path), exist_ok=True)
                
                # 写入文件
                if isinstance(data, bytes):
                    with open(local_full_path, 'wb') as f:
                        f.write(data)
                else:
                    with open(local_full_path, 'wb') as f:
                        f.write(data.read())
                
                logger.info(f"文件流本地存储成功: {full_storage_path}")
                return full_storage_path
                
        except Exception as e:
            logger.error(f"上传文件流异常: {str(e)}")
            return None
    
    def download_file(self, storage_path: str, local_file_path: str) -> bool:
        """
        下载文件到本地
        
        :param storage_path: 存储路径
        :param local_file_path: 本地文件路径
        :return: 下载是否成功
        """
        try:
            # 确保本地目录存在
            os.makedirs(os.path.dirname(local_file_path), exist_ok=True)
            
            if self.storage_type == 'oss':
                # 从OSS下载
                result = oss_service.download_file(storage_path, local_file_path)
                if result:
                    logger.info(f"从OSS下载文件成功: {storage_path} -> {local_file_path}")
                    return True
                else:
                    logger.error(f"从OSS下载文件失败: {storage_path}")
                    return False
            else:
                # 从本地存储复制
                source_path = os.path.join(self.local_storage_path, storage_path)
                if os.path.exists(source_path):
                    with open(source_path, 'rb') as src, open(local_file_path, 'wb') as dst:
                        dst.write(src.read())
                    logger.info(f"从本地存储复制文件成功: {storage_path} -> {local_file_path}")
                    return True
                else:
                    logger.error(f"本地存储文件不存在: {storage_path}")
                    return False
                
        except Exception as e:
            logger.error(f"下载文件异常: {str(e)}")
            return False
    
    def get_file_content(self, storage_path: str, user_id: Optional[str] = None) -> Optional[bytes]:
        """
        获取文件内容（支持新旧两种模式）

        :param storage_path: 存储路径
        :param user_id: 用户ID（新模式需要）
        :return: 文件内容，失败返回None
        """
        try:
            # 如果是新模式，先尝试新路径
            if self.structure_mode == 'user-based' and user_id:
                # 尝试从新路径获取
                new_storage_path = self._resolve_storage_path(storage_path, user_id)
                content = self._get_content_from_path(new_storage_path)
                
                if content is not None:
                    return content
                
                # 新路径不存在，尝试从旧路径迁移（使用自动迁移开关）
                logger.info(f"新路径不存在，尝试从旧路径迁移: {storage_path}")
                if self._migrate_if_needed(storage_path, new_storage_path, force=False):
                    # 迁移成功后，重新获取
                    return self._get_content_from_path(new_storage_path)
                else:
                    # 自动迁移未启用或迁移失败，尝试从旧路径获取
                    logger.info(f"自动迁移未启用或迁移失败，尝试从旧路径获取: {storage_path}")
                    return self._get_content_from_path(storage_path)
            
            # 旧模式或没有用户ID，直接获取
            return self._get_content_from_path(storage_path)
            
        except Exception as e:
            logger.error(f"获取文件内容异常: {str(e)}")
            return None
    
    def _get_content_from_path(self, storage_path: str) -> Optional[bytes]:
        """
        从指定路径获取文件内容（内部方法）
        """
        try:
            if self.storage_type == 'oss':
                content = oss_service.download_stream(storage_path)
                if content is not None:
                    logger.info(f"从OSS获取文件内容成功: {storage_path}")
                return content
            else:
                local_full_path = os.path.join(self.local_storage_path, storage_path)
                if os.path.exists(local_full_path):
                    with open(local_full_path, 'rb') as f:
                        content = f.read()
                    logger.info(f"从本地存储获取文件内容成功: {storage_path}")
                    return content
                else:
                    logger.error(f"本地存储文件不存在: {storage_path}")
                    return None
        except Exception as e:
            logger.error(f"从路径获取文件内容异常: {str(e)}")
            return None
    
    def delete_file(self, storage_path: str) -> bool:
        """
        删除文件
        
        :param storage_path: 存储路径
        :return: 删除是否成功
        """
        try:
            if self.storage_type == 'oss':
                # 从OSS删除
                result = oss_service.delete_object(storage_path)
                if result:
                    logger.info(f"从OSS删除文件成功: {storage_path}")
                    return True
                else:
                    logger.error(f"从OSS删除文件失败: {storage_path}")
                    return False
            else:
                # 从本地存储删除
                local_full_path = os.path.join(self.local_storage_path, storage_path)
                if os.path.exists(local_full_path):
                    os.remove(local_full_path)
                    logger.info(f"从本地存储删除文件成功: {storage_path}")
                    return True
                else:
                    logger.error(f"本地存储文件不存在: {storage_path}")
                    return False
                
        except Exception as e:
            logger.error(f"删除文件异常: {str(e)}")
            return False
    
    def file_exists(self, storage_path: str) -> bool:
        """
        检查文件是否存在
        
        :param storage_path: 存储路径
        :return: 文件是否存在
        """
        try:
            if self.storage_type == 'oss':
                # 检查OSS中的文件
                exists = oss_service.object_exists(storage_path)
                if exists:
                    logger.info(f"OSS文件存在: {storage_path}")
                else:
                    logger.info(f"OSS文件不存在: {storage_path}")
                return exists
            else:
                # 检查本地存储中的文件
                local_full_path = os.path.join(self.local_storage_path, storage_path)
                exists = os.path.exists(local_full_path)
                if exists:
                    logger.info(f"本地存储文件存在: {storage_path}")
                else:
                    logger.info(f"本地存储文件不存在: {storage_path}")
                return exists
                
        except Exception as e:
            logger.error(f"检查文件存在性异常: {str(e)}")
            return False


    def upload_temp_file_stream(self, data: Union[bytes, BinaryIO], 
                              filename: str, 
                              session_id: str) -> Optional[str]:
        """
        上传临时文件流
        
        :param data: 文件数据（字节或文件流）
        :param filename: 文件名
        :param session_id: 会话ID
        :return: 文件存储路径，失败返回None
        """
        try:
            # 生成唯一文件名
            unique_filename = self.generate_unique_filename(filename)
            
            # 构造临时存储路径
            timestamp = int(datetime.now().timestamp())
            storage_path = f"temp/{session_id}/{timestamp}_{unique_filename}"
            
            if self.storage_type == 'oss':
                # 使用OSS存储
                # 对中文文件名进行URL编码，避免HTTP header编码问题
                from urllib.parse import quote
                encoded_filename = quote(filename)
                metadata = {
                    'Content-Disposition': f"inline; filename*=UTF-8''{encoded_filename}"
                }
                
                if oss_service.upload_stream(data, storage_path, metadata):
                    logger.info(f"临时文件流上传OSS成功: {storage_path}")
                    return storage_path
                else:
                    logger.error(f"临时文件流上传OSS失败: {filename}")
                    return None
            else:
                # 使用本地存储
                local_full_path = os.path.join(self.local_storage_path, storage_path)
                # 确保目录存在
                os.makedirs(os.path.dirname(local_full_path), exist_ok=True)
                
                # 写入文件
                if isinstance(data, bytes):
                    with open(local_full_path, 'wb') as f:
                        f.write(data)
                else:
                    with open(local_full_path, 'wb') as f:
                        f.write(data.read())
                
                logger.info(f"临时文件流本地存储成功: {storage_path}")
                return storage_path
                
        except Exception as e:
            logger.error(f"上传临时文件流异常: {str(e)}")
            return None
    
    def move_temp_file_to_formal(self, temp_storage_path: str, 
                                formal_folder: str, 
                                formal_filename: str) -> Optional[str]:
        """
        将临时文件移动到正式位置
        
        :param temp_storage_path: 临时文件存储路径
        :param formal_folder: 正式文件夹路径
        :param formal_filename: 正式文件名
        :return: 正式存储路径，失败返回None
        """
        try:
            # 构造正式存储路径
            formal_storage_path = f"{formal_folder}/{formal_filename}"
            
            if self.storage_type == 'oss':
                # 使用OSS的copy功能移动文件
                if oss_service.copy_file(temp_storage_path, formal_storage_path):
                    # 删除临时文件
                    oss_service.delete_object(temp_storage_path)
                    logger.info(f"临时文件移动到正式位置成功: {temp_storage_path} -> {formal_storage_path}")
                    return formal_storage_path
                else:
                    logger.error(f"临时文件移动到正式位置失败: {temp_storage_path} -> {formal_storage_path}")
                    return None
            else:
                # 使用本地存储
                temp_full_path = os.path.join(self.local_storage_path, temp_storage_path)
                formal_full_path = os.path.join(self.local_storage_path, formal_storage_path)
                
                # 确保目标目录存在
                os.makedirs(os.path.dirname(formal_full_path), exist_ok=True)
                
                # 移动文件
                import shutil
                shutil.move(temp_full_path, formal_full_path)
                
                logger.info(f"临时文件移动到正式位置成功: {temp_storage_path} -> {formal_storage_path}")
                return formal_storage_path
                
        except Exception as e:
            logger.error(f"移动临时文件到正式位置异常: {str(e)}")
            return None
        
    


# 创建全局文件服务实例
file_service = CRMFileService()
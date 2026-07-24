# 对象存储相关集成功能，用于媒体文件存储和读取写入
"""
对象存储相关集成功能，用于媒体文件存储和读取写入
"""
# 对象存储相关集成功能，用于媒体文件存储和读取写入

import oss2
from typing import Optional, Union, BinaryIO, Dict, Any, cast
from io import BytesIO
from app.core.config import settings
from app.utils.logger import get_logger

logger = get_logger(__name__)


class OSSService:
    def __init__(self):
        """
        初始化OSS服务
        """
        # 从配置中获取访问凭证
        self.access_key_id = settings.OSS_ACCESS_KEY_ID
        self.access_key_secret = settings.OSS_ACCESS_KEY_SECRET
        self.endpoint = settings.OSS_ENDPOINT
        self.bucket_name = settings.OSS_BUCKET_NAME
        
        # 检查配置是否完整
        if not all([self.access_key_id, self.access_key_secret, self.endpoint, self.bucket_name]):
            logger.warning("OSS配置不完整，部分功能可能无法使用")
            self.auth = None
            self.bucket = None
            return
        
        # 初始化认证信息
        self.auth = oss2.Auth(self.access_key_id, self.access_key_secret)
        
        # 初始化Bucket对象
        self.bucket = oss2.Bucket(self.auth, self.endpoint, self.bucket_name)
    
    def is_configured(self) -> bool:
        """
        检查OSS是否已正确配置
        
        :return: 是否已配置
        """
        return self.bucket is not None
    
    def upload_file(self, 
                    file_path: str, 
                    object_name: str, 
                    metadata: Optional[Dict[str, Any]] = None) -> bool:
        """
        上传本地文件到OSS
        
        :param file_path: 本地文件路径
        :param object_name: OSS对象名称
        :param metadata: 文件元数据
        :return: 上传是否成功
        """
        # 检查是否已配置
        if not self.is_configured():
            logger.error("OSS未正确配置，无法上传文件")
            return False
            
        try:
            assert self.bucket is not None
            # 上传文件
            result = self.bucket.put_object_from_file(object_name, file_path, headers=metadata)
            if result.status == 200:
                logger.info(f"文件上传成功: {object_name}")
                return True
            else:
                logger.error(f"文件上传失败: {object_name}, 状态码: {result.status}")
                return False
        except Exception as e:
            logger.error(f"文件上传异常: {str(e)}")
            return False
    
    def upload_stream(self, 
                      data: Union[bytes, BinaryIO], 
                      object_name: str, 
                      metadata: Optional[Dict[str, Any]] = None) -> bool:
        """
        上传数据流到OSS
        
        :param data: 数据流或字节数据
        :param object_name: OSS对象名称
        :param metadata: 文件元数据
        :return: 上传是否成功
        """
        # 检查是否已配置
        if not self.is_configured():
            logger.error("OSS未正确配置，无法上传数据流")
            return False
            
        try:
            assert self.bucket is not None
            # 上传数据流
            if isinstance(data, bytes):
                data = BytesIO(data)
            
            result = self.bucket.put_object(object_name, data, headers=metadata)
            if result.status == 200:
                logger.info(f"数据流上传成功: {object_name}")
                return True
            else:
                logger.error(f"数据流上传失败: {object_name}, 状态码: {result.status}")
                return False
        except Exception as e:
            logger.error(f"数据流上传异常: {str(e)}")
            return False
    
    def download_file(self, object_name: str, file_path: str) -> bool:
        """
        从OSS下载文件到本地
        
        :param object_name: OSS对象名称
        :param file_path: 本地文件路径
        :return: 下载是否成功
        """
        # 检查是否已配置
        if not self.is_configured():
            logger.error("OSS未正确配置，无法下载文件")
            return False
            
        try:
            assert self.bucket is not None
            # 下载文件
            self.bucket.get_object_to_file(object_name, file_path)
            logger.info(f"文件下载成功: {object_name} -> {file_path}")
            return True
        except oss2.exceptions.NoSuchKey:
            logger.error(f"文件不存在: {object_name}")
            return False
        except Exception as e:
            logger.error(f"文件下载异常: {str(e)}")
            return False
    
    def download_stream(self, object_name: str) -> Optional[bytes]:
        """
        从OSS流式下载文件内容
        
        :param object_name: OSS对象名称
        :return: 文件内容的字节数据，失败返回None
        """
        # 检查是否已配置
        if not self.is_configured():
            logger.error("OSS未正确配置，无法流式下载文件")
            return None
            
        try:
            assert self.bucket is not None
            # 流式下载文件
            result = self.bucket.get_object(object_name)
            content = cast(bytes, result.read())
            logger.info(f"文件流式下载成功: {object_name}, 大小: {len(content)} 字节")
            return content
        except oss2.exceptions.NoSuchKey:
            logger.error(f"文件不存在: {object_name}")
            return None
        except Exception as e:
            logger.error(f"文件流式下载异常: {str(e)}")
            return None
    
    def download_range(self, object_name: str, start: int, end: int) -> Optional[bytes]:
        """
        从OSS下载文件的指定范围
        
        :param object_name: OSS对象名称
        :param start: 起始字节位置
        :param end: 结束字节位置
        :return: 指定范围的文件内容，失败返回None
        """
        # 检查是否已配置
        if not self.is_configured():
            logger.error("OSS未正确配置，无法范围下载文件")
            return None
            
        try:
            assert self.bucket is not None
            # 下载指定范围的数据
            result = self.bucket.get_object(object_name, byte_range=(start, end))
            content = cast(bytes, result.read())
            logger.info(f"文件范围下载成功: {object_name}, 范围: {start}-{end}, 大小: {len(content)} 字节")
            return content
        except oss2.exceptions.NoSuchKey:
            logger.error(f"文件不存在: {object_name}")
            return None
        except Exception as e:
            logger.error(f"文件范围下载异常: {str(e)}")
            return None
    
    def copy_file(self, source_path: str, target_path: str) -> bool:
        """
        复制OSS中的对象

        :param source_path: 源对象路径
        :param target_path: 目标对象路径
        :return: 复制是否成功
        """
        if not self.is_configured():
            logger.error("OSS未正确配置，无法复制文件")
            return False

        try:
            assert self.bucket is not None
            result = self.bucket.copy_object(self.bucket_name, source_path, target_path)
            if result.status == 200:
                logger.info(f"文件复制成功: {source_path} -> {target_path}")
                return True
            else:
                logger.error(f"文件复制失败: {source_path} -> {target_path}, 状态码: {result.status}")
                return False
        except oss2.exceptions.NoSuchKey:
            logger.error(f"源文件不存在: {source_path}")
            return False
        except Exception as e:
            logger.error(f"文件复制异常: {str(e)}")
            return False

    def delete_object(self, object_name: str) -> bool:
        """
        删除OSS中的对象
        
        :param object_name: OSS对象名称
        :return: 删除是否成功
        """
        # 检查是否已配置
        if not self.is_configured():
            logger.error("OSS未正确配置，无法删除对象")
            return False
            
        try:
            assert self.bucket is not None
            # 删除对象
            result = self.bucket.delete_object(object_name)
            if result.status == 204:
                logger.info(f"对象删除成功: {object_name}")
                return True
            else:
                logger.error(f"对象删除失败: {object_name}, 状态码: {result.status}")
                return False
        except Exception as e:
            logger.error(f"对象删除异常: {str(e)}")
            return False
    
    def object_exists(self, object_name: str) -> bool:
        """
        检查OSS中的对象是否存在
        
        :param object_name: OSS对象名称
        :return: 对象是否存在
        """
        # 检查是否已配置
        if not self.is_configured():
            logger.error("OSS未正确配置，无法检查对象存在性")
            return False
            
        try:
            assert self.bucket is not None
            self.bucket.head_object(object_name)
            return True
        except oss2.exceptions.NoSuchKey:
            return False
        except Exception as e:
            logger.error(f"检查对象存在性异常: {str(e)}")
            return False

# 创建全局OSS服务实例
oss_service = OSSService()
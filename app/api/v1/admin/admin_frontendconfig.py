from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel
from typing import Dict, Any
from app.core.config import settings
import hashlib
import base64
import json
import time
import os
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from app.utils.logger import get_logger

logger = get_logger(__name__)

router = APIRouter(prefix="/admin", tags=["前端配置管理api"])

class FrontendConfigResponse(BaseModel):
    """
    前端配置响应模型
    """
    config: Dict[str, Any]
    timestamp: int
    signature: str

class ConfigRequest(BaseModel):
    """
    配置请求模型
    """
    timestamp: int

def load_private_key():
    """
    加载RSA私钥
    """
    # 尝试从配置中加载私钥（来自环境变量）
    if settings.FRONTEND_PRIVATE_KEY:
        private_key = serialization.load_pem_private_key(
            settings.FRONTEND_PRIVATE_KEY.encode(),
            password=None,
        )
        return private_key
    
    # 尝试从文件加载私钥
    key_file = ".frontend_private_key.pem"
    if os.path.exists(key_file):
        with open(key_file, "rb") as key_file:
            private_key = serialization.load_pem_private_key(
                key_file.read(),
                password=None,
            )
            return private_key
    
    # 如果都没有找到，记录警告
    logger.warning("未找到前端配置私钥，将在生产环境中导致签名失败")
    return None

def generate_signature(data: str, private_key) -> str:
    """
    使用RSA私钥生成数据签名
    """
    if not private_key:
        raise ValueError("私钥未加载")
    
    signature = private_key.sign(
        data.encode('utf-8'),
        padding.PKCS1v15(),
        hashes.SHA256()
    )
    
    # 将签名编码为base64字符串
    return base64.b64encode(signature).decode('utf-8')

def get_frontend_config_data() -> Dict[str, Any]:
    """
    获取前端配置数据
    使用配置映射将后端配置项转换为前端配置项，并包含前端默认配置
    """
    frontend_config = {}
    
    # 添加前端默认配置（前端特有配置项）
    frontend_config.update(settings.FRONTEND_DEFAULT_CONFIG)
    
    # 添加从后端映射的配置项
    for backend_key in settings.FRONTEND_CONFIG_WHITELIST:
        if hasattr(settings, backend_key):
            value = getattr(settings, backend_key)
            # 获取前端配置项名称
            frontend_key = settings.FRONTEND_CONFIG_MAPPING.get(backend_key, backend_key)
            
            # 特殊处理布尔值和其他类型
            if isinstance(value, bool):
                frontend_config[frontend_key] = value
            else:
                frontend_config[frontend_key] = str(value) if value is not None else ""
    return frontend_config

# 加载私钥（在模块加载时执行一次）
PRIVATE_KEY = load_private_key()

@router.post("/frontend-config/signed", response_model=FrontendConfigResponse)
def get_signed_frontend_config(request: ConfigRequest):
    """
    获取签名的前端配置
    
    客户端需要发送一个包含时间戳的请求，服务端将返回签名的配置数据。
    客户端可以使用公钥验证签名的真实性。
    """
    try:
        # 检查时间戳，防止重放攻击（允许5分钟内的请求）
        current_time = int(time.time())
        if abs(current_time - request.timestamp) > 300:  # 5分钟
            raise HTTPException(status_code=400, detail="请求已过期")
        
        # 获取配置数据
        frontend_config = get_frontend_config_data()
        
        # 添加时间戳
        timestamp = int(time.time())
        
        # 准备签名数据
        config_json = json.dumps(frontend_config, sort_keys=True)
        data_to_sign = f"{config_json}{timestamp}"
        
        # 生成签名
        signature = generate_signature(data_to_sign, PRIVATE_KEY)
        
        return FrontendConfigResponse(
            config=frontend_config,
            timestamp=timestamp,
            signature=signature
        )
    except ValueError as e:
        logger.error(f"签名失败: {str(e)}")
        raise HTTPException(status_code=500, detail=f"签名失败: {str(e)}")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"获取前端配置失败: {str(e)}")
        raise HTTPException(status_code=500, detail=f"获取前端配置失败: {str(e)}")

@router.get("/frontend-config/public")
def get_public_frontend_config():
    """
    获取公开的前端配置（无签名）
    """
    try:
        frontend_config = get_frontend_config_data()
        return {
            "config": frontend_config,
            "timestamp": int(time.time())
        }
    except Exception as e:
        logger.error(f"获取前端配置失败: {str(e)}")
        raise HTTPException(status_code=500, detail=f"获取前端配置失败: {str(e)}")

@router.get("/frontend-config/public-key")
def get_public_key():
    """
    获取用于验证签名的公钥
    """
    try:
        # 尝试从配置中加载公钥（来自环境变量）
        if settings.FRONTEND_PUBLIC_KEY:
            return {"public_key": settings.FRONTEND_PUBLIC_KEY}
        
        # 尝试从文件加载公钥
        key_file = ".frontend_public_key.pem"
        if os.path.exists(key_file):
            with open(key_file, "rb") as f:
                public_key_pem = f.read().decode('utf-8')
                return {"public_key": public_key_pem}
        
        raise HTTPException(status_code=500, detail="公钥未找到")
    except Exception as e:
        logger.error(f"获取公钥失败: {str(e)}")
        raise HTTPException(status_code=500, detail=f"获取公钥失败: {str(e)}")

@router.get("/frontend-config/whitelist")
def get_config_whitelist():
    """
    获取配置白名单（用于调试和文档）
    """
    return {
        "whitelist": list(settings.FRONTEND_CONFIG_WHITELIST),
        "description": "允许前端访问的配置项列表"
    }
from fastapi import APIRouter, Depends, HTTPException
from typing import List, Optional, Any
from app.services.admin.config_service import ConfigService
from app.schemas.admin import ConfigItem, ConfigUpdate, ConfigListResponse
from app.api.auth import get_current_active_admin_user
from app.utils.cache_manager import cache_manager
from app.utils.logger import get_logger

logger = get_logger(__name__)


router = APIRouter(prefix="/admin", tags=["配置项管理api"])

@router.get("/conf/configs", response_model=ConfigListResponse)
def get_configs(
    config_service: ConfigService = Depends(ConfigService),
    current_user: dict[str, Any] = Depends(get_current_active_admin_user)
):
    """
    获取所有配置项列表
    仅超级管理员可访问
    """
    try:
        config_items = config_service.get_all_config_items()
        return ConfigListResponse(items=config_items)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"获取配置项失败: {str(e)}")

@router.put("/conf/configs")
def update_config(
    config_update: ConfigUpdate,
    config_service: ConfigService = Depends(ConfigService),
    current_user: dict[str, Any] = Depends(get_current_active_admin_user)
):
    """
    更新配置项
    仅超级管理员可访问
    """
    try:
        success = config_service.update_config_item(config_update.key, config_update.value)
        if not success:
            raise HTTPException(status_code=400, detail=f"配置项 '{config_update.key}' 不存在")
        return {"message": "配置项更新成功"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"更新配置项失败: {str(e)}")

@router.get("/conf/configs/encryption-key")
def get_encryption_key(
    config_service: ConfigService = Depends(ConfigService),
    current_user: dict[str, Any] = Depends(get_current_active_admin_user)
):
    """
    获取加密密钥（仅用于备份）
    仅超级管理员可访问
    """
    try:
        return {"encryption_key": config_service.get_encryption_key()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"获取加密密钥失败: {str(e)}")
    


#手动刷新缓存
@router.post("/cache/refresh")
def refresh_cache(
    pattern: Optional[str] = None,
    current_user: dict[str, Any] = Depends(get_current_active_admin_user)
):
    """
    手动刷新缓存
    仅超级管理员可访问
    
    :param pattern: 可选的键模式，用于匹配要清除的缓存键
    :return: 清除的缓存键数量
    """
    try:
        if pattern is None:
            # 清除所有缓存
            cache_manager.clear()
            return {"message": "所有缓存已清除", "cleared_count": "all"}
        else:
            # 根据模式清除特定缓存
            cleared_count = 0
            keys = cache_manager.list_keys()
            for key in keys:
                if pattern in key:
                    cache_manager.delete(key)
                    cleared_count += 1
            return {"message": f"匹配模式 '{pattern}' 的缓存已清除", "cleared_count": cleared_count}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"刷新缓存失败: {str(e)}")

@router.get("/cache/keys")
def list_cache_keys(
    current_user: dict[str, Any] = Depends(get_current_active_admin_user)
):
    """
    列出所有缓存键
    仅超级管理员可访问
    """
    try:
        keys = cache_manager.list_keys()
        # 确保返回的键都是字符串类型
        string_keys = [str(key) for key in keys]
        return {"keys": string_keys, "count": len(string_keys)}
    except Exception as e:
        # 记录详细的错误信息
        logger.error(f"获取缓存键列表失败: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"获取缓存键列表失败: {str(e)}")
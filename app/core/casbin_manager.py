"""Casbin 权限管理器"""
import casbin
from typing import Optional, Any
from app.core.config import settings
from app.utils.logger import get_logger

logger = get_logger(__name__)

# 尝试导入数据库适配器，未安装时回退到文件策略
_csa_module = None
try:
    _csa_module = __import__('casbin_sqlalchemy_adapter')
except Exception:
    pass

class CasbinManager:
    """Casbin 管理器"""
    _instance = None
    _initialized = False
    _fallback = False

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def __init__(self):
        self.enforcer: Optional[Any] = None
        if not self._initialized:
            self._initialized = True
            self._init_casbin()

    def _init_casbin(self):
        """初始化 Casbin"""
        try:
            if not settings.ENABLE_CASBIN:
                self._fallback = True
                return
            
            if settings.CASBIN_ADAPTER_TYPE == "database" and _csa_module is not None:
                from app.database.database import engine
                adapter = _csa_module.Adapter(engine)
                self.enforcer = casbin.Enforcer(
                    settings.CASBIN_MODEL_PATH,
                    adapter
                )
            else:
                self.enforcer = casbin.Enforcer(
                    settings.CASBIN_MODEL_PATH,
                    settings.CASBIN_POLICY_PATH
                )
            self.enforcer.build_role_links()
            self._fallback = False
        except Exception as e:
            logger.error(f"Casbin 初始化失败，将回退到旧权限系统: {e}")
            self._fallback = True
    
    def is_available(self):
        """检查 Casbin 是否可用"""
        return not self._fallback and hasattr(self, 'enforcer')
    
    def check_permission(self, user, resource, action, scope="self"):
        """检查权限，失败时回退到旧系统"""
        if not self.is_available():
            return self._fallback_check_permission(user, resource, action, scope)
        assert self.enforcer is not None
        
        try:
            return self.enforcer.enforce(user, resource, action, scope)
        except Exception as e:
            logger.error(f"Casbin 权限检查失败，将回退到旧权限系统: {e}")
            return self._fallback_check_permission(user, resource, action, scope)
    
    def _fallback_check_permission(self, user, resource, action, scope="self"):
        """回退到旧的权限检查（同步标记，异步调用由 casbin_middleware 的 await 分支处理）"""
        # 此处不做异步操作（防止 run_until_complete 在已有事件循环中崩溃）
        # casbin_middleware.py:48 已使用 await FineGrainedPermissionService.check_api_permission 处理异步回退
        return False
    
    def _extract_user_id(self, user_identifier):
        """从用户标识符中提取 user_id"""
        # 处理格式如 "user:1" 的情况
        if isinstance(user_identifier, str) and user_identifier.startswith("user:"):
            try:
                return int(user_identifier.split(":")[1])
            except:
                pass
        # 处理直接是数字的情况
        if isinstance(user_identifier, int):
            return user_identifier
        # 处理字符串数字
        if isinstance(user_identifier, str) and user_identifier.isdigit():
            return int(user_identifier)
        return None
    
    def add_policy(self, role, resource, action, scope="self"):
        """添加权限策略"""
        if not self.is_available() or self.enforcer is None:
            return False
        
        try:
            return self.enforcer.add_policy(role, resource, action, scope)
        except Exception as e:
            logger.error(f"Casbin 添加策略失败: {e}")
            return False
    
    def remove_policy(self, role, resource, action, scope="self"):
        """移除权限策略"""
        if not self.is_available() or self.enforcer is None:
            return False
        
        try:
            return self.enforcer.remove_policy(role, resource, action, scope)
        except Exception as e:
            logger.error(f"Casbin 移除策略失败: {e}")
            return False
    
    def add_role_for_user(self, user, role):
        """为用户添加角色"""
        if not self.is_available() or self.enforcer is None:
            return False
        
        try:
            return self.enforcer.add_grouping_policy(user, role)
        except Exception as e:
            logger.error(f"Casbin 添加角色失败: {e}")
            return False
    
    def remove_role_for_user(self, user, role):
        """移除用户角色"""
        if not self.is_available() or self.enforcer is None:
            return False
        
        try:
            return self.enforcer.remove_grouping_policy(user, role)
        except Exception as e:
            logger.error(f"Casbin 移除角色失败: {e}")
            return False
    
    def sync_roles(self, roles):
        """同步角色权限"""
        if not self.is_available() or self.enforcer is None:
            return False
        
        try:
            # 清除现有策略
            self.enforcer.clear_policy()
            
            # 添加新策略
            for role in roles:
                for permission in role.permissions:
                    # 使用权限的 data_scope，如果没有则使用默认值
                    data_scope = getattr(permission, 'data_scope', 'self')
                    self.enforcer.add_policy(
                        role.code,
                        permission.resource,
                        permission.action,
                        data_scope
                    )
            
            # 重建角色链接
            self.enforcer.build_role_links()
            return True
        except Exception as e:
            logger.error(f"Casbin 同步角色失败: {e}")
            return False
    

# 创建全局实例
casbin_manager = CasbinManager()
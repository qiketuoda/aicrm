"""缓存管理器"""
import json
from typing import Optional, Any, List, Dict
from app.core.config import settings
from app.utils.logger import get_logger
# 导入缓存后端实现

logger = get_logger(__name__)
from .cache_backend import CacheBackend, MemoryCache, RedisCache

class CacheManager:
    """缓存管理器"""
    
    def __init__(self):
        self._backend: Optional[CacheBackend] = None
        # 从环境变量获取默认缓存超时时间，如果未设置则使用默认值1800秒(30分钟)
        self.CACHE_DEFAULT_TIMEOUT = getattr(settings, 'CACHE_DEFAULT_TIMEOUT', 1800)
        # 从环境变量获取缓存配置，如果未设置则使用默认配置
        self.CACHE_CONFIG = self._load_cache_config()
        self._init_backend()
    
    def _load_cache_config(self) -> Dict[str, int]:
        """从环境变量加载缓存配置"""
        try:
            # 尝试从环境变量获取缓存配置
            cache_config_str = getattr(settings, 'CACHE_CONFIG', None)
            if cache_config_str:
                # 解析JSON格式的配置字符串
                return json.loads(cache_config_str)
            else:
                # 使用默认配置
                return {
                    'dict:*': 3600,      # 字典缓存1小时
                    'user:*': 1800,      # 用户缓存30分钟
                    'config:*': 7200,    # 配置缓存2小时
                    'session:*': 3600,   # 会话缓存1小时
                    'login_attempts:*': 3600,  # 登录尝试次数缓存1小时
                    'concurrent:*': 3600,  # 并发访问计数缓存1小时
                }
        except (json.JSONDecodeError, AttributeError, TypeError):
            # 如果解析失败，使用默认配置
            return {
                'dict:*': 3600,      # 字典缓存1小时
                'user:*': 1800,      # 用户缓存30分钟
                'config:*': 7200,    # 配置缓存2小时
                'session:*': 3600,   # 会话缓存1小时
                'login_attempts:*': 3600,  # 登录尝试次数缓存1小时
                'concurrent:*': 3600,  # 并发访问计数缓存1小时
            }
    
    def _init_backend(self) -> None:
        """根据配置初始化缓存后端"""
        cache_type = getattr(settings, 'CACHE_TYPE', 'memory')
        
        try:
            if cache_type == "memory":
                self._backend = MemoryCache()
            elif cache_type == "redis":
                redis_url = getattr(settings, 'CACHE_REDIS_URL', 'redis://localhost:6379/0')
                redis_db = getattr(settings, 'CACHE_REDIS_DB', 0)
                self._backend = RedisCache(redis_url, redis_db)
            else:
                # 默认使用内存缓存
                self._backend = MemoryCache()
        except Exception as e:
            # 如果初始化缓存后端失败，默认使用内存缓存
            logger.error(f"缓存后端初始化失败: {e}，使用内存缓存作为后备方案")
            self._backend = MemoryCache()
    
    def get(self, key: str) -> Optional[Any]:
        """获取缓存值"""
        if self._backend is None:
            return None
        try:
            return self._backend.get(key)
        except Exception:
            # 如果获取缓存失败，返回None而不中断程序
            return None
    
    def set(self, key: str, value: Any, timeout: Optional[int] = None) -> None:
        """设置缓存值"""
        if self._backend is not None:
            try:
                # 如果没有指定超时时间，则根据key匹配配置中的超时时间
                if timeout is None:
                    timeout = self._get_expire_time_by_key(key)
                else:
                    # 使用指定的超时时间
                    timeout = timeout or getattr(settings, 'CACHE_DEFAULT_TIMEOUT', self.CACHE_DEFAULT_TIMEOUT)
                self._backend.set(key, value, timeout)
            except Exception:
                # 如果设置缓存失败，静默处理
                pass
    
    def delete(self, key: str) -> None:
        """删除缓存值"""
        if self._backend is not None:
            try:
                self._backend.delete(key)
            except Exception:
                # 如果删除缓存失败，静默处理
                pass

    def incr(self, key: str, amount: int = 1, timeout: Optional[int] = None) -> int:
        """原子递增并返回新值（限流专用，避免竞态条件）"""
        if self._backend is None:
            return 0
        try:
            new_val = self._backend.incr(key, amount)
            if timeout is not None:
                # Redis 用 EXPIRE 只设 TTL 不改写值；Memory 用 set 保存值+过期
                self._backend.set(key, new_val, timeout)
            return new_val
        except Exception:
            return 0
    
    def clear(self) -> None:
        """清空缓存"""
        if self._backend is not None:
            try:
                self._backend.clear()
            except Exception:
                # 如果清空缓存失败，静默处理
                pass

    def list_keys(self) -> List[str]:
        """列出所有缓存键"""
        if self._backend is not None:
            return self._backend.list_keys()
        return []
    
    def _get_expire_time_by_key(self, key: str) -> int:
        """根据key匹配配置中的过期时间"""
        for pattern, expire in self.CACHE_CONFIG.items():
            # 简单的通配符匹配
            if pattern.endswith('*'):
                prefix = pattern[:-1]
                if key.startswith(prefix):
                    return expire
            elif pattern == key:
                return expire
        # 默认过期时间
        return getattr(settings, 'CACHE_DEFAULT_TIMEOUT', self.CACHE_DEFAULT_TIMEOUT)
    
    def invalidate_related_cache(self, url_path: str, method: str) -> int:
        """根据请求URL和方法清除相关缓存
        :param url_path: 请求的URL路径
        :param method: HTTP方法
        :return: 清除的缓存键数量
        """
        if self._backend is None or method == "GET":
            return 0
        
        cleared_count = 0
        try:
            # 根据URL路径确定需要清除的缓存模式
            patterns_to_clear = []
    
            # 处理CRM相关路径
            if "/crm/" in url_path:
                # 提取实体名称，例如从 /api/v1/crm/customers/3 提取 customers
                path_parts = url_path.split("/")
                if len(path_parts) >= 5 and path_parts[3] == "crm":
                    entity_name = path_parts[4]
                
                    # 添加多种模式以确保清除所有相关缓存
                    # 1. 基本列表路径
                    patterns_to_clear.extend([
                        f"/api/v1/crm/{entity_name}",
                        f"/crm/{entity_name}",
                        f"/{entity_name}",
                        f"crm/{entity_name}"
                    ])

                
                    # 2. 包含查询参数的路径模式
                    patterns_to_clear.extend([
                        f"/api/v1/crm/{entity_name}?",
                        f"/crm/{entity_name}?",
                        f"/{entity_name}?"
                    ])

                    # 3. 特定实体的路径（用于删除场景）
                    if len(path_parts) >= 6:  # 如 /api/v1/crm/products/123
                        entity_id = path_parts[5]
                        patterns_to_clear.append(f"/api/v1/crm/{entity_name}/{entity_id}")
                        patterns_to_clear.append(f"/crm/{entity_name}/{entity_id}")
                    
            # 处理管理员相关路径
            elif "/admin/" in url_path:
                path_parts = url_path.split("/")
                if len(path_parts) >= 5 and path_parts[3] == "admin":
                    entity_name = path_parts[4]  # 修复：添加缺失的冒号
                    patterns_to_clear.extend([
                        f"/api/v1/admin/{entity_name}",
                        f"/admin/{entity_name}",
                        f"/api/v1/admin/{entity_name}?",
                        f"/admin/{entity_name}?"
                    ])

            # 特别处理用户相关的路径，因为用户删除会影响多个地方
            if "users" in url_path or "user" in url_path:
                patterns_to_clear.extend([
                    "/api/v1/crm/users",  # 用户列表
                    "/api/v1/admin/users", # 管理员用户列表
                    "/api/v1/users",       # 通用用户API
                    "/api/v1/crm/users?",
                    "/api/v1/admin/users?",
                    "/api/v1/users?"
                ])

            # 清除匹配的缓存（方案1：缓存键含路径前缀，前缀匹配精准删除）
            keys = self._backend.list_keys()
            for key in keys:
                is_match = False
                # 主路径：缓存键 prefix 匹配 cache:{pattern}:...
                for pattern in patterns_to_clear:
                    if key.startswith(f"cache:{pattern}"):
                        is_match = True
                        break

                if not is_match:
                    # 兼容旧格式缓存键：读缓存内容检查 X-Cache-URL
                    cached_data = self.get(key)
                    if cached_data and isinstance(cached_data, dict) and "headers" in cached_data:
                        if "X-Cache-URL" in cached_data["headers"]:
                            if self._is_related_resource(url_path, cached_data["headers"]["X-Cache-URL"]):
                                is_match = True

                if is_match:
                    self._backend.delete(key)
                    cleared_count += 1
                            
        except Exception as e:
            # 记录错误但不中断操作
            logger.error(f"自动清除相关缓存失败: {e}")
        
        return cleared_count
    
    def _is_related_resource(self, operation_url: str, cached_url: str) -> bool:
        """
        检查两个URL是否涉及相同的资源类型
        :param operation_url: 当前操作的URL
        :param cached_url: 缓存中存储的URL
        :return: 是否相关
        """
        # 解析URL路径部分
        import urllib.parse
        parsed_operation = urllib.parse.urlparse(operation_url)
        parsed_cached = urllib.parse.urlparse(cached_url)
        
        op_path_parts = parsed_operation.path.strip('/').split('/')
        cached_path_parts = parsed_cached.path.strip('/').split('/')
        
        # 检查API版本是否匹配（通常是第3个部分）
        if len(op_path_parts) >= 3 and len(cached_path_parts) >= 3:
            # 检查是否都是API v1
            if op_path_parts[0] == cached_path_parts[0] and op_path_parts[1] == cached_path_parts[1]:
                # 检查是否在同一模块下（crm或admin）
                if len(op_path_parts) >= 3 and len(cached_path_parts) >= 3:
                    if op_path_parts[2] == cached_path_parts[2]:
                        # 检查实体类型是否相同
                        if len(op_path_parts) >= 4 and len(cached_path_parts) >= 4:
                            if op_path_parts[3] == cached_path_parts[3]:
                                return True
        
        # 检查是否都涉及相同的主要实体（如customers, products等）
        for part in op_path_parts:
            if part and part in ['crm', 'admin']:  # 检查下一部分是否是实体类型
                idx = op_path_parts.index(part)
                if idx + 1 < len(op_path_parts):
                    op_entity = op_path_parts[idx + 1]
                    for c_part in cached_path_parts:
                        if c_part in ['crm', 'admin']:
                            c_idx = cached_path_parts.index(c_part)
                            if c_idx + 1 < len(cached_path_parts):
                                cached_entity = cached_path_parts[c_idx + 1]
                                if op_entity == cached_entity:
                                    return True
        
        # 新增：更精确的路径匹配逻辑
        # 检查是否操作的是同一类型的资源（即使ID不同）
        if len(op_path_parts) >= 5 and len(cached_path_parts) >= 5:
            # 检查模块和实体类型是否相同 (如 /api/v1/crm/customers)
            op_module_entity = f"{op_path_parts[2]}/{op_path_parts[3]}" if len(op_path_parts) >= 4 else ""
            cached_module_entity = f"{cached_path_parts[2]}/{cached_path_parts[3]}" if len(cached_path_parts) >= 4 else ""
            
            if op_module_entity and op_module_entity == cached_module_entity:
                # 如果是相同模块和实体，再检查ID是否都是数字（表示同类型的资源操作）
                op_has_id = len(op_path_parts) >= 5 and op_path_parts[4].isdigit()
                cached_has_id = len(cached_path_parts) >= 5 and cached_path_parts[4].isdigit()
                
                # 如果两者都在同一模块的相同实体下（无论ID是否相同）
                if op_module_entity == cached_module_entity:
                    return True
        
        # 增强：处理代理环境下的路径匹配
        # 在代理环境下，可能有额外的路径前缀，如 /api/v1/crm/customers 和 /proxy/api/v1/crm/customers
        # 检查路径的后缀是否匹配
        op_path_full = parsed_operation.path
        cached_path_full = parsed_cached.path
        
        # 查找后缀匹配
        if op_path_full.endswith(cached_path_full) or cached_path_full.endswith(op_path_full):
            return True
        
        # 检查路径的最后几个部分是否匹配
        # 例如 /api/v1/crm/customers 和 /prefix/api/v1/crm/customers
        # 取路径的最后几部分进行比较
        op_path_parts_rev = op_path_parts[-4:] if len(op_path_parts) >= 4 else op_path_parts
        cached_path_parts_rev = cached_path_parts[-4:] if len(cached_path_parts) >= 4 else cached_path_parts
        
        # 检查最后几个路径段是否相同
        if len(op_path_parts_rev) == len(cached_path_parts_rev):
            if op_path_parts_rev == cached_path_parts_rev:
                return True
        
        # 检查是否至少有共同的实体类型
        op_path_str = '/'.join(op_path_parts)
        cached_path_str = '/'.join(cached_path_parts)
        
        # 检查是否都包含相同的实体类型
        common_entities = ['customers', 'leads', 'opportunities', 'contracts', 'products', 'users', 'orders', 'invoices']
        for entity in common_entities:
            if entity in op_path_str and entity in cached_path_str:
                # 如果两个路径都包含相同的实体类型
                # 检查是否在相同模块下
                op_in_crm = 'crm' in op_path_str
                cached_in_crm = 'crm' in cached_path_str
                op_in_admin = 'admin' in op_path_str
                cached_in_admin = 'admin' in cached_path_str
                
                # 如果都在相同模块下，认为是相关资源
                if (op_in_crm and cached_in_crm) or (op_in_admin and cached_in_admin):
                    return True
        
        return False
    

    # ===================== 新增：通用缓存删除工具函数（写操作直接调用，零错误） =====================
    def delete_associated_cache(self, request, target_path: str, method: str = "GET", query_params: Optional[list[str]] = None):
        """
        写操作(POST/PUT/DELETE)专用：精准删除指定接口的缓存，不用手动构造Request！
        :param request: 当前写操作的真实request对象（直接传入即可）
        :param target_path: 要删除的GET接口路径 如 "/items" 或 "/items/1"
        :param method: 要删除的请求方法，固定GET
        :param query_params: 要删除的查询参数，无则传空列表
        """
        # 生成和真实GET请求完全一致的缓存键
        cache_key = self._generate_cache_key_for_request(request, target_path, method, query_params)
        
        # 精准删除缓存
        self.delete(cache_key)
        return cache_key


    def _generate_cache_key_for_request(self, request, target_path: str, method: str = "GET", query_params: Optional[list[str]] = None):
        """
        为指定的请求参数生成缓存键
        这个函数会基于请求的真实信息（包括代理头）生成缓存键
        """
        import hashlib
        import urllib.parse
        
        # 检查是否为用户特定的路径
        user_specific_paths = getattr(settings, 'NO_CACHE_PATHS', [
            "/api/v1/auth/login",
            "/api/v1/auth/logout",
            "/api/v1/admin/auth/login",
            "/api/v1/users/me"
        ])
        
        path_str = target_path
        if path_str in user_specific_paths or path_str.startswith("/api/v1/crm/users") or path_str.startswith("/api/v1/admin/users") or path_str.startswith("/api/v1/users"):
            # 对于用户特定的路径，添加用户标识符到缓存键中
            user_identity = getattr(request.state, 'current_user_id', 'anonymous')
            
            # 1. 获取【前端真实请求】的协议 + 域名（核心！从请求头中获取，不是后端本地地址）
            # X-Forwarded-Proto：代理传递的真实协议(http/https)，nginx/caddy/cloudflare都会带
            scheme = request.headers.get(settings.PROXY_HEADER_SCHEME, request.url.scheme) if settings.PROXY_HEADERS_ENABLED else request.url.scheme
            # X-Forwarded-Host：代理传递的真实域名(如xxx.com)，优先级最高
            host = request.headers.get(settings.PROXY_HEADER_HOST, request.url.netloc) if settings.PROXY_HEADERS_ENABLED else request.url.netloc
            
            # 2. 获取【前端真实请求】的完整路径（包含代理前缀，如/api/items/1）
            # X-Forwarded-Path：自定义代理头（nginx需要配置），没有则用原生path
            path = request.headers.get(settings.PROXY_HEADER_PATH, target_path) if settings.PROXY_HEADERS_ENABLED else target_path
            
            # 3. 请求方法+排序后的查询参数（避免参数顺序不同导致key不同）
            request_method = method.lower()
            # 如果提供了查询参数，使用这些参数；否则使用原始请求的参数
            if query_params:
                # 将列表转换为字典格式
                query_dict = {}
                for param in query_params:
                    if isinstance(param, tuple) and len(param) == 2:
                        query_dict[param[0]] = param[1]
                query_params_sorted = sorted(query_dict.items())
            else:
                query_params_sorted = sorted(request.query_params.items())
            
            # 拼接所有核心唯一标识，生成缓存键（哈希处理避免过长）
            key_str = f"{scheme}_{host}_{path}_{request_method}_{str(query_params_sorted)}_{user_identity}"
        else:
            # 1. 获取【前端真实请求】的协议 + 域名（核心！从请求头中获取，不是后端本地地址）
            # X-Forwarded-Proto：代理传递的真实协议(http/https)，nginx/caddy/cloudflare都会带
            scheme = request.headers.get(settings.PROXY_HEADER_SCHEME, request.url.scheme) if settings.PROXY_HEADERS_ENABLED else request.url.scheme
            # X-Forwarded-Host：代理传递的真实域名(如xxx.com)，优先级最高
            host = request.headers.get(settings.PROXY_HEADER_HOST, request.url.netloc) if settings.PROXY_HEADERS_ENABLED else request.url.netloc
            
            # 2. 获取【前端真实请求】的完整路径（包含代理前缀，如/api/items/1）
            # X-Forwarded-Path：自定义代理头（nginx需要配置），没有则用原生path
            path = request.headers.get(settings.PROXY_HEADER_PATH, target_path) if settings.PROXY_HEADERS_ENABLED else target_path
            
            # 3. 请求方法+排序后的查询参数（避免参数顺序不同导致key不同）
            request_method = method.lower()
            # 如果提供了查询参数，使用这些参数；否则使用原始请求的参数
            if query_params:
                # 将列表转换为字典格式
                query_dict = {}
                for param in query_params:
                    if isinstance(param, tuple) and len(param) == 2:
                        query_dict[param[0]] = param[1]
                query_params_sorted = sorted(query_dict.items())
            else:
                query_params_sorted = sorted(request.query_params.items())
            
            # 拼接所有核心唯一标识，生成缓存键（哈希处理避免过长）
            key_str = f"{scheme}_{host}_{path}_{request_method}_{str(query_params_sorted)}"
        
        key_hash = hashlib.md5(key_str.encode()).hexdigest()[:12]
        cache_key = f"cache:{path}:{key_hash}"
        return cache_key


    
    def clear_user_caches_by_identity(self, username: str, user_identity: Optional[str] = None) -> int:
        """根据用户身份精准清除缓存
        :param username: 用户名
        :param user_identity: 用户标识（用户名+token哈希），如果提供则更精准
        :return: 清除的缓存键数量
        """
        if self._backend is None:
            return 0
            
        cleared_count = 0
        try:
            cache_keys = self._backend.list_keys()
            
            # 构建匹配模式 - 改进匹配逻辑，使用更全面的用户相关路径
            user_patterns = [
                f"/api/v1/crm/users/{username}",  # 单个用户详情
                f"/api/v1/admin/users/{username}",  # 管理员用户详情
                f"/api/v1/users/{username}",  # 通用用户详情
                f"/api/v1/crm/users",  # 用户列表
                f"/api/v1/admin/users",  # 管理员用户列表
                f"/api/v1/users",  # 通用用户API
            ]
            
            # 也包括与用户相关的其他资源（如客户、订单等）
            user_related_patterns = [
                f"/api/v1/crm/customers?assigned_to={username}",
                f"/api/v1/crm/opportunities?assigned_to={username}",
                f"/api/v1/crm/orders?assigned_to={username}",
                f"/api/v1/crm/contracts?assigned_to={username}",
                f"/api/v1/crm/followups?assigned_to={username}",
            ]
            
            all_patterns = user_patterns + user_related_patterns
            
            for key in cache_keys:
                # 优先用前缀匹配（新格式缓存键 cache:{path}:{hash}）
                is_match = False
                for pattern in all_patterns:
                    if key.startswith(f"cache:{pattern}"):
                        is_match = True
                        break

                if not is_match:
                    # 兼容旧格式或非标准键：读缓存内容检查 X-Cache-URL
                    cached_data = self.get(key)
                    if cached_data and isinstance(cached_data, dict) and "headers" in cached_data:
                        if "X-Cache-URL" in cached_data["headers"]:
                            cached_url = cached_data["headers"]["X-Cache-URL"]
                            for pattern in all_patterns:
                                if pattern in cached_url:
                                    is_match = True
                                    break
                    # 最后兜底：检查键中是否包含用户标识
                    if not is_match and (username in key or (user_identity and user_identity in key)):
                        is_match = True

                if is_match:
                    self._backend.delete(key)
                    cleared_count += 1
                        
        except Exception as e:
            logger.error(f"精准清除用户缓存时出错: {e}")
            
        return cleared_count

    def match_keys_by_pattern(self, pattern: str) -> List[str]:
        """根据模式匹配缓存键
        :param pattern: 模式字符串，支持 * 通配符
        :return: 匹配的键列表
        """
        if self._backend is None:
            return []
            
        all_keys = self._backend.list_keys()
        matched_keys = []
        
        if '*' in pattern:
            # 处理通配符模式
            prefix = pattern.split('*')[0]
            for key in all_keys:
                if key.startswith(prefix):
                    matched_keys.append(key)
        else:
            # 精确匹配
            for key in all_keys:
                if pattern in key:
                    matched_keys.append(key)
                    
        return matched_keys

# 创建全局缓存管理器实例
cache_manager = CacheManager()
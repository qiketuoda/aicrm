"""
自定义业务异常类

统一错误处理，替代 service 层直接抛出 ValueError。
"""

from typing import Optional, Any


class AppException(Exception):
    """应用基础异常"""
    def __init__(self, detail: str = "应用内部错误", code: int = 500):
        self.detail = detail
        self.code = code
        super().__init__(self.detail)


class NotFoundException(AppException):
    """资源不存在"""
    def __init__(self, entity: str, entity_id: Any = None):
        detail = f"{entity} 不存在" if entity_id is None else f"{entity} (id={entity_id}) 不存在"
        super().__init__(detail=detail, code=404)


class AlreadyExistsException(AppException):
    """资源已存在"""
    def __init__(self, entity: str, field: str, value: Any):
        super().__init__(detail=f"{entity} 的 {field} '{value}' 已被占用", code=409)


class PermissionDeniedException(AppException):
    """权限不足"""
    def __init__(self, detail: str = "权限不足"):
        super().__init__(detail=detail, code=403)


class ValidationException(AppException):
    """参数校验失败"""
    def __init__(self, detail: str):
        super().__init__(detail=detail, code=400)

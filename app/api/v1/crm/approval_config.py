# app/api/v1/crm/approval_config.py
from fastapi import APIRouter, Depends
from app.core.config import settings
from app.core.deps import get_current_user
from app.models.users import User

router = APIRouter(prefix="/crm", tags=["审批配置"])

@router.get("/approval-mode", summary="获取审批模式配置")

async def get_approval_mode(
    current_user: User = Depends(get_current_user)
):
    """
    获取当前配置的审批模式
    返回: { "mode": "js-sdk" | "native" }
    """
    return {
        "code": 200,
        "message": "success",
        "data": {
            "mode": settings.APPROVAL_MODE or "js-sdk"
        }
    }
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from app.database import get_db
from app.services.crm import WeChatWorkService, DingTalkService
from app.core.deps import get_current_active_admin_superuser
from app.models.users import User


router = APIRouter(prefix="/sync", tags=["企微和钉钉组织成员信息手动刷新api"])

@router.get("/dingtalk")
async def sync_dingtalk_users(
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_superuser)
):
    """
    手动同步钉钉组织成员到CRM系统用户 (仅限管理员超级用户访问)
    """
    try:
        dingtalk_service = DingTalkService()
        stats = await dingtalk_service.sync_dingtalk_users(db)
        return {
            "success": True,
            "message": "钉钉用户同步完成",
            "stats": stats
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"同步钉钉用户失败: {str(e)}")

@router.get("/wechat-work")
async def sync_wechat_work_users(
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_superuser)
):
    """
    手动同步企业微信组织成员到CRM系统用户 (仅限管理员超级用户访问)
    """
    try:
        wechat_service = WeChatWorkService()
        stats = await wechat_service.sync_wechat_work_users(db)
        return {
            "success": True,
            "message": "企业微信用户同步完成",
            "stats": stats
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"同步企业微信用户失败: {str(e)}")
    
# 调试接口，不用于生产环境
@router.get("/wechat-work/user/{user_id}")
async def get_wechat_work_user_detail(
    user_id: str,
    current_user = Depends(get_current_active_admin_superuser)
):
    """
    获取企业微信指定用户详细信息 (仅限管理员超级用户访问)
    用于调试企业微信授权登录时用户信息获取问题
    """
    try:
        wechat_service = WeChatWorkService()
        user_detail = await wechat_service.get_user_detail(user_id)
        
        # 判断是否为管理员
        is_admin = wechat_service._is_admin_user(user_detail)
        
        return {
            "success": True,
            "user_detail": user_detail,
            "is_admin": is_admin,
            "admin_check_info": {
                "department_ids": user_detail.get("department", []),
                "is_leader_in_dept": user_detail.get("is_leader_in_dept", []),
                "check_logic": f"用户在部门ID为1的部门中是否为负责人: {is_admin}"
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"获取企业微信用户详细信息失败: {str(e)}")

@router.get("/wechat-work/test-admin-check")
async def test_admin_check(
    user_id: str,
    current_user = Depends(get_current_active_admin_superuser)
):
    """
    测试管理员判断逻辑 (仅限管理员超级用户访问)
    """
    try:
        wechat_service = WeChatWorkService()
        user_detail = await wechat_service.get_user_detail(user_id)
        
        # 显示详细判断过程
        department_ids = user_detail.get("department", [])
        is_leader_in_dept = user_detail.get("is_leader_in_dept", [])
        
        # 手动执行判断逻辑
        index_of_dept_1 = department_ids.index(1) if 1 in department_ids else -1
        is_leader_at_dept_1 = None
        if index_of_dept_1 != -1 and len(is_leader_in_dept) > index_of_dept_1:
            is_leader_at_dept_1 = is_leader_in_dept[index_of_dept_1] == 1
        
        return {
            "user_id": user_id,
            "user_detail": user_detail,
            "analysis": {
                "department_ids": department_ids,
                "is_leader_in_dept": is_leader_in_dept,
                "index_of_dept_1": index_of_dept_1,
                "is_leader_at_dept_1": is_leader_at_dept_1,
                "is_admin": wechat_service._is_admin_user(user_detail)
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"测试管理员判断逻辑失败: {str(e)}")
    

@router.get("/wechat-work/users")
async def list_wechat_work_users(
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_active_admin_superuser)
):
    """
    列出系统中所有企业微信用户 (仅限管理员超级用户访问)
    用于调试和查找有效的企业微信用户ID
    """
    try:
        # 查询用户表中的企业微信用户
        stmt = select(User).where(User.wechat_work_id.isnot(None))
        result = await db.execute(stmt)
        users = result.scalars().all()
        
        wechat_users = []
        for user in users:
            wechat_users.append({
                "user_id": user.user_id,
                "wechat_work_id": user.wechat_work_id,
                "username": user.username,
                "full_name": user.full_name,
                "type": user.user_type,  # 使用user_type字段区分用户类型
                "is_admin": user.is_admin
            })
        
        return {
            "success": True,
            "wechat_users": wechat_users,
            "total": len(wechat_users)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"获取企业微信用户列表失败: {str(e)}")
    

#获取应用管理员信息
@router.get("/wechat-work/agent")
async def get_wechat_work_agent_info(
    current_user = Depends(get_current_active_admin_superuser)
):
    """
    获取企业微信应用信息 (仅限管理员超级用户访问)
    用于调试和验证应用管理员信息获取
    """
    try:
        wechat_service = WeChatWorkService()
        agent_info = await wechat_service.get_agent_info()
        
        return {
            "success": True,
            "agent_info": agent_info
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"获取企业微信应用信息失败: {str(e)}")
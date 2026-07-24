# app/api/v1/crm/native_approval.py
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import joinedload
from app.database import get_db
from app.core.deps import get_current_user
from app.models.users import User
from app.models.contracts import Contract
from app.services.wechat.workflow_service import WorkflowService
from app.core.config import settings

router = APIRouter(prefix="/crm", tags=["原生审批"])

@router.post("/contracts/{contract_id}/initiate-native-approval", summary="发起原生审批")
async def initiate_native_approval(
    contract_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    发起企微原生审批
    """
    # 查找合同，预先加载客户关系
    stmt = select(Contract).options(joinedload(Contract.customer)).where(Contract.id == contract_id)
    result = await db.execute(stmt)
    contract = result.scalar_one_or_none()
    if not contract:
        raise HTTPException(status_code=404, detail="合同不存在")
    
    # 调用企微API发起审批
    workflow_service = WorkflowService()
    # 获取客户名称
    customer_name = contract.customer.customer_name if contract.customer else ""
    approval_result = await workflow_service.initiate_approval(
        contract_id=contract_id,
        contract_data={
            "contract_number": contract.contract_number,
            "contract_name": contract.name,
            "amount": contract.amount,
            "customer_name": customer_name
        },
        user_id=str(current_user.user_id)
    )
    
    # 更新合同审批信息
    contract.approval_third_no = approval_result["third_no"]
    setattr(contract, 'status', "pending_approval")
    await db.commit()
    
    return {
        "code": 200,
        "message": "审批发起成功",
        "data": {
            "third_no": approval_result["third_no"],
            "approval_url": approval_result["approval_url"]
        }
    }
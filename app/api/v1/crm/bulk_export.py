from fastapi import APIRouter, Depends, Query, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional
import logging

from app.database import get_db
from app.services.crm.bulk_export_service import BulkExportService
from app.models import User
from app.api.auth import get_current_active_admin_user

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/crm/bulk-export", tags=["批量导出"])


@router.get("/customers")
async def export_customers(
    ids: Optional[str] = Query(None, description="要导出的客户ID列表，为空则导出所有，格式为逗号分隔的整数"),
    current_user: User = Depends(get_current_active_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """
    导出客户数据
    - ids: 可选，要导出的客户ID列表，为空则导出所有，格式为逗号分隔的整数
    """
    try:
        # 解析ids参数
        customer_ids = None
        if ids:
            try:
                customer_ids = [int(id.strip()) for id in ids.split(',')]
            except ValueError:
                raise HTTPException(status_code=400, detail="ids参数格式错误，应为逗号分隔的整数")
        
        output = await BulkExportService.export_customers(db, customer_ids)
        return StreamingResponse(
            output,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={
                "Content-Disposition": f"attachment; filename=customers_{current_user.id}_{current_user.username}.xlsx"
            }
        )
    except Exception as e:
        logger.error(f"导出客户数据失败: {str(e)}")
        raise HTTPException(status_code=500, detail=f"导出客户数据失败: {str(e)}")


@router.get("/contacts")
async def export_contacts(
    ids: Optional[str] = Query(None, description="要导出的联系人ID列表，为空则导出所有，格式为逗号分隔的整数"),
    current_user: User = Depends(get_current_active_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """
    导出联系人数据
    - ids: 可选，要导出的联系人ID列表，为空则导出所有，格式为逗号分隔的整数
    """
    try:
        # 解析ids参数
        contact_ids = None
        if ids:
            try:
                contact_ids = [int(id.strip()) for id in ids.split(',')]
            except ValueError:
                raise HTTPException(status_code=400, detail="ids参数格式错误，应为逗号分隔的整数")
        
        output = await BulkExportService.export_contacts(db, contact_ids)
        return StreamingResponse(
            output,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={
                "Content-Disposition": f"attachment; filename=contacts_{current_user.id}_{current_user.username}.xlsx"
            }
        )
    except Exception as e:
        logger.error(f"导出联系人数据失败: {str(e)}")
        raise HTTPException(status_code=500, detail=f"导出联系人数据失败: {str(e)}")


@router.get("/follow-ups")
async def export_follow_ups(
    ids: Optional[str] = Query(None, description="要导出的跟进记录ID列表，为空则导出所有，格式为逗号分隔的整数"),
    current_user: User = Depends(get_current_active_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """
    导出跟进记录数据
    - ids: 可选，要导出的跟进记录ID列表，为空则导出所有，格式为逗号分隔的整数
    """
    try:
        # 解析ids参数
        follow_up_ids = None
        if ids:
            try:
                follow_up_ids = [int(id.strip()) for id in ids.split(',')]
            except ValueError:
                raise HTTPException(status_code=400, detail="ids参数格式错误，应为逗号分隔的整数")
        
        output = await BulkExportService.export_follow_ups(db, follow_up_ids)
        return StreamingResponse(
            output,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={
                "Content-Disposition": f"attachment; filename=follow_ups_{current_user.id}_{current_user.username}.xlsx"
            }
        )
    except Exception as e:
        logger.error(f"导出跟进记录数据失败: {str(e)}")
        raise HTTPException(status_code=500, detail=f"导出跟进记录数据失败: {str(e)}")


@router.get("/opportunities")
async def export_opportunities(
    ids: Optional[str] = Query(None, description="要导出的商机ID列表，为空则导出所有，格式为逗号分隔的整数"),
    current_user: User = Depends(get_current_active_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """
    导出商机数据
    - ids: 可选，要导出的商机ID列表，为空则导出所有，格式为逗号分隔的整数
    """
    try:
        # 解析ids参数
        opportunity_ids = None
        if ids:
            try:
                opportunity_ids = [int(id.strip()) for id in ids.split(',')]
            except ValueError:
                raise HTTPException(status_code=400, detail="ids参数格式错误，应为逗号分隔的整数")
        
        output = await BulkExportService.export_opportunities(db, opportunity_ids)
        return StreamingResponse(
            output,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={
                "Content-Disposition": f"attachment; filename=opportunities_{current_user.id}_{current_user.username}.xlsx"
            }
        )
    except Exception as e:
        logger.error(f"导出商机数据失败: {str(e)}")
        raise HTTPException(status_code=500, detail=f"导出商机数据失败: {str(e)}")


@router.get("/contracts")
async def export_contracts(
    ids: Optional[str] = Query(None, description="要导出的合同ID列表，为空则导出所有，格式为逗号分隔的整数"),
    current_user: User = Depends(get_current_active_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """
    导出合同数据
    - ids: 可选，要导出的合同ID列表，为空则导出所有，格式为逗号分隔的整数
    """
    try:
        # 解析ids参数
        contract_ids = None
        if ids:
            try:
                contract_ids = [int(id.strip()) for id in ids.split(',')]
            except ValueError:
                raise HTTPException(status_code=400, detail="ids参数格式错误，应为逗号分隔的整数")
        
        output = await BulkExportService.export_contracts(db, contract_ids)
        return StreamingResponse(
            output,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={
                "Content-Disposition": f"attachment; filename=contracts_{current_user.id}_{current_user.username}.xlsx"
            }
        )
    except Exception as e:
        logger.error(f"导出合同数据失败: {str(e)}")
        raise HTTPException(status_code=500, detail=f"导出合同数据失败: {str(e)}")


@router.get("/orders")
async def export_orders(
    ids: Optional[str] = Query(None, description="要导出的订单ID列表，为空则导出所有，格式为逗号分隔的整数"),
    current_user: User = Depends(get_current_active_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """
    导出订单数据
    - ids: 可选，要导出的订单ID列表，为空则导出所有，格式为逗号分隔的整数
    """
    try:
        # 解析ids参数
        order_ids = None
        if ids:
            try:
                order_ids = [int(id.strip()) for id in ids.split(',')]
            except ValueError:
                raise HTTPException(status_code=400, detail="ids参数格式错误，应为逗号分隔的整数")
        
        output = await BulkExportService.export_orders(db, order_ids)
        return StreamingResponse(
            output,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={
                "Content-Disposition": f"attachment; filename=orders_{current_user.id}_{current_user.username}.xlsx"
            }
        )
    except Exception as e:
        logger.error(f"导出订单数据失败: {str(e)}")
        raise HTTPException(status_code=500, detail=f"导出订单数据失败: {str(e)}")


@router.get("/invoices")
async def export_invoices(
    ids: Optional[str] = Query(None, description="要导出的发票ID列表，为空则导出所有，格式为逗号分隔的整数"),
    current_user: User = Depends(get_current_active_admin_user),
    db: AsyncSession = Depends(get_db)
):
    """
    导出发票数据
    - ids: 可选，要导出的发票ID列表，为空则导出所有，格式为逗号分隔的整数
    """
    try:
        # 解析ids参数
        invoice_ids = None
        if ids:
            try:
                invoice_ids = [int(id.strip()) for id in ids.split(',')]
            except ValueError:
                raise HTTPException(status_code=400, detail="ids参数格式错误，应为逗号分隔的整数")
        
        output = await BulkExportService.export_invoices(db, invoice_ids)
        return StreamingResponse(
            output,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={
                "Content-Disposition": f"attachment; filename=invoices_{current_user.id}_{current_user.username}.xlsx"
            }
        )
    except Exception as e:
        logger.error(f"导出发票数据失败: {str(e)}")
        raise HTTPException(status_code=500, detail=f"导出发票数据失败: {str(e)}")
"""批量导出服务类"""

from typing import List, Dict, Any, Optional
from io import BytesIO
import pandas as pd
import logging
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import datetime

from app.models import Customer, Contact, FollowUp, Opportunity, Contract, Order, Invoice
from app.core.config import settings

logger = logging.getLogger(__name__)


class BulkExportService:
    """批量导出服务类"""
    
    @staticmethod
    async def export_customers(db: AsyncSession, customer_ids: Optional[List[int]] = None) -> BytesIO:
        """导出客户数据"""
        try:
            # 构建查询
            query = select(Customer)
            
            # 如果指定了客户ID列表，则只导出这些客户
            if customer_ids:
                query = query.where(Customer.id.in_(customer_ids))
            
            # 执行查询
            result = await db.execute(query)
            customers = result.scalars().all()
            
            # 准备导出数据
            export_data = []
            for customer in customers:
                export_data.append({
                    '客户名称': customer.customer_name,
                    '客户类型': '企业' if getattr(customer, 'customer_type') == 'company' else '个人',
                    '客户子类型': customer.customer_subtype or '',
                    '客情状态': customer.relationship_status or '',
                    '行业': customer.industry or '',
                    '整体规模': customer.total_size or '',
                    '高三人数规模': customer.senior_three_size or '',
                    '规模级别': customer.company_size or '',
                    '年营业额': customer.annual_revenue or '',
                    '网站': customer.website or '',
                    '电话': customer.phone or '',
                    '传真': customer.fax or '',
                    '地址': customer.address or '',
                    '描述': customer.description or '',
                    '备注': customer.notes or '',
                    '负责人': customer.assigned_to or '',
                    '创建时间': getattr(customer, 'created_at').strftime('%Y-%m-%d %H:%M:%S') if getattr(customer, 'created_at') else '',
                    '更新时间': getattr(customer, 'updated_at').strftime('%Y-%m-%d %H:%M:%S') if getattr(customer, 'updated_at') else ''
                })
            
            # 创建Excel文件
            output = BytesIO()
            with pd.ExcelWriter(output, engine='openpyxl') as writer:
                pd.DataFrame(export_data).to_excel(writer, sheet_name='客户数据', index=False)
            
            output.seek(0)
            return output
            
        except Exception as e:
            logger.error(f"导出客户数据失败: {str(e)}")
            raise
    
    @staticmethod
    async def export_contacts(db: AsyncSession, contact_ids: Optional[List[int]] = None) -> BytesIO:
        """导出联系人数据"""
        try:
            # 构建查询
            query = select(Contact)
            
            # 如果指定了联系人ID列表，则只导出这些联系人
            if contact_ids:
                query = query.where(Contact.id.in_(contact_ids))
            
            # 执行查询
            result = await db.execute(query)
            contacts = result.scalars().all()
            
            # 准备导出数据
            export_data = []
            for contact in contacts:
                export_data.append({
                    '姓名': contact.name or '',
                    '职位': contact.job_title or '',
                    '电话': contact.phone or '',
                    '邮箱': contact.email or '',
                    '部门': contact.department or '',
                    '是否主要联系人': '是' if getattr(contact, 'is_primary') else '否',
                    '客户ID': contact.customer_id or '',
                    '创建时间': getattr(contact, 'created_at').strftime('%Y-%m-%d %H:%M:%S') if getattr(contact, 'created_at') else '',
                    '更新时间': getattr(contact, 'updated_at').strftime('%Y-%m-%d %H:%M:%S') if getattr(contact, 'updated_at') else ''
                })
            
            # 创建Excel文件
            output = BytesIO()
            with pd.ExcelWriter(output, engine='openpyxl') as writer:
                pd.DataFrame(export_data).to_excel(writer, sheet_name='联系人数据', index=False)
            
            output.seek(0)
            return output
            
        except Exception as e:
            logger.error(f"导出联系人数据失败: {str(e)}")
            raise
    
    @staticmethod
    async def export_follow_ups(db: AsyncSession, follow_up_ids: Optional[List[int]] = None) -> BytesIO:
        """导出跟进记录数据"""
        try:
            # 构建查询
            query = select(FollowUp)
            
            # 如果指定了跟进记录ID列表，则只导出这些记录
            if follow_up_ids:
                query = query.where(FollowUp.id.in_(follow_up_ids))
            
            # 执行查询
            result = await db.execute(query)
            follow_ups = result.scalars().all()
            
            # 准备导出数据
            export_data = []
            for follow_up in follow_ups:
                export_data.append({
                    '主题': follow_up.subject or '',
                    '内容': follow_up.content or '',
                    '跟进类型': follow_up.follow_up_type or '',
                    '客户ID': follow_up.customer_id or '',
                    '联系人ID': follow_up.contact_id or '',
                    '负责人': follow_up.assigned_to or '',
                    '创建时间': getattr(follow_up, 'created_at').strftime('%Y-%m-%d %H:%M:%S') if getattr(follow_up, 'created_at') else '',
                    '更新时间': getattr(follow_up, 'updated_at').strftime('%Y-%m-%d %H:%M:%S') if getattr(follow_up, 'updated_at') else ''
                })
            
            # 创建Excel文件
            output = BytesIO()
            with pd.ExcelWriter(output, engine='openpyxl') as writer:
                pd.DataFrame(export_data).to_excel(writer, sheet_name='跟进记录', index=False)
            
            output.seek(0)
            return output
            
        except Exception as e:
            logger.error(f"导出跟进记录数据失败: {str(e)}")
            raise
    
    @staticmethod
    async def export_opportunities(db: AsyncSession, opportunity_ids: Optional[List[int]] = None) -> BytesIO:
        """导出商机数据"""
        try:
            # 构建查询
            query = select(Opportunity)
            
            # 如果指定了商机ID列表，则只导出这些商机
            if opportunity_ids:
                query = query.where(Opportunity.id.in_(opportunity_ids))
            
            # 执行查询
            result = await db.execute(query)
            opportunities = result.scalars().all()
            
            # 准备导出数据
            export_data = []
            for opportunity in opportunities:
                export_data.append({
                    '商机名称': opportunity.opportunity_name or '',
                    '客户ID': opportunity.customer_id or '',
                    '联系人ID': opportunity.contact_id or '',
                    '预计金额': opportunity.estimated_amount or '',
                    '成交概率': opportunity.probability or '',
                    '预计成交日期': getattr(opportunity, 'expected_close_date').strftime('%Y-%m-%d') if getattr(opportunity, 'expected_close_date') else '',
                    '状态': opportunity.status or '',
                    '负责人': opportunity.assigned_to or '',
                    '创建时间': getattr(opportunity, 'created_at').strftime('%Y-%m-%d %H:%M:%S') if getattr(opportunity, 'created_at') else '',
                    '更新时间': getattr(opportunity, 'updated_at').strftime('%Y-%m-%d %H:%M:%S') if getattr(opportunity, 'updated_at') else ''
                })
            
            # 创建Excel文件
            output = BytesIO()
            with pd.ExcelWriter(output, engine='openpyxl') as writer:
                pd.DataFrame(export_data).to_excel(writer, sheet_name='商机数据', index=False)
            
            output.seek(0)
            return output
            
        except Exception as e:
            logger.error(f"导出商机数据失败: {str(e)}")
            raise
    
    @staticmethod
    async def export_contracts(db: AsyncSession, contract_ids: Optional[List[int]] = None) -> BytesIO:
        """导出合同数据"""
        try:
            # 构建查询
            query = select(Contract)
            
            # 如果指定了合同ID列表，则只导出这些合同
            if contract_ids:
                query = query.where(Contract.id.in_(contract_ids))
            
            # 执行查询
            result = await db.execute(query)
            contracts = result.scalars().all()
            
            # 准备导出数据
            export_data = []
            for contract in contracts:
                export_data.append({
                    '合同编号': contract.contract_number or '',
                    '合同名称': contract.contract_name or '',
                    '客户ID': contract.customer_id or '',
                    '金额': contract.amount or '',
                    '开始日期': contract.start_date.strftime('%Y-%m-%d') if contract.start_date else '',
                    '结束日期': contract.end_date.strftime('%Y-%m-%d') if contract.end_date else '',
                    '状态': contract.status or '',
                    '负责人': contract.assigned_to or '',
                    '创建时间': getattr(contract, 'created_at').strftime('%Y-%m-%d %H:%M:%S') if getattr(contract, 'created_at') else '',
                    '更新时间': getattr(contract, 'updated_at').strftime('%Y-%m-%d %H:%M:%S') if getattr(contract, 'updated_at') else ''
                })
            
            # 创建Excel文件
            output = BytesIO()
            with pd.ExcelWriter(output, engine='openpyxl') as writer:
                pd.DataFrame(export_data).to_excel(writer, sheet_name='合同数据', index=False)
            
            output.seek(0)
            return output
            
        except Exception as e:
            logger.error(f"导出合同数据失败: {str(e)}")
            raise
    
    @staticmethod
    async def export_orders(db: AsyncSession, order_ids: Optional[List[int]] = None) -> BytesIO:
        """导出订单数据"""
        try:
            # 构建查询
            query = select(Order)
            
            # 如果指定了订单ID列表，则只导出这些订单
            if order_ids:
                query = query.where(Order.id.in_(order_ids))
            
            # 执行查询
            result = await db.execute(query)
            orders = result.scalars().all()
            
            # 准备导出数据
            export_data = []
            for order in orders:
                export_data.append({
                    '订单编号': order.order_number or '',
                    '客户ID': order.customer_id or '',
                    '合同ID': order.contract_id or '',
                    '金额': order.amount or '',
                    '订单日期': getattr(order, 'order_date').strftime('%Y-%m-%d') if getattr(order, 'order_date') else '',
                    '状态': order.status or '',
                    '负责人': order.assigned_to or '',
                    '创建时间': getattr(order, 'created_at').strftime('%Y-%m-%d %H:%M:%S') if getattr(order, 'created_at') else '',
                    '更新时间': getattr(order, 'updated_at').strftime('%Y-%m-%d %H:%M:%S') if getattr(order, 'updated_at') else ''
                })
            
            # 创建Excel文件
            output = BytesIO()
            with pd.ExcelWriter(output, engine='openpyxl') as writer:
                pd.DataFrame(export_data).to_excel(writer, sheet_name='订单数据', index=False)
            
            output.seek(0)
            return output
            
        except Exception as e:
            logger.error(f"导出订单数据失败: {str(e)}")
            raise
    
    @staticmethod
    async def export_invoices(db: AsyncSession, invoice_ids: Optional[List[int]] = None) -> BytesIO:
        """导出发票数据"""
        try:
            # 构建查询
            query = select(Invoice)
            
            # 如果指定了发票ID列表，则只导出这些发票
            if invoice_ids:
                query = query.where(Invoice.id.in_(invoice_ids))
            
            # 执行查询
            result = await db.execute(query)
            invoices = result.scalars().all()
            
            # 准备导出数据
            export_data = []
            for invoice in invoices:
                export_data.append({
                    '发票编号': invoice.invoice_number or '',
                    '客户ID': invoice.customer_id or '',
                    '订单ID': invoice.order_id or '',
                    '金额': invoice.amount or '',
                    '发票日期': invoice.invoice_date.strftime('%Y-%m-%d') if invoice.invoice_date else '',
                    '状态': invoice.status or '',
                    '负责人': invoice.assigned_to or '',
                    '创建时间': getattr(invoice, 'created_at').strftime('%Y-%m-%d %H:%M:%S') if getattr(invoice, 'created_at') else '',
                    '更新时间': getattr(invoice, 'updated_at').strftime('%Y-%m-%d %H:%M:%S') if getattr(invoice, 'updated_at') else ''
                })
            
            # 创建Excel文件
            output = BytesIO()
            with pd.ExcelWriter(output, engine='openpyxl') as writer:
                pd.DataFrame(export_data).to_excel(writer, sheet_name='发票数据', index=False)
            
            output.seek(0)
            return output
            
        except Exception as e:
            logger.error(f"导出发票数据失败: {str(e)}")
            raise
"""合同管理服务"""

from typing import List, Optional, Dict, Any, Union
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import and_, or_, select, func
from app.models.contracts import Contract, ContractAttachment, ContractApproval
from app.models.customers import Customer
from app.models.opportunities import Opportunity
from app.models.contacts import Contact
from app.models.users import User
from app.models.orders import Order
from app.schemas.contracts import (
    ContractCreate, ContractUpdate, ContractQuery,
    ContractAttachmentCreate, ContractApprovalCreate
)
from app.utils.logger import get_logger
from app.services.crm.file_service import file_service
from app.database.database import SessionLocal
from datetime import datetime
import uuid
import os

logger = get_logger(__name__)


class ContractService:
    """合同管理服务类"""
    
    async def create_contract(self, db: AsyncSession, contract_data: ContractCreate, current_user: User) -> Contract:
        """
        创建合同
        
        :param db: 数据库会话
        :param contract_data: 合同创建数据
        :param current_user: 当前用户
        :return: 创建的合同对象
        """
        try:
            # 生成合同编号（如果用户没有提供的话）
            if not contract_data.contract_number:
                from app.services.crm.number_service import number_service
                contract_number = await number_service.generate_contract_number(db)
            else:
                contract_number = contract_data.contract_number
            
            # 创建合同对象
            db_contract = Contract(
                contract_number=contract_number,
                name=contract_data.name,
                description=contract_data.description,
                amount=contract_data.amount,
                currency=contract_data.currency,
                signing_date=contract_data.signing_date,
                effective_date=contract_data.effective_date,
                expiration_date=contract_data.expiration_date,
                customer_id=contract_data.customer_id,
                opportunity_id=contract_data.opportunity_id,
                contact_id=contract_data.contact_id,
                assigned_to=contract_data.assigned_to or current_user.id,
                status=Contract.STATUS_DRAFT,
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow()
            )
            
            db.add(db_contract)
            await db.commit()
            await db.refresh(db_contract)
            
            logger.info(f"合同创建成功: {db_contract.contract_number}")
            return db_contract
        except Exception as e:
            await db.rollback()
            logger.error(f"创建合同失败: {str(e)}")
            raise e
    
    async def get_contract_by_id(self, db: AsyncSession, contract_id: int) -> Optional[Contract]:
        """
        根据ID获取合同
        
        :param db: 数据库会话
        :param contract_id: 合同ID
        :return: 合同对象或None
        """
        from sqlalchemy.orm import selectinload
        stmt = select(Contract).options(
            selectinload(Contract.orders)
        ).where(Contract.id == contract_id)
        result = await db.execute(stmt)
        return result.scalar_one_or_none()
    
    async def get_contract(self, db: AsyncSession, contract_id: int) -> Optional[Contract]:
        """
        获取合同详情
        
        :param db: 数据库会话
        :param contract_id: 合同ID
        :return: 合同对象或None
        """
        return await self.get_contract_by_id(db, contract_id)


    async def get_contracts(self, db: AsyncSession, query: ContractQuery, current_user: User, skip: int = 0, limit: int = 100) -> List[Contract]:
        """
        获取合同列表
        
        :param db: 数据库会话
        :param query: 查询参数
        :param current_user: 当前用户
        :param skip: 跳过的记录数
        :param limit: 返回的记录数
        :return: 合同列表
        """
        try:
            # 构建查询
            stmt = select(Contract)
            
            # 添加过滤条件
            conditions = []
            # 搜索关键词过滤
            if query.search:
                conditions.append(
                    or_(
                        Contract.contract_number.contains(query.search),
                        Contract.name.contains(query.search),
                        Contract.description.contains(query.search)
                    )
                )
            
            # 状态过滤
            if query.status:
                conditions.append(Contract.status == query.status)
                
            # 客户ID过滤
            if query.customer_id:
                conditions.append(Contract.customer_id == query.customer_id)
                
            # 商机ID过滤
            if query.opportunity_id:
                conditions.append(Contract.opportunity_id == query.opportunity_id)
                
            # 负责人过滤
            if query.assigned_to:
                conditions.append(Contract.assigned_to == query.assigned_to)
                
            # 金额范围过滤
            if query.min_amount is not None:
                conditions.append(Contract.amount >= query.min_amount)
                
            if query.max_amount is not None:
                conditions.append(Contract.amount <= query.max_amount)
                
            # 签署日期范围过滤
            if query.signing_date_start:
                conditions.append(Contract.signing_date >= query.signing_date_start)
                
            if query.signing_date_end:
                conditions.append(Contract.signing_date <= query.signing_date_end)
            
            # 生效日期范围过滤
            if query.effective_date_start:
                conditions.append(Contract.effective_date >= query.effective_date_start)
                
            if query.effective_date_end:
                conditions.append(Contract.effective_date <= query.effective_date_end)
                
            # 到期日期范围过滤
            if query.expiration_date_start:
                conditions.append(Contract.expiration_date >= query.expiration_date_start)
                
            if query.expiration_date_end:
                conditions.append(Contract.expiration_date <= query.expiration_date_end)
            
            # 如果有条件，则添加WHERE子句
            if conditions:
                stmt = stmt.where(and_(*conditions))
                
            # 应用分页，使用传入的 skip 和 limit 参数而不是 query 中的 page 和 page_size
            stmt = stmt.offset(skip).limit(limit)
            
            # 执行查询
            result = await db.execute(stmt)
            contracts = list(result.scalars().all())

            return contracts
        except Exception as e:
            logger.error(f"获取合同列表失败: {str(e)}")
            raise e
    
    async def delete_contract(self, db: AsyncSession, contract_id: int, current_user: User) -> bool:
        """
        删除合同
        
        :param db: 数据库会话
        :param contract_id: 合同ID
        :param current_user: 当前用户
        :return: 删除是否成功
        """
        try:
            db_contract = await self.get_contract_by_id(db, contract_id)
            if not db_contract:
                return False
            
            # 检查权限（只有合同负责人或管理员可以删除）
            # 检查用户是否为管理员或超级用户
            is_admin = getattr(current_user, 'is_admin', False) or getattr(current_user, 'is_superuser', False)
            if not is_admin and getattr(db_contract, 'assigned_to') != current_user.id:
                # 普通用户只能删除自己负责的合同
                return False

            # 删除合同相关的附件文件
            attachments = await self.get_contract_attachments(db, contract_id)
            for attachment in attachments:
                try:
                    # 删除存储中的文件
                    sp = getattr(attachment, 'storage_path')
                    if file_service.file_exists(sp):
                        file_service.delete_file(sp)
                    
                    # 从数据库中删除附件记录
                    await db.delete(attachment)
                except Exception as e:
                    logger.error(f"删除合同附件失败: {str(e)}")
            
            # 删除合同本身
            await db.delete(db_contract)
            await db.commit()
            
            logger.info(f"合同删除成功: {db_contract.contract_number}")
            return True
        except Exception as e:
            await db.rollback()
            logger.error(f"删除合同失败: {str(e)}")
            raise e
    
    async def update_contract(self, db: AsyncSession, contract_id: int, contract_data: ContractUpdate, current_user: User) -> Optional[Contract]:
        """
        更新合同
        
        :param db: 数据库会话
        :param contract_id: 合同ID
        :param contract_data: 合同更新数据
        :param current_user: 当前用户
        :return: 更新后的合同对象
        """
        try:
            db_contract = await self.get_contract_by_id(db, contract_id)
            if not db_contract:
                return None
            
            # 检查权限（只有合同负责人或管理员可以修改）
            is_admin = getattr(current_user, 'is_admin', False) or getattr(current_user, 'is_superuser', False)
            if not is_admin and getattr(db_contract, 'assigned_to') != current_user.id:
                # 普通用户只能修改自己负责的合同
                return None

            # 更新合同字段
            update_data = contract_data.dict(exclude_unset=True)
            for field, value in update_data.items():
                if hasattr(db_contract, field):
                    setattr(db_contract, field, value)

            setattr(db_contract, 'updated_at', datetime.utcnow())
            
            await db.commit()
            await db.refresh(db_contract)
            
            logger.info(f"合同更新成功: {db_contract.contract_number}")
            return db_contract
        except Exception as e:
            await db.rollback()
            logger.error(f"更新合同失败: {str(e)}")
            raise e


    async def apply_search_filter(self, query, search_term: str):
        """应用搜索过滤器"""
        if search_term:
            # 在合同编号、名称、描述等字段中搜索
            search_filter = or_(
                Contract.contract_number.contains(search_term),
                Contract.name.contains(search_term),
                Contract.description.contains(search_term)
            )
            query = query.where(search_filter)
        return query
    
    async def apply_date_range_filter(self, query, start_date: Optional[str] = None, end_date: Optional[str] = None):
        """应用日期范围过滤器"""
        if start_date:
            query = query.where(Contract.created_at >= datetime.strptime(start_date, "%Y-%m-%d"))
        if end_date:
            # 将结束日期设为当天的结束时间
            end_datetime = datetime.strptime(f"{end_date} 23:59:59", "%Y-%m-%d %H:%M:%S")
            query = query.where(Contract.created_at <= end_datetime)
        return query
    
    async def apply_status_filter(self, query, status: str):
        """应用状态过滤器"""
        if status:
            query = query.where(Contract.status == status)
        return query
    
    async def apply_amount_range_filter(self, query, min_amount: Optional[float] = None, max_amount: Optional[float] = None):
        """应用金额范围过滤器"""
        if min_amount is not None:
            query = query.where(Contract.amount >= min_amount)
        if max_amount is not None:
            query = query.where(Contract.amount <= max_amount)
        return query
    
    async def apply_signing_date_range_filter(self, query, start_date: Optional[str] = None, end_date: Optional[str] = None):
        """应用签署日期范围过滤器"""
        if start_date:
            query = query.where(Contract.signing_date >= datetime.strptime(start_date, "%Y-%m-%d"))
        if end_date:
            # 将结束日期设为当天的结束时间
            end_datetime = datetime.strptime(f"{end_date} 23:59:59", "%Y-%m-%d %H:%M:%S")
            query = query.where(Contract.signing_date <= end_datetime)
        return query

        
    
    async def add_attachment(self, db: AsyncSession, attachment_data: ContractAttachmentCreate, current_user: User) -> ContractAttachment:
        """
        添加合同附件
        
        :param db: 数据库会话
        :param attachment_data: 附件数据
        :param current_user: 当前用户
        :return: 创建的附件对象
        """
        try:
            db_attachment = ContractAttachment(
                contract_id=attachment_data.contract_id,
                name=attachment_data.name,
                storage_path=attachment_data.storage_path,
                file_size=attachment_data.file_size,
                file_type=attachment_data.file_type,
                description=attachment_data.description,
                uploaded_by=current_user.user_id,
                uploaded_at=datetime.utcnow()
            )
            
            db.add(db_attachment)
            await db.commit()
            await db.refresh(db_attachment)
            
            logger.info(f"合同附件添加成功: {db_attachment.name}")
            return db_attachment
        except Exception as e:
            await db.rollback()
            logger.error(f"添加合同附件失败: {str(e)}")
            raise e
    
    async def upload_attachment_file(self, 
                              file_data: Union[bytes, Any], 
                              filename: str, 
                              contract_id: int, 
                              current_user: User,
                              description: Optional[str] = None,
                              user_id: Optional[str] = None) -> ContractAttachment:
        """
        上传合同附件文件

        :param file_data: 文件数据（字节或文件流）
        :param filename: 文件名
        :param contract_id: 合同ID
        :param current_user: 当前用户
        :param description: 文件描述
        :param user_id: 用户ID（新模式需要）
        :return: 创建的附件对象
        """
        try:
            # 构造存储文件夹路径
            folder = f"contracts/{contract_id}"
            
            # 如果没有提供用户ID，使用当前用户的ID
            if user_id is None:
                user_id = str(current_user.user_id)

            # 上传文件到存储系统
            storage_path = file_service.upload_file_stream(
                data=file_data,
                filename=filename,
                folder=folder,
                user_id=user_id
            )
            
            if not storage_path:
                raise Exception("文件上传失败")
            
            # 获取文件大小
            if isinstance(file_data, bytes):
                file_size = len(file_data)
            else:
                # 如果是文件流，需要先读取再重置指针
                file_data.seek(0, 2)  # 移动到文件末尾
                file_size = file_data.tell()  # 获取文件大小
                file_data.seek(0)  # 重置指针到文件开头
            
            # 获取文件类型（扩展名）
            file_type = os.path.splitext(filename)[1].lower()
            
            # 创建附件记录
            from sqlalchemy import create_engine
            from app.database import get_db
            # 注意：在实际使用中，db会话应该从外部传入
            # 这里为了简化示例，使用局部会话
            db_attachment = ContractAttachment(
                contract_id=contract_id,
                name=filename,
                storage_path=storage_path,
                file_size=file_size,
                file_type=file_type,
                description=description,
                uploaded_by=current_user.user_id,
                uploaded_at=datetime.utcnow()
            )
            
            logger.info(f"合同附件文件上传成功: {filename}")
            return db_attachment
        except Exception as e:
            logger.error(f"上传合同附件文件失败: {str(e)}")
            raise e


    async def create_contract_with_attachments(self, 
                                             contract_data: ContractCreate, 
                                             temp_attachments: List[Dict[str, Any]],
                                             current_user: User) -> Contract:
        """
        创建合同并同时处理附件
        
        :param contract_data: 合同数据
        :param temp_attachments: 临时附件信息列表
        :param current_user: 当前用户
        :return: 创建的合同对象
        """
        try:
            from app.services.crm.file_service import file_service
            
           # 开始数据库事务
            async with SessionLocal() as db:
                # 1. 生成合同编号（如果用户没有提供的话）
                if not contract_data.contract_number:
                    from app.services.crm.number_service import number_service
                    contract_number = await number_service.generate_contract_number(db)
                else:
                    contract_number = contract_data.contract_number
                
                # 2. 创建合同记录
                # 确保状态值不为None，避免SQLAlchemy将其解释为列引用
                status_value = contract_data.status if contract_data.status is not None else "draft"
                
                db_contract = Contract(
                    contract_number=contract_number,
                    name=contract_data.name,
                    description=contract_data.description,
                    amount=contract_data.amount,
                    currency=contract_data.currency,
                    signing_date=contract_data.signing_date,
                    effective_date=contract_data.effective_date,
                    expiration_date=contract_data.expiration_date,
                    customer_id=contract_data.customer_id,
                    opportunity_id=contract_data.opportunity_id,
                    contact_id=contract_data.contact_id,
                    assigned_to=contract_data.assigned_to or current_user.id,
                    status=status_value,  # 使用确保非None的值
                    created_at=datetime.utcnow(),
                    updated_at=datetime.utcnow()
                )
                
                db.add(db_contract)
                await db.commit()
                await db.refresh(db_contract)
                
                logger.info(f"开始处理临时附件: {len(temp_attachments)} 个")
                
                # 2. 处理附件
                formal_attachments = []
                for temp_attachment in temp_attachments:
                    try:
                        # 从临时附件信息中提取数据
                        temp_storage_path = temp_attachment.get("storagePath") or temp_attachment.get("storage_path")
                        original_name = temp_attachment.get("fileName") or temp_attachment.get("original_name") or temp_attachment.get("name")
                        file_size = temp_attachment.get("fileSize") or temp_attachment.get("file_size") or temp_attachment.get("size")
                        file_type = temp_attachment.get("fileType") or temp_attachment.get("file_type") or temp_attachment.get("contentType") or temp_attachment.get("content_type")
                        description = temp_attachment.get("description", "")
                        
                        logger.info(f"处理临时附件: original_name={original_name}, temp_storage_path={temp_storage_path}")
                        
                        if not temp_storage_path or not original_name:
                            logger.warning(f"跳过无效的临时附件: temp_storage_path={temp_storage_path}, original_name={original_name}")
                            continue
                        
                        # 生成正式文件名
                        formal_filename = f"{uuid.uuid4().hex}_{original_name}"
                        formal_folder = f"contracts/{db_contract.id}"
                        
                        # 移动文件到正式位置
                        formal_storage_path = file_service.move_temp_file_to_formal(
                            temp_storage_path=temp_storage_path,
                            formal_folder=formal_folder,
                            formal_filename=formal_filename
                        )
                        
                        if formal_storage_path:
                            logger.info(f"文件移动成功: {temp_storage_path} -> {formal_storage_path}")
                            # 创建正式附件记录
                            db_attachment = ContractAttachment(
                                contract_id=db_contract.id,
                                name=original_name,
                                storage_path=formal_storage_path,
                                file_size=file_size or 0,
                                file_type=file_type or "application/octet-stream",
                                description=description,
                                uploaded_by=current_user.user_id,  # 使用user_id而不是id
                                uploaded_at=datetime.utcnow()
                            )
                            
                            db.add(db_attachment)
                            formal_attachments.append(db_attachment)
                            logger.info(f"创建正式附件记录成功: {original_name}")
                        else:
                            logger.error(f"文件移动失败: {temp_storage_path}")
                    except Exception as e:
                        logger.error(f"处理临时附件失败: {str(e)}", exc_info=True)
                        continue
                
                await db.commit()
                
                # 刷新附件对象
                for attachment in formal_attachments:
                    await db.refresh(attachment)
                
                logger.info(f"合同创建成功: {db_contract.name}, ID: {db_contract.id}, 附件数量: {len(formal_attachments)}")
                return db_contract
                
        except Exception as e:
            logger.error(f"创建合同及附件失败: {str(e)}", exc_info=True)
            raise e


    
    async def get_contract_attachments(self, db: AsyncSession, contract_id: int) -> List[ContractAttachment]:
        """
        获取合同附件列表
        
        :param db: 数据库会话
        :param contract_id: 合同ID
        :return: 附件列表
        """
        stmt = select(ContractAttachment).where(ContractAttachment.contract_id == contract_id)
        result = await db.execute(stmt)
        return list(result.scalars().all())

    def get_attachment_file(self, storage_path: str, user_id: Optional[str] = None) -> Optional[bytes]:
        """
        获取附件文件内容

        :param storage_path: 文件存储路径
        :param user_id: 用户ID（新模式需要）
        :return: 文件内容
        """
        try:
            # 检查文件是否存在
            if not file_service.file_exists(storage_path):
                logger.error(f"附件文件不存在: {storage_path}")
                return None
            
            # 获取文件内容（传递用户ID以支持新模式）
            content = file_service.get_file_content(storage_path, user_id=user_id or '')
            if content is None:
                logger.error(f"获取附件文件内容失败: {storage_path}")
                return None
            
            return content
        except Exception as e:
            logger.error(f"获取附件文件异常: {str(e)}")
            raise e
    
    async def delete_attachment(self, db: AsyncSession, attachment_id: int, current_user: User) -> bool:
        """
        删除合同附件
        
        :param db: 数据库会话
        :param attachment_id: 附件ID
        :param current_user: 当前用户
        :return: 删除是否成功
        """
        try:
            # 获取附件记录
            stmt = select(ContractAttachment).where(ContractAttachment.id == attachment_id)
            result = await db.execute(stmt)
            attachment = result.scalar_one_or_none()
            
            if not attachment:
                return False
            
            # 检查权限
            cid = getattr(attachment, 'contract_id')
            contract = await self.get_contract_by_id(db, cid)
            if not contract or (getattr(contract, 'assigned_to') != current_user.id and current_user.id != getattr(attachment, 'uploaded_by')):
                # 这里应该检查是否为管理员，简化处理
                pass
            
            # 删除存储中的文件
            sp = getattr(attachment, 'storage_path')
            if file_service.file_exists(sp):
                file_service.delete_file(sp)
            
            # 删除数据库记录
            await db.delete(attachment)
            await db.commit()
            
            logger.info(f"合同附件删除成功: {attachment.name}")
            return True
        except Exception as e:
            await db.rollback()
            logger.error(f"删除合同附件失败: {str(e)}")
            raise e
    
    async def add_approval_record(self, db: AsyncSession, approval_data: ContractApprovalCreate) -> ContractApproval:
        """
        添加审批记录
        
        :param db: 数据库会话
        :param approval_data: 审批记录数据
        :return: 创建的审批记录对象
        """
        try:
            db_approval = ContractApproval(
                contract_id=approval_data.contract_id,
                approval_system=approval_data.approval_system,
                approval_id=approval_data.approval_id,
                approval_status=approval_data.approval_status,
                result=approval_data.result,
                approver=approval_data.approver,
                approver_id=approval_data.approver_id,
                approval_date=approval_data.approval_date,
                comments=approval_data.comments,
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow()
            )
            
            db.add(db_approval)
            await db.commit()
            await db.refresh(db_approval)
            
            logger.info(f"合同审批记录添加成功: {db_approval.approval_id}")
            return db_approval
        except Exception as e:
            await db.rollback()
            logger.error(f"添加合同审批记录失败: {str(e)}")
            raise e
    
    async def update_contract_status_from_approval(self, db: AsyncSession, contract_id: int, approval_result: str) -> Optional[Contract]:
        """
        根据审批结果更新合同状态
        
        :param db: 数据库会话
        :param contract_id: 合同ID
        :param approval_result: 审批结果
        :return: 更新后的合同对象
        """
        try:
            db_contract = await self.get_contract_by_id(db, contract_id)
            if not db_contract:
                return None
            
            # 根据审批结果更新合同状态
            if approval_result == "approved":
                setattr(db_contract, 'status', Contract.STATUS_APPROVED)
            elif approval_result == "rejected":
                setattr(db_contract, 'status', Contract.STATUS_DRAFT)  # 退回草稿状态

            setattr(db_contract, 'updated_at', datetime.utcnow())
            
            await db.commit()
            await db.refresh(db_contract)
            
            logger.info(f"合同状态更新成功: {db_contract.contract_number} -> {db_contract.status}")
            return db_contract
        except Exception as e:
            await db.rollback()
            logger.error(f"更新合同状态失败: {str(e)}")
            raise e
    
    # 新增：合同关联联系人相关服务方法
    @staticmethod
    async def associate_contacts_with_contract(
        db: AsyncSession,
        contract_id: int,
        contact_ids: List[int]
    ) -> Dict[str, Any]:
        """批量关联联系人到合同（全量替换）"""
        from fastapi import HTTPException
        
        # 验证合同是否存在
        contract = await contract_service.get_contract_by_id(db, contract_id)
        if not contract:
            raise HTTPException(status_code=404, detail=f"Contract with id {contract_id} not found")
        
        # 先删除所有旧的关联
        from app.models.contracts import contract_contacts
        from sqlalchemy import delete
        await db.execute(
            delete(contract_contacts).where(
                contract_contacts.c.contract_id == contract_id
            )
        )
        
        # 如果没有新的关联，直接返回
        if not contact_ids or len(contact_ids) == 0:
            await db.commit()
            return {
                "contract_id": contract_id,
                "contact_ids": [],
                "associated_count": 0
            }
        
        # 验证联系人是否存在
        from sqlalchemy import select
        from app.models.contacts import Contact
        contacts_result = await db.execute(
            select(Contact).where(Contact.id.in_(contact_ids))
        )
        found_contacts = contacts_result.scalars().all()
        found_contact_ids = [contact.id for contact in found_contacts]
        
        # 检查哪些联系人ID不存在
        invalid_contact_ids = set(contact_ids) - set(found_contact_ids)
        if invalid_contact_ids:
            raise HTTPException(status_code=404, detail=f"Contacts with ids {list(invalid_contact_ids)} not found")
        
        # 检查是否这些联系人属于合同的客户
        customer_contacts_result = await db.execute(
            select(Contact.id).where(
                Contact.id.in_(contact_ids),
                Contact.customer_id == contract.customer_id
            )
        )
        valid_contact_ids = [row[0] for row in customer_contacts_result.fetchall()]
        
        invalid_customer_contact_ids = set(contact_ids) - set(valid_contact_ids)
        if invalid_customer_contact_ids:
            raise HTTPException(status_code=400, detail=f"Contacts with ids {list(invalid_customer_contact_ids)} do not belong to the same customer as the contract")
        
        # 批量插入新的关联记录
        for contact_id in contact_ids:
            await db.execute(
                contract_contacts.insert().values(
                    contract_id=contract_id,
                    contact_id=contact_id,
                    is_primary=False  # 默认不是主要联系人
                )
            )
        
        await db.commit()
        
        return {
            "contract_id": contract_id,
            "contact_ids": contact_ids,
            "associated_count": len(contact_ids)
        }

    @staticmethod
    async def remove_contacts_from_contract(
        db: AsyncSession,
        contract_id: int,
        contact_ids: List[int]
    ) -> Dict[str, Any]:
        """批量解除合同与联系人的关联"""
        from app.models.contracts import contract_contacts
        from sqlalchemy import delete
        
        # 删除指定的关联记录
        await db.execute(
            delete(contract_contacts).where(
                contract_contacts.c.contract_id == contract_id,
                contract_contacts.c.contact_id.in_(contact_ids)
            )
        )
        
        await db.commit()
        
        return {
            "contract_id": contract_id,
            "contact_ids": contact_ids,
            "removed_count": len(contact_ids)
        }

    @staticmethod
    async def get_contract_contacts(
        db: AsyncSession,
        contract_id: int
    ) -> List[Contact]:
        """获取合同关联的联系人列表"""
        from app.models.contracts import contract_contacts
        from app.models.contacts import Contact
        from sqlalchemy import select
        
        stmt = select(Contact).join(
            contract_contacts,
            Contact.id == contract_contacts.c.contact_id
        ).where(
            contract_contacts.c.contract_id == contract_id
        )
        
        result = await db.execute(stmt)
        return list(result.scalars().all())

    @staticmethod
    async def associate_orders_with_contract(
        db: AsyncSession,
        contract_id: int,
        order_ids: List[int]
    ) -> Dict[str, Any]:
        """批量关联订单到合同（全量替换，通过更新order.contract_id）"""
        from fastapi import HTTPException
        from app.models.orders import Order
        
        # 验证合同是否存在
        contract = await contract_service.get_contract_by_id(db, contract_id)
        if not contract:
            raise HTTPException(status_code=404, detail=f"Contract with id {contract_id} not found")
        
        # 先将所有之前关联该合同的订单的contract_id设为None
        from sqlalchemy import update
        await db.execute(
            update(Order).where(
                Order.contract_id == contract_id
            ).values(
                contract_id=None
            )
        )
        
        # 如果没有新的关联，直接返回
        if not order_ids or len(order_ids) == 0:
            await db.commit()
            return {
                "contract_id": contract_id,
                "order_ids": [],
                "associated_count": 0
            }
        
        # 验证订单是否存在
        from sqlalchemy import select
        orders_result = await db.execute(
            select(Order).where(Order.id.in_(order_ids))
        )
        found_orders = orders_result.scalars().all()
        found_order_ids = [order.id for order in found_orders]
        
        # 检查哪些订单ID不存在
        invalid_order_ids = set(order_ids) - set(found_order_ids)
        if invalid_order_ids:
            raise HTTPException(status_code=404, detail=f"Orders with ids {list(invalid_order_ids)} not found")
        
        # 检查是否这些订单属于合同的客户
        customer_orders_result = await db.execute(
            select(Order.id).where(
                Order.id.in_(order_ids),
                Order.customer_id == contract.customer_id
            )
        )
        valid_order_ids = [row[0] for row in customer_orders_result.fetchall()]
        
        invalid_customer_order_ids = set(order_ids) - set(valid_order_ids)
        if invalid_customer_order_ids:
            raise HTTPException(status_code=400, detail=f"Orders with ids {list(invalid_customer_order_ids)} do not belong to the same customer as the contract")
        
        # 更新新的订单的contract_id字段
        for order_id in order_ids:
            await db.execute(
                update(Order).where(Order.id == order_id).values(
                    contract_id=contract_id
                )
            )
        
        await db.commit()
        
        return {
            "contract_id": contract_id,
            "order_ids": order_ids,
            "associated_count": len(order_ids)
        }
    
    @staticmethod
    async def remove_orders_from_contract(
        db: AsyncSession,
        contract_id: int,
        order_ids: List[int]
    ) -> Dict[str, Any]:
        """批量解除合同与订单的关联（通过设置order.contract_id为None）"""
        from app.models.orders import Order
        from sqlalchemy import update
        
        # 更新订单的contract_id字段为None
        await db.execute(
            update(Order).where(
                Order.id.in_(order_ids),
                Order.contract_id == contract_id
            ).values(
                contract_id=None
            )
        )
        
        await db.commit()
        
        return {
            "contract_id": contract_id,
            "order_ids": order_ids,
            "removed_count": len(order_ids)
        }
    
    @staticmethod
    async def get_contract_orders(
        db: AsyncSession,
        contract_id: int
    ) -> List[Order]:
        """获取合同关联的订单列表（通过order.contract_id）"""
        from app.models.orders import Order
        from sqlalchemy import select
        
        stmt = select(Order).where(
            Order.contract_id == contract_id
        )
        
        result = await db.execute(stmt)
        return list(result.scalars().all())


# 创建全局合同服务实例
contract_service = ContractService()










# """合同管理服务"""

# from typing import List, Optional, Dict, Any, Union
# from sqlalchemy.orm import Session
# from sqlalchemy import and_, or_, select, func
# from app.models.contracts import Contract, ContractAttachment, ContractApproval
# from app.models.customers import Customer
# from app.models.opportunities import Opportunity
# from app.models.contacts import Contact
# from app.models.users import User
# from app.schemas.contracts import (
#     ContractCreate, ContractUpdate, ContractQuery,
#     ContractAttachmentCreate, ContractApprovalCreate
# )
# from app.utils.logger import get_logger
# from app.services.crm.file_service import file_service
# from datetime import datetime
# import uuid
# import os

# logger = get_logger(__name__)


# class ContractService:
#     """合同管理服务类"""
    
#     def create_contract(self, db: Session, contract_data: ContractCreate, current_user: User) -> Contract:
#         """
#         创建合同
        
#         :param db: 数据库会话
#         :param contract_data: 合同创建数据
#         :param current_user: 当前用户
#         :return: 创建的合同对象
#         """
#         try:
#             # 创建合同对象
#             db_contract = Contract(
#                 contract_number=contract_data.contract_number,
#                 name=contract_data.name,
#                 description=contract_data.description,
#                 amount=contract_data.amount,
#                 currency=contract_data.currency,
#                 signing_date=contract_data.signing_date,
#                 effective_date=contract_data.effective_date,
#                 expiration_date=contract_data.expiration_date,
#                 customer_id=contract_data.customer_id,
#                 opportunity_id=contract_data.opportunity_id,
#                 contact_id=contract_data.contact_id,
#                 assigned_to=contract_data.assigned_to or current_user.id,
#                 status=Contract.STATUS_DRAFT,
#                 created_at=datetime.utcnow(),
#                 updated_at=datetime.utcnow()
#             )
            
#             db.add(db_contract)
#             db.commit()
#             db.refresh(db_contract)
            
#             logger.info(f"合同创建成功: {db_contract.contract_number}")
#             return db_contract
#         except Exception as e:
#             db.rollback()
#             logger.error(f"创建合同失败: {str(e)}")
#             raise e
    
#     def get_contract_by_id(self, db: Session, contract_id: int) -> Optional[Contract]:
#         """
#         根据ID获取合同
        
#         :param db: 数据库会话
#         :param contract_id: 合同ID
#         :return: 合同对象或None
#         """
#         stmt = select(Contract).where(Contract.id == contract_id)
#         result = db.execute(stmt)
#         return result.scalar_one_or_none()
    
#     def get_contracts(self, db: Session, query: ContractQuery, current_user: User) -> Dict[str, Any]:
#         """
#         获取合同列表
        
#         :param db: 数据库会话
#         :param query: 查询参数
#         :param current_user: 当前用户
#         :return: 合同列表和总数
#         """
#         try:
#             # 构建查询
#             stmt = select(Contract)
            
#             # 添加过滤条件
#             conditions = []
#             if query.customer_id:
#                 conditions.append(Contract.customer_id == query.customer_id)
            
#             if query.status:
#                 conditions.append(Contract.status == query.status)
            
#             if query.contract_number:
#                 conditions.append(Contract.contract_number.like(f"%{query.contract_number}%"))
            
#             if query.name:
#                 conditions.append(Contract.name.like(f"%{query.name}%"))
            
#             # 只能查看自己负责的合同（除非是管理员）
#             # 这里简化处理，实际可根据角色判断
#             conditions.append(Contract.assigned_to == current_user.id)
            
#             if conditions:
#                 stmt = stmt.where(and_(*conditions))
            
#             # 获取总数
#             count_stmt = select(func.count()).select_from(stmt.subquery())
#             total_result = db.execute(count_stmt)
#             total = total_result.scalar_one()
            
#             # 添加排序和分页
#             if query.order_by:
#                 if query.order_by == "created_at":
#                     if query.order_desc:
#                         stmt = stmt.order_by(Contract.created_at.desc())
#                     else:
#                         stmt = stmt.order_by(Contract.created_at.asc())
#                 elif query.order_by == "amount":
#                     if query.order_desc:
#                         stmt = stmt.order_by(Contract.amount.desc())
#                     else:
#                         stmt = stmt.order_by(Contract.amount.asc())
            
#             stmt = stmt.offset((query.page - 1) * query.page_size).limit(query.page_size)
            
#             result = db.execute(stmt)
#             contracts = result.scalars().all()
            
#             return {
#                 "items": contracts,
#                 "total": total,
#                 "page": query.page,
#                 "page_size": query.page_size
#             }
#         except Exception as e:
#             logger.error(f"获取合同列表失败: {str(e)}")
#             raise e
    
#     def update_contract(self, db: Session, contract_id: int, contract_data: ContractUpdate, current_user: User) -> Optional[Contract]:
#         """
#         更新合同
        
#         :param db: 数据库会话
#         :param contract_id: 合同ID
#         :param contract_data: 合同更新数据
#         :param current_user: 当前用户
#         :return: 更新后的合同对象
#         """
#         try:
#             db_contract = self.get_contract_by_id(db, contract_id)
#             if not db_contract:
#                 return None
            
#             # 检查权限（只有合同负责人或管理员可以修改）
#             if db_contract.assigned_to != current_user.id:
#                 # 这里应该检查是否为管理员，简化处理
#                 pass
            
#             # 更新合同字段
#             update_data = contract_data.dict(exclude_unset=True)
#             for field, value in update_data.items():
#                 if hasattr(db_contract, field):
#                     setattr(db_contract, field, value)
            
#             db_contract.updated_at = datetime.utcnow()
            
#             db.commit()
#             db.refresh(db_contract)
            
#             logger.info(f"合同更新成功: {db_contract.contract_number}")
#             return db_contract
#         except Exception as e:
#             db.rollback()
#             logger.error(f"更新合同失败: {str(e)}")
#             raise e
    
#     def delete_contract(self, db: Session, contract_id: int, current_user: User) -> bool:
#         """
#         删除合同
        
#         :param db: 数据库会话
#         :param contract_id: 合同ID
#         :param current_user: 当前用户
#         :return: 删除是否成功
#         """
#         try:
#             db_contract = self.get_contract_by_id(db, contract_id)
#             if not db_contract:
#                 return False
            
#             # 检查权限（只有合同负责人或管理员可以删除）
#             if db_contract.assigned_to != current_user.id:
#                 # 这里应该检查是否为管理员，简化处理
#                 pass
            
#             # 删除合同相关的附件文件
#             attachments = self.get_contract_attachments(db, contract_id)
#             for attachment in attachments:
#                 try:
#                     # 删除存储中的文件
#                     if file_service.file_exists(attachment.storage_path):
#                         file_service.delete_file(attachment.storage_path)
                    
#                     # 从数据库中删除附件记录
#                     db.delete(attachment)
#                 except Exception as e:
#                     logger.error(f"删除合同附件失败: {str(e)}")
            
#             # 删除合同本身
#             db.delete(db_contract)
#             db.commit()
            
#             logger.info(f"合同删除成功: {db_contract.contract_number}")
#             return True
#         except Exception as e:
#             db.rollback()
#             logger.error(f"删除合同失败: {str(e)}")
#             raise e
    
#     def add_attachment(self, db: Session, attachment_data: ContractAttachmentCreate, current_user: User) -> ContractAttachment:
#         """
#         添加合同附件
        
#         :param db: 数据库会话
#         :param attachment_data: 附件数据
#         :param current_user: 当前用户
#         :return: 创建的附件对象
#         """
#         try:
#             db_attachment = ContractAttachment(
#                 contract_id=attachment_data.contract_id,
#                 name=attachment_data.name,
#                 storage_path=attachment_data.storage_path,
#                 file_size=attachment_data.file_size,
#                 file_type=attachment_data.file_type,
#                 description=attachment_data.description,
#                 uploaded_by=current_user.id,
#                 uploaded_at=datetime.utcnow()
#             )
            
#             db.add(db_attachment)
#             db.commit()
#             db.refresh(db_attachment)
            
#             logger.info(f"合同附件添加成功: {db_attachment.name}")
#             return db_attachment
#         except Exception as e:
#             db.rollback()
#             logger.error(f"添加合同附件失败: {str(e)}")
#             raise e
    
#     def upload_attachment_file(self, 
#                               file_data: Union[bytes, Any], 
#                               filename: str, 
#                               contract_id: int, 
#                               current_user: User,
#                               description: Optional[str] = None) -> ContractAttachment:
#         """
#         上传合同附件文件
        
#         :param file_data: 文件数据（字节或文件流）
#         :param filename: 文件名
#         :param contract_id: 合同ID
#         :param current_user: 当前用户
#         :param description: 文件描述
#         :return: 创建的附件对象
#         """
#         try:
#             # 构造存储文件夹路径
#             folder = f"contracts/{contract_id}"
            
#             # 上传文件到存储系统
#             storage_path = file_service.upload_file_stream(
#                 data=file_data,
#                 filename=filename,
#                 folder=folder
#             )
            
#             if not storage_path:
#                 raise Exception("文件上传失败")
            
#             # 获取文件大小
#             if isinstance(file_data, bytes):
#                 file_size = len(file_data)
#             else:
#                 # 如果是文件流，需要先读取再重置指针
#                 file_data.seek(0, 2)  # 移动到文件末尾
#                 file_size = file_data.tell()  # 获取文件大小
#                 file_data.seek(0)  # 重置指针到文件开头
            
#             # 获取文件类型（扩展名）
#             file_type = os.path.splitext(filename)[1].lower()
            
#             # 创建附件记录
#             from sqlalchemy import create_engine
#             from app.database import get_db
#             # 注意：在实际使用中，db会话应该从外部传入
#             # 这里为了简化示例，使用局部会话
#             db_attachment = ContractAttachment(
#                 contract_id=contract_id,
#                 name=filename,
#                 storage_path=storage_path,
#                 file_size=file_size,
#                 file_type=file_type,
#                 description=description,
#                 uploaded_by=current_user.id,
#                 uploaded_at=datetime.utcnow()
#             )
            
#             logger.info(f"合同附件文件上传成功: {filename}")
#             return db_attachment
#         except Exception as e:
#             logger.error(f"上传合同附件文件失败: {str(e)}")
#             raise e
    
#     def get_contract_attachments(self, db: Session, contract_id: int) -> List[ContractAttachment]:
#         """
#         获取合同附件列表
        
#         :param db: 数据库会话
#         :param contract_id: 合同ID
#         :return: 附件列表
#         """
#         stmt = select(ContractAttachment).where(ContractAttachment.contract_id == contract_id)
#         result = db.execute(stmt)
#         return result.scalars().all()
    
#     def get_attachment_file(self, storage_path: str) -> Optional[bytes]:
#         """
#         获取附件文件内容
        
#         :param storage_path: 文件存储路径
#         :return: 文件内容
#         """
#         try:
#             # 检查文件是否存在
#             if not file_service.file_exists(storage_path):
#                 logger.error(f"附件文件不存在: {storage_path}")
#                 return None
            
#             # 获取文件内容
#             content = file_service.get_file_content(storage_path)
#             if content is None:
#                 logger.error(f"获取附件文件内容失败: {storage_path}")
#                 return None
            
#             return content
#         except Exception as e:
#             logger.error(f"获取附件文件异常: {str(e)}")
#             raise e
    
#     def delete_attachment(self, db: Session, attachment_id: int, current_user: User) -> bool:
#         """
#         删除合同附件
        
#         :param db: 数据库会话
#         :param attachment_id: 附件ID
#         :param current_user: 当前用户
#         :return: 删除是否成功
#         """
#         try:
#             # 获取附件记录
#             stmt = select(ContractAttachment).where(ContractAttachment.id == attachment_id)
#             result = db.execute(stmt)
#             attachment = result.scalar_one_or_none()
            
#             if not attachment:
#                 return False
            
#             # 检查权限
#             contract = self.get_contract_by_id(db, attachment.contract_id)
#             if not contract or (contract.assigned_to != current_user.id and current_user.id != attachment.uploaded_by):
#                 # 这里应该检查是否为管理员，简化处理
#                 pass
            
#             # 删除存储中的文件
#             if file_service.file_exists(attachment.storage_path):
#                 file_service.delete_file(attachment.storage_path)
            
#             # 删除数据库记录
#             db.delete(attachment)
#             db.commit()
            
#             logger.info(f"合同附件删除成功: {attachment.name}")
#             return True
#         except Exception as e:
#             db.rollback()
#             logger.error(f"删除合同附件失败: {str(e)}")
#             raise e
    
#     def add_approval_record(self, db: Session, approval_data: ContractApprovalCreate) -> ContractApproval:
#         """
#         添加审批记录
        
#         :param db: 数据库会话
#         :param approval_data: 审批记录数据
#         :return: 创建的审批记录对象
#         """
#         try:
#             db_approval = ContractApproval(
#                 contract_id=approval_data.contract_id,
#                 approval_system=approval_data.approval_system,
#                 approval_id=approval_data.approval_id,
#                 approval_status=approval_data.approval_status,
#                 result=approval_data.result,
#                 approver=approval_data.approver,
#                 approver_id=approval_data.approver_id,
#                 approval_date=approval_data.approval_date,
#                 comments=approval_data.comments,
#                 created_at=datetime.utcnow(),
#                 updated_at=datetime.utcnow()
#             )
            
#             db.add(db_approval)
#             db.commit()
#             db.refresh(db_approval)
            
#             logger.info(f"合同审批记录添加成功: {db_approval.approval_id}")
#             return db_approval
#         except Exception as e:
#             db.rollback()
#             logger.error(f"添加合同审批记录失败: {str(e)}")
#             raise e
    
#     def update_contract_status_from_approval(self, db: Session, contract_id: int, approval_result: str) -> Optional[Contract]:
#         """
#         根据审批结果更新合同状态
        
#         :param db: 数据库会话
#         :param contract_id: 合同ID
#         :param approval_result: 审批结果
#         :return: 更新后的合同对象
#         """
#         try:
#             db_contract = self.get_contract_by_id(db, contract_id)
#             if not db_contract:
#                 return None
            
#             # 根据审批结果更新合同状态
#             if approval_result == "approved":
#                 db_contract.status = Contract.STATUS_APPROVED
#             elif approval_result == "rejected":
#                 db_contract.status = Contract.STATUS_DRAFT  # 退回草稿状态
            
#             db_contract.updated_at = datetime.utcnow()
            
#             db.commit()
#             db.refresh(db_contract)
            
#             logger.info(f"合同状态更新成功: {db_contract.contract_number} -> {db_contract.status}")
#             return db_contract
#         except Exception as e:
#             db.rollback()
#             logger.error(f"更新合同状态失败: {str(e)}")
#             raise e


# # 创建全局合同服务实例
# contract_service = ContractService()
















# """合同管理服务"""

# from typing import List, Optional, Dict, Any
# from sqlalchemy.orm import Session
# from sqlalchemy import and_, or_
# from app.models.contracts import Contract, ContractAttachment, ContractApproval
# from app.models.customers import Customer
# from app.models.opportunities import Opportunity
# from app.models.contacts import Contact
# from app.models.users import User
# from app.schemas.contracts import (
#     ContractCreate, ContractUpdate, ContractQuery,
#     ContractAttachmentCreate, ContractApprovalCreate
# )
# from app.utils.logger import get_logger
# from datetime import datetime

# logger = get_logger(__name__)


# class ContractService:
#     """合同管理服务类"""
    
#     def create_contract(self, db: Session, contract_data: ContractCreate, current_user: User) -> Contract:
#         """
#         创建合同
        
#         :param db: 数据库会话
#         :param contract_data: 合同创建数据
#         :param current_user: 当前用户
#         :return: 创建的合同对象
#         """
#         try:
#             # 创建合同对象
#             db_contract = Contract(
#                 contract_number=contract_data.contract_number,
#                 name=contract_data.name,
#                 description=contract_data.description,
#                 amount=contract_data.amount,
#                 currency=contract_data.currency,
#                 signing_date=contract_data.signing_date,
#                 effective_date=contract_data.effective_date,
#                 expiration_date=contract_data.expiration_date,
#                 customer_id=contract_data.customer_id,
#                 opportunity_id=contract_data.opportunity_id,
#                 contact_id=contract_data.contact_id,
#                 assigned_to=contract_data.assigned_to or current_user.id,
#                 status=Contract.STATUS_DRAFT,
#                 created_at=datetime.utcnow(),
#                 updated_at=datetime.utcnow()
#             )
            
#             db.add(db_contract)
#             db.commit()
#             db.refresh(db_contract)
            
#             logger.info(f"合同创建成功: {db_contract.contract_number}")
#             return db_contract
#         except Exception as e:
#             db.rollback()
#             logger.error(f"创建合同失败: {str(e)}")
#             raise e
    
#     def get_contract_by_id(self, db: Session, contract_id: int) -> Optional[Contract]:
#         """
#         根据ID获取合同
        
#         :param db: 数据库会话
#         :param contract_id: 合同ID
#         :return: 合同对象或None
#         """
#         return db.query(Contract).filter(Contract.id == contract_id).first()
    
#     def get_contracts(self, db: Session, query: ContractQuery, current_user: User) -> Dict[str, Any]:
#         """
#         获取合同列表
        
#         :param db: 数据库会话
#         :param query: 查询参数
#         :param current_user: 当前用户
#         :return: 合同列表和总数
#         """
#         try:
#             # 构建查询
#             q = db.query(Contract)
            
#             # 添加过滤条件
#             if query.customer_id:
#                 q = q.filter(Contract.customer_id == query.customer_id)
            
#             if query.status:
#                 q = q.filter(Contract.status == query.status)
            
#             if query.contract_number:
#                 q = q.filter(Contract.contract_number.like(f"%{query.contract_number}%"))
            
#             if query.name:
#                 q = q.filter(Contract.name.like(f"%{query.name}%"))
            
#             # 只能查看自己负责的合同（除非是管理员）
#             # 这里简化处理，实际可根据角色判断
#             q = q.filter(Contract.assigned_to == current_user.id)
            
#             # 获取总数
#             total = q.count()
            
#             # 添加排序和分页
#             if query.order_by:
#                 if query.order_by == "created_at":
#                     q = q.order_by(Contract.created_at.desc() if query.order_desc else Contract.created_at.asc())
#                 elif query.order_by == "amount":
#                     q = q.order_by(Contract.amount.desc() if query.order_desc else Contract.amount.asc())
            
#             q = q.offset((query.page - 1) * query.page_size).limit(query.page_size)
            
#             contracts = q.all()
            
#             return {
#                 "items": contracts,
#                 "total": total,
#                 "page": query.page,
#                 "page_size": query.page_size
#             }
#         except Exception as e:
#             logger.error(f"获取合同列表失败: {str(e)}")
#             raise e
    
#     def update_contract(self, db: Session, contract_id: int, contract_data: ContractUpdate, current_user: User) -> Optional[Contract]:
#         """
#         更新合同
        
#         :param db: 数据库会话
#         :param contract_id: 合同ID
#         :param contract_data: 合同更新数据
#         :param current_user: 当前用户
#         :return: 更新后的合同对象
#         """
#         try:
#             db_contract = self.get_contract_by_id(db, contract_id)
#             if not db_contract:
#                 return None
            
#             # 检查权限（只有合同负责人或管理员可以修改）
#             if db_contract.assigned_to != current_user.id:
#                 # 这里应该检查是否为管理员，简化处理
#                 pass
            
#             # 更新合同字段
#             update_data = contract_data.dict(exclude_unset=True)
#             for field, value in update_data.items():
#                 if hasattr(db_contract, field):
#                     setattr(db_contract, field, value)
            
#             db_contract.updated_at = datetime.utcnow()
            
#             db.commit()
#             db.refresh(db_contract)
            
#             logger.info(f"合同更新成功: {db_contract.contract_number}")
#             return db_contract
#         except Exception as e:
#             db.rollback()
#             logger.error(f"更新合同失败: {str(e)}")
#             raise e
    
#     def delete_contract(self, db: Session, contract_id: int, current_user: User) -> bool:
#         """
#         删除合同
        
#         :param db: 数据库会话
#         :param contract_id: 合同ID
#         :param current_user: 当前用户
#         :return: 删除是否成功
#         """
#         try:
#             db_contract = self.get_contract_by_id(db, contract_id)
#             if not db_contract:
#                 return False
            
#             # 检查权限（只有合同负责人或管理员可以删除）
#             if db_contract.assigned_to != current_user.id:
#                 # 这里应该检查是否为管理员，简化处理
#                 pass
            
#             db.delete(db_contract)
#             db.commit()
            
#             logger.info(f"合同删除成功: {db_contract.contract_number}")
#             return True
#         except Exception as e:
#             db.rollback()
#             logger.error(f"删除合同失败: {str(e)}")
#             raise e
    
#     def add_attachment(self, db: Session, attachment_data: ContractAttachmentCreate, current_user: User) -> ContractAttachment:
#         """
#         添加合同附件
        
#         :param db: 数据库会话
#         :param attachment_data: 附件数据
#         :param current_user: 当前用户
#         :return: 创建的附件对象
#         """
#         try:
#             db_attachment = ContractAttachment(
#                 contract_id=attachment_data.contract_id,
#                 name=attachment_data.name,
#                 storage_path=attachment_data.storage_path,
#                 file_size=attachment_data.file_size,
#                 file_type=attachment_data.file_type,
#                 description=attachment_data.description,
#                 uploaded_by=current_user.id,
#                 uploaded_at=datetime.utcnow()
#             )
            
#             db.add(db_attachment)
#             db.commit()
#             db.refresh(db_attachment)
            
#             logger.info(f"合同附件添加成功: {db_attachment.name}")
#             return db_attachment
#         except Exception as e:
#             db.rollback()
#             logger.error(f"添加合同附件失败: {str(e)}")
#             raise e
    
#     def get_contract_attachments(self, db: Session, contract_id: int) -> List[ContractAttachment]:
#         """
#         获取合同附件列表
        
#         :param db: 数据库会话
#         :param contract_id: 合同ID
#         :return: 附件列表
#         """
#         return db.query(ContractAttachment).filter(ContractAttachment.contract_id == contract_id).all()
    
#     def add_approval_record(self, db: Session, approval_data: ContractApprovalCreate) -> ContractApproval:
#         """
#         添加审批记录
        
#         :param db: 数据库会话
#         :param approval_data: 审批记录数据
#         :return: 创建的审批记录对象
#         """
#         try:
#             db_approval = ContractApproval(
#                 contract_id=approval_data.contract_id,
#                 approval_system=approval_data.approval_system,
#                 approval_id=approval_data.approval_id,
#                 approval_status=approval_data.approval_status,
#                 result=approval_data.result,
#                 approver=approval_data.approver,
#                 approver_id=approval_data.approver_id,
#                 approval_date=approval_data.approval_date,
#                 comments=approval_data.comments,
#                 created_at=datetime.utcnow(),
#                 updated_at=datetime.utcnow()
#             )
            
#             db.add(db_approval)
#             db.commit()
#             db.refresh(db_approval)
            
#             logger.info(f"合同审批记录添加成功: {db_approval.approval_id}")
#             return db_approval
#         except Exception as e:
#             db.rollback()
#             logger.error(f"添加合同审批记录失败: {str(e)}")
#             raise e
    
#     def update_contract_status_from_approval(self, db: Session, contract_id: int, approval_result: str) -> Optional[Contract]:
#         """
#         根据审批结果更新合同状态
        
#         :param db: 数据库会话
#         :param contract_id: 合同ID
#         :param approval_result: 审批结果
#         :return: 更新后的合同对象
#         """
#         try:
#             db_contract = self.get_contract_by_id(db, contract_id)
#             if not db_contract:
#                 return None
            
#             # 根据审批结果更新合同状态
#             if approval_result == "approved":
#                 db_contract.status = Contract.STATUS_APPROVED
#             elif approval_result == "rejected":
#                 db_contract.status = Contract.STATUS_DRAFT  # 退回草稿状态
            
#             db_contract.updated_at = datetime.utcnow()
            
#             db.commit()
#             db.refresh(db_contract)
            
#             logger.info(f"合同状态更新成功: {db_contract.contract_number} -> {db_contract.status}")
#             return db_contract
#         except Exception as e:
#             db.rollback()
#             logger.error(f"更新合同状态失败: {str(e)}")
#             raise e


# # 创建全局合同服务实例
# contract_service = ContractService()
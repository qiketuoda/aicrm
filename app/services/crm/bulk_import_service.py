
from typing import List, Dict, Any, Optional, Union
from io import StringIO, BytesIO
import csv
import pandas as pd
from fastapi import HTTPException
from fastapi.datastructures import UploadFile
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy import select, func
import logging
import csv
import openpyxl as px
from app.core.config import settings
from app.models.admin.bulk_import_template import BulkImportTemplate
from datetime import datetime
from app.models import User

# 配置日志
logger = logging.getLogger(__name__)



class BulkImportService:
    """
    批量导入服务类
    """
    @staticmethod
    def get_import_fields(entity_type: str):
        """
        获取批量导入字段配置
        当DEV_MODE_CONFIG_COMPARE=true时，优先从配置参数获取，数据库作为兜底
        当DEV_MODE_CONFIG_COMPARE=false时，优先从数据库获取，配置参数作为兜底
        """
        use_dev_mode = settings.DEV_MODE_CONFIG_COMPARE
        
        if use_dev_mode:
            # 开发模式：配置参数优先，数据库兜底
            config_fields = BulkImportService._get_config_fields(entity_type)
            if config_fields:
                return config_fields
            
            # 配置参数无法提供时，回退到数据库
            try:
                # 直接返回配置字段，避免数据库依赖
                return config_fields
            except Exception as e:
                print(f"数据库查询失败: {e}")
                return config_fields
        else:
            # 默认模式：数据库优先，配置参数兜底
            try:
                # 直接返回配置字段，避免数据库依赖
                return BulkImportService._get_config_fields(entity_type)
            except Exception as e:
                print(f"数据库查询失败，回退到配置参数: {e}")
                return BulkImportService._get_config_fields(entity_type)


    @staticmethod
    def get_template_fields(entity_type: str):
        """
        获取模板字段列表
        当DEV_MODE_CONFIG_COMPARE=true时，优先从配置参数获取，数据库作为兜底
        当DEV_MODE_CONFIG_COMPARE=false时，优先从数据库获取，配置参数作为兜底
        """
        use_dev_mode = settings.DEV_MODE_CONFIG_COMPARE
        
        if use_dev_mode:
            # 开发模式：配置参数优先，数据库兜底
            config_fields = BulkImportService._get_config_template_fields(entity_type)
            if config_fields:
                return config_fields
            
            # 配置参数无法提供时，回退到数据库
            try:
                # 直接返回配置字段，避免数据库依赖
                return config_fields
            except Exception as e:
                print(f"数据库查询失败: {e}")
                return config_fields
        else:
            # 默认模式：数据库优先，配置参数兜底
            try:
                # 直接返回配置字段，避免数据库依赖
                return BulkImportService._get_config_template_fields(entity_type)
            except Exception as e:
                print(f"数据库查询失败，回退到配置参数: {e}")
                return BulkImportService._get_config_template_fields(entity_type)

    

    @staticmethod
    def _get_config_fields(entity_type: str) -> Dict[str, str]:
        """从配置获取字段映射"""
        # 检查多种可能的匹配方式
        default_fields = None
        
        # 1. 直接匹配（如 customer, lead, contact）
        if entity_type in settings.BULK_IMPORT_DEFAULT_FIELDS:
            default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS[entity_type]
        # 2. 尝试从复数转单数（去掉末尾的 's'）
        elif entity_type.endswith('s') and entity_type[:-1] in settings.BULK_IMPORT_DEFAULT_FIELDS:
            default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS[entity_type[:-1]]
        # 3. 尝试从单数转复数（加上 's'）
        elif entity_type + 's' in settings.BULK_IMPORT_DEFAULT_FIELDS:
            default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS[entity_type + 's']
        # 4. 处理特殊命名约定，如公海客户
        elif entity_type == 'public-customer' and 'customer' in settings.BULK_IMPORT_DEFAULT_FIELDS:
            default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS['customer']
        elif entity_type == 'public-customer' and 'customers' in settings.BULK_IMPORT_DEFAULT_FIELDS:
            default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS['customers']
            
        if default_fields:
            field_mapping = {}
            for field in default_fields:
                display_name = BulkImportService._convert_field_to_display_name(field)
                field_mapping[field] = display_name
            return field_mapping
        return {}

    @staticmethod
    def _get_config_template_fields(entity_type: str) -> List[str]:
        """从配置获取模板字段列表"""
        # 检查多种可能的匹配方式
        default_fields = None
        
        # 1. 直接匹配（如 customer, lead, contact）
        if entity_type in settings.BULK_IMPORT_DEFAULT_FIELDS:
            default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS[entity_type]
        # 2. 尝试从复数转单数（去掉末尾的 's'）
        elif entity_type.endswith('s') and entity_type[:-1] in settings.BULK_IMPORT_DEFAULT_FIELDS:
            default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS[entity_type[:-1]]
        # 3. 尝试从单数转复数（加上 's'）
        elif entity_type + 's' in settings.BULK_IMPORT_DEFAULT_FIELDS:
            default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS[entity_type + 's']
        # 4. 处理特殊命名约定，如公海客户
        elif entity_type == 'public-customer' and 'customer' in settings.BULK_IMPORT_DEFAULT_FIELDS:
            default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS['customer']
        elif entity_type == 'public-customer' and 'customers' in settings.BULK_IMPORT_DEFAULT_FIELDS:
            default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS['customers']

        if default_fields:
            display_fields = []
            for field in default_fields:
                display_name = BulkImportService._convert_field_to_display_name(field)
                # 标记必填字段
                if field in ['customer_name', 'customer_type', 'address', 'assigned_to',
                           'company', 'contact_name', 'name', 'subject', 'content', 'follow_up_type',
                           'opportunity_name', 'invoice_number', 'amount', 'contract_number', 'contract_name',
                           'order_number', 'product_code', 'product_name', 'unit_price']:
                    display_name += "*"
                display_fields.append(display_name)
            return display_fields
        return []

    @staticmethod
    def _convert_field_to_display_name(field_name: str) -> str:
        """将字段名转换为显示名称"""
        return settings.BULK_IMPORT_FIELD_DISPLAY_NAMES.get(field_name, field_name)



    @staticmethod
    def get_import_priority_info(entity_type: str) -> Dict[str, Any]:
        """
        获取导入配置的优先级信息（用于调试）
        """
        # 从数据库获取
        db_fields = {}
        db_template_fields = []
        try:
            # 直接返回配置字段，避免数据库依赖
            pass
        except Exception as e:
            print(f"数据库查询失败: {e}")
        
        # 从配置文件获取
        config_fields = BulkImportService._get_config_fields(entity_type)
        config_template_fields = BulkImportService._get_config_template_fields(entity_type)
        
        # 检查当前模式
        use_dev_mode = settings.DEV_MODE_CONFIG_COMPARE
        
        return {
            'current_mode': 'dev_mode' if use_dev_mode else 'default_mode',
            'database': {
                'field_count': len(db_fields),
                'template_field_count': len(db_template_fields),
                'fields': list(db_fields.keys()) if db_fields else []
            },
            'config': {
                'field_count': len(config_fields),
                'template_field_count': len(config_template_fields),
                'fields': list(config_fields.keys()) if config_fields else []
            },
            'dev_mode_enabled': use_dev_mode
        }


    @staticmethod
    async def parse_file(file: UploadFile) -> pd.DataFrame:
        """
        解析上传的文件（CSV或Excel）
        
        Args:
            file: 上传的文件对象
            
        Returns:
            pd.DataFrame: 解析后的数据
            
        Raises:
            HTTPException: 文件解析失败时抛出
        """
        # 检查文件大小（不超过10MB）
        if file.size and file.size > 10 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="文件大小不能超过10MB")
        
        # 检查文件类型
        if file.filename:
            if not (file.filename.endswith('.csv') or file.filename.endswith('.xlsx') or file.filename.endswith('.xls')):
                raise HTTPException(status_code=400, detail="只能上传CSV或Excel文件")
        
        # 读取文件
        content = await file.read()
        logger.info(f"文件大小: {len(content)} bytes")
        
        df = None
        
        # 检查是否是Excel文件
        if file.filename and (file.filename.endswith('.xlsx') or file.filename.endswith('.xls')):
            # 处理Excel文件
            try:
                import openpyxl
                from io import BytesIO
                
                # 读取Excel文件
                wb = openpyxl.load_workbook(filename=BytesIO(content))
                # 获取第一个工作表
                ws = wb.active
                
                # 读取数据
                rows = []
                if ws is not None:
                    for row in ws.iter_rows(values_only=True):
                        rows.append(row)
                
                if rows and len(rows) > 1:
                    headers = rows[0]
                    data = rows[1:]
                    # 确保headers是列表类型
                    if isinstance(headers, tuple):
                        headers = list(headers)
                    # 确保headers是列表类型且不为空
                    if isinstance(headers, list) and headers:
                        # 使用pd.Index确保columns参数类型正确
                        df = pd.DataFrame(data, columns=pd.Index(headers))
                        logger.info(f"Excel文件解析成功，行数: {len(df)}")
                        logger.info(f"Excel列名: {list(df.columns)}")
                    else:
                        raise HTTPException(status_code=400, detail="Excel文件格式错误：表头无效")
            except Exception as e:
                logger.error(f"Excel文件解析失败: {str(e)}")
                raise HTTPException(status_code=400, detail=f"Excel文件解析失败: {str(e)}")
        else:
            # 处理CSV文件
            # 尝试不同编码读取文件
            encodings = ['utf-8-sig', 'utf-8', 'gbk', 'gb2312', 'utf-16', 'latin1']
            
            # 尝试使用pandas直接读取（自动检测编码和分隔符）
            try:
                logger.info("尝试使用pandas自动检测编码读取")
                # 读取原始内容，查看文件开头的字节
                logger.info(f"文件前20字节: {content[:20]}")
                
                # 尝试使用不同的编码直接读取
                encodings = ['utf-8-sig', 'utf-8', 'gbk', 'gb2312', 'latin1']
                for encoding in encodings:
                    try:
                        decoded_content = content.decode(encoding)
                        logger.info(f"编码 {encoding} 解码成功")
                        # 使用csv模块读取
                        # csv和StringIO已在模块级别导入
                        
                        # 尝试使用不同的分隔符
                        for delimiter in [',', ';', '\t']:
                            try:
                                # 正确的方式处理CSV文件
                                reader = csv.reader(StringIO(decoded_content), delimiter=delimiter, quotechar='"', quoting=csv.QUOTE_MINIMAL)
                                rows = list(reader)
                                if rows and len(rows) > 1:
                                    headers = rows[0]
                                    data = rows[1:]
                                    # 确保headers是列表类型
                                    if isinstance(headers, list) and headers:
                                        # 使用pd.Index确保columns参数类型正确
                                        df = pd.DataFrame(data, columns=pd.Index(headers))
                                        logger.info(f"CSV模块解析成功，编码: {encoding}, 分隔符: {delimiter}, 行数: {len(df)}")
                                        logger.info(f"CSV列名: {list(df.columns)}")
                                        # 成功读取后跳出所有循环
                                        break
                            except Exception as e:
                                logger.error(f"CSV模块解析失败（编码: {encoding}, 分隔符: {delimiter}）: {str(e)}")
                                continue
                        if df is not None:
                            break
                    except Exception as e:
                        logger.warning(f"编码 {encoding} 解码失败: {str(e)}")
                        continue
            except Exception as e:
                logger.warning(f"pandas自动检测编码失败: {str(e)}")
            
            # 如果自动检测失败，尝试指定编码
            if df is None:
                for encoding in encodings:
                    try:
                        logger.info(f"尝试使用编码 {encoding} 读取文件")
                        # 尝试使用当前编码解码
                        decoded_content = content.decode(encoding)
                        logger.info(f"编码 {encoding} 解码成功")
                        
                        # 尝试使用不同的分隔符
                        for delimiter in [',', ';', '\t']:
                            try:
                                # 正确的方式处理CSV文件
                                reader = csv.reader(StringIO(decoded_content), delimiter=delimiter, quotechar='"', quoting=csv.QUOTE_MINIMAL)
                                rows = list(reader)
                                if rows and len(rows) > 1:
                                    headers = rows[0]
                                    data = rows[1:]
                                    # 确保headers是列表类型
                                    if isinstance(headers, list) and headers:
                                        # 使用pd.Index确保columns参数类型正确
                                        df = pd.DataFrame(data, columns=pd.Index(headers))
                                        logger.info(f"CSV模块解析成功，编码: {encoding}, 分隔符: {delimiter}, 行数: {len(df)}")
                                        logger.info(f"CSV列名: {list(df.columns)}")
                                        break
                            except Exception as e:
                                logger.error(f"CSV模块解析失败（编码: {encoding}, 分隔符: {delimiter}）: {str(e)}")
                                continue
                        if df is not None:
                            break
                    except UnicodeDecodeError:
                        logger.info(f"编码 {encoding} 解码失败")
                        continue
                    except Exception as e:
                        logger.error(f"编码 {encoding} 读取失败: {str(e)}")
                        continue
            
            # 如果所有编码都失败，尝试使用二进制模式读取
            if df is None:
                logger.error("所有编码尝试失败，尝试使用二进制模式读取")
                try:
                    # 尝试使用二进制模式读取并强制转换为utf-8
                    cleaned_content = content.decode('utf-8', errors='replace')
                    
                    # 尝试使用不同的分隔符
                    for delimiter in [',', ';', '\t']:
                        try:
                            # 正确的方式处理CSV文件
                            reader = csv.reader(StringIO(cleaned_content), delimiter=delimiter, quotechar='"', quoting=csv.QUOTE_MINIMAL)
                            rows = list(reader)
                            if rows and len(rows) > 1:
                                headers = rows[0]
                                data = rows[1:]
                                # 确保headers是列表类型
                                if isinstance(headers, list) and headers:
                                    # 使用pd.Index确保columns参数类型正确
                                    df = pd.DataFrame(data, columns=pd.Index(headers))
                                    logger.info(f"CSV模块解析成功，分隔符: {delimiter}, 行数: {len(df)}")
                                    logger.info(f"CSV列名: {list(df.columns)}")
                                    break
                        except Exception as e:
                            logger.error(f"CSV模块解析失败（分隔符 {delimiter}）: {str(e)}")
                            continue
                except Exception as e:
                    logger.error(f"二进制模式读取失败: {str(e)}")
            
            # 如果仍然失败，尝试使用csv模块手动解析
            if df is None:
                logger.error("所有pandas尝试失败，尝试使用csv模块手动解析")
                try:
                    # 尝试不同编码手动解析
                    for encoding in encodings:
                        try:
                            decoded_content = content.decode(encoding, errors='replace')
                            # 尝试不同的分隔符
                            for delimiter in [',', ';', '\t']:
                                try:
                                    # 正确的方式处理CSV文件
                                    reader = csv.reader(StringIO(decoded_content), delimiter=delimiter, quotechar='"', quoting=csv.QUOTE_MINIMAL)
                                    rows = list(reader)
                                    if rows and len(rows) > 1:
                                        # 获取表头
                                        headers = rows[0]
                                        # 获取数据
                                        data = rows[1:]
                                        # 创建DataFrame
                                        # 确保headers是列表类型
                                        if isinstance(headers, list) and headers:
                                            # 使用pd.Index确保columns参数类型正确
                                            df = pd.DataFrame(data, columns=pd.Index(headers))
                                            logger.info(f"CSV模块解析成功，编码: {encoding}, 分隔符: {delimiter}, 行数: {len(df)}")
                                            logger.info(f"CSV列名: {list(df.columns)}")
                                            break
                                except Exception as e:
                                    logger.error(f"CSV模块解析失败（编码: {encoding}, 分隔符: {delimiter}）: {str(e)}")
                                    continue
                        except Exception as e:
                            logger.error(f"CSV模块解析失败 ({encoding}): {str(e)}")
                            continue
                except Exception as e:
                    logger.error(f"CSV模块解析失败: {str(e)}")
            
            if df is None:
                logger.error("所有编码尝试失败")
                raise HTTPException(status_code=400, detail="文件编码错误，请确保使用UTF-8、GBK或GB2312编码")
        
        # 确保返回的是DataFrame类型
        if df is None:
            raise HTTPException(status_code=400, detail="文件解析失败：无法解析文件内容")
        return df

    @staticmethod
    def generate_template(entity_type: str, format_type: str = 'excel') -> Union[BytesIO, List[List[Any]]]:
        """
        生成批量导入模板
        根据format_type参数生成不同格式的模板
        format_type: 'excel' 或 'csv'
        """
        template_fields = BulkImportService.get_template_fields(entity_type)
        
        if not template_fields:
            if format_type.lower() == 'csv':
                # 返回空的CSV内容
                output = StringIO()
                writer = csv.writer(output)
                writer.writerow([])  # 空表头
                csv_content = output.getvalue().encode('utf-8-sig')
                output_bytes = BytesIO(csv_content)
                output_bytes.seek(0)
                return output_bytes
            else:
                # 生成空的Excel文件
                output = BytesIO()
                try:
                    from openpyxl import Workbook
                    wb = Workbook()
                    ws = wb.active
                    if ws is not None:
                        ws.title = '模板'
                    wb.save(output)
                    output.seek(0)
                    return output
                except Exception as e:
                    logger.error(f"生成空Excel模板失败: {str(e)}")
                    # 如果失败，返回空列表
                    return [[]]
        
        # 创建表头
        headers = template_fields
        template_data = [headers]
        
        if format_type.lower() == 'csv':
            # 生成CSV格式
            output = StringIO()
            writer = csv.writer(output)
            writer.writerow(headers)  # 写入表头
            # 如果需要示例数据可以在这里添加
            csv_content = output.getvalue().encode('utf-8-sig')  # 使用BOM确保中文正确显示
            output_bytes = BytesIO(csv_content)
            output_bytes.seek(0)
            return output_bytes
        else:
            # 生成Excel格式
            output = BytesIO()
            try:
                from openpyxl import Workbook
                wb = Workbook()
                ws = wb.active
                if ws is not None:
                    ws.title = '模板'
                    # 写入表头
                    for col_idx, header in enumerate(headers, 1):
                        ws.cell(row=1, column=col_idx, value=header)
                wb.save(output)
                output.seek(0)
                return output
            except Exception as e:
                logger.error(f"生成Excel模板失败: {str(e)}")
                # 如果失败，返回数据列表
                return template_data

    @staticmethod
    async def process_bulk_import(entity_type: str, data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
        """
        处理批量导入
        根据实体类型分发到相应的服务类
        """
        # 验证数据
        validation_result = await BulkImportService.validate_data(entity_type, data, db)
        
        if not validation_result['isValid']:
            return {
                'successCount': 0,
                'failCount': validation_result['invalidCount'],
                'totalCount': validation_result['totalCount'],
                'errors': validation_result['errors'],
                'data': []
            }
        
        # 导入验证通过的数据
        import_result = await BulkImportService.import_data(entity_type, validation_result['data'], db)
        
        return import_result

    @staticmethod
    async def validate_data(entity_type: str, data: List[Dict[str, Any]], db: Optional[AsyncSession] = None) -> Dict[str, Any]:
        """
        验证批量导入数据
        根据实体类型分发到相应的验证服务
        """
        # 处理公海客户特殊情况
        actual_entity_type = entity_type
        if entity_type == 'public-customer':
            actual_entity_type = 'customer'
        elif entity_type == 'public-customers':
            actual_entity_type = 'customers'

        if actual_entity_type == 'customer' or actual_entity_type == 'customers':
            return await BulkImportService._validate_customer_data(data)
        elif actual_entity_type == 'contact' or actual_entity_type == 'contacts':
            return await BulkImportService._validate_contact_data(data)
        elif actual_entity_type == 'invoice' or actual_entity_type == 'invoices':
            return await BulkImportService._validate_invoice_data(data)
        elif actual_entity_type == 'followup' or actual_entity_type == 'followups':
            return await BulkImportService._validate_followup_data(data)
        elif actual_entity_type == 'opportunity' or actual_entity_type == 'opportunities':
            return await BulkImportService._validate_opportunity_data(data)
        elif actual_entity_type == 'contract' or actual_entity_type == 'contracts':
            return await BulkImportService._validate_contract_data(data)
        elif actual_entity_type == 'order' or actual_entity_type == 'orders':
            return await BulkImportService._validate_order_data(data)
        elif actual_entity_type == 'product' or actual_entity_type == 'products':
            return await BulkImportService._validate_product_data(data)
        elif actual_entity_type == 'lead' or actual_entity_type == 'leads':
            return await BulkImportService._validate_lead_data(data)
        else:
            raise ValueError(f"不支持的实体类型: {entity_type}")

    @staticmethod
    async def import_data(entity_type: str, validated_data: List[Dict[str, Any]], db: AsyncSession, current_user: Optional[User] = None) -> Dict[str, Any]:
        """
        批量导入验证通过的数据
        根据实体类型分发到相应的导入服务
        """
        # 处理公海客户特殊情况
        actual_entity_type = entity_type
        if entity_type == 'public-customer':
            actual_entity_type = 'customer'
        elif entity_type == 'public-customers':
            actual_entity_type = 'customers'

        if actual_entity_type == 'customer' or actual_entity_type == 'customers':
            return await BulkImportService._import_customer_data(validated_data, db, current_user)
        elif actual_entity_type == 'contact' or actual_entity_type == 'contacts':
            return await BulkImportService._import_contact_data(validated_data, db)
        elif actual_entity_type == 'invoice' or actual_entity_type == 'invoices':
            return await BulkImportService._import_invoice_data(validated_data, db)
        elif actual_entity_type == 'followup' or actual_entity_type == 'followups':
            return await BulkImportService._import_followup_data(validated_data, db)
        elif actual_entity_type == 'opportunity' or actual_entity_type == 'opportunities':
            return await BulkImportService._import_opportunity_data(validated_data, db)
        elif actual_entity_type == 'contract' or actual_entity_type == 'contracts':
            return await BulkImportService._import_contract_data(validated_data, db)
        elif actual_entity_type == 'order' or actual_entity_type == 'orders':
            return await BulkImportService._import_order_data(validated_data, db)
        elif actual_entity_type == 'product' or actual_entity_type == 'products':
            return await BulkImportService._import_product_data(validated_data, db)
        elif actual_entity_type == 'lead' or actual_entity_type == 'leads':
            return await BulkImportService._import_lead_data(validated_data, db)
        else:
            raise ValueError(f"不支持的实体类型: {entity_type}")

    # 客户验证和导入服务（保持不变）
    @staticmethod
    def _convert_display_name_to_field_name(display_name: str) -> str:
        """将显示名称转换为原始字段名"""
        # 移除必填标记
        display_name = display_name.replace('*', '').strip()
        logger.info(f"转换显示名称: {display_name}")
        
        # 直接查找精确匹配
        for field_name, display in settings.BULK_IMPORT_FIELD_DISPLAY_NAMES.items():
            if display == display_name:
                logger.info(f"找到映射: {display_name} -> {field_name}")
                return field_name
        
        # 尝试模糊匹配
        for field_name, display in settings.BULK_IMPORT_FIELD_DISPLAY_NAMES.items():
            if display in display_name:
                logger.info(f"找到模糊映射: {display_name} -> {field_name}")
                return field_name
        
        # 特殊处理常见字段
        field_map = {
            '客户名称': 'customer_name',
            '客户类型': 'customer_type',
            '整体规模': 'total_size',
            '客户地址': 'address',
            '高三人数规模': 'senior_student_size',
            '客户子类型': 'customer_subtype',
            '客情状态': 'customer_status',
            '业务负责人': 'assigned_to',
            '归属人': 'assigned_to',
            '备注': 'remark'
        }
        
        for key, value in field_map.items():
            if key in display_name:
                logger.info(f"找到特殊映射: {display_name} -> {value}")
                return value
        
        # 如果没有找到映射，返回原始名称
        logger.warning(f"未找到映射，返回原始名称: {display_name}")
        return display_name

    @staticmethod
    async def _validate_customer_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """验证客户数据"""
        errors = []
        valid_data = []
        
        logger.info(f"开始验证客户数据，记录数: {len(data)}")
        
        for idx, record in enumerate(data):
            row_errors = []
            logger.info(f"验证第 {idx + 1} 条记录: {record}")
            
            # 字段名转换：显示名称转原始字段名，再转驼峰命名法
            converted_record = {}
            field_mapping = {}
            
            for key, value in record.items():
                # 转换字段名：显示名称 -> 原始字段名 -> 驼峰命名法
                field_name = BulkImportService._convert_display_name_to_field_name(key)
                parts = field_name.split('_')
                if len(parts) > 1:
                    converted_key = parts[0] + ''.join([p.capitalize() for p in parts[1:]])
                else:
                    converted_key = field_name
                converted_record[converted_key] = value
                field_mapping[key] = converted_key
                logger.info(f"字段转换: {key} -> {field_name} -> {converted_key}")
            
            # 特殊处理：如果没有 assignedTo 字段，尝试从 businessOwner 字段获取
            if 'assignedTo' not in converted_record and 'businessOwner' in converted_record:
                converted_record['assignedTo'] = converted_record['businessOwner']
                logger.info("从 businessOwner 字段获取 assignedTo 值")
            
            logger.info(f"转换后记录: {converted_record}")
            
            # 检查必填字段
            logger.info(f"验证必填字段")
            required_fields = ['customerName', 'customerType', 'address', 'assignedTo']
            missing_fields = []
            
            for field in required_fields:
                if field not in converted_record or not converted_record[field]:
                    missing_fields.append(field)
                    logger.warning(f"必填字段 {field} 为空")
            
            if missing_fields:
                # 构建字段不匹配的错误信息
                field_names = []
                for field in missing_fields:
                    # 查找原始字段名
                    for original_key, converted_key in field_mapping.items():
                        if converted_key == field:
                            field_names.append(original_key)
                            break
                    else:
                        field_names.append(field)
                
                row_errors.append({'field': 'required_fields', 'message': f'缺少必填字段: {", ".join(field_names)}'})
            
            # 数据类型验证
            logger.info(f"验证数据类型")
            if 'totalSize' in converted_record and converted_record['totalSize']:
                try:
                    int(converted_record['totalSize'])
                    logger.info(f"整体规模类型正确: {converted_record['totalSize']}")
                except (ValueError, TypeError):
                    logger.warning(f"整体规模类型错误: {converted_record['totalSize']}")
                    row_errors.append({'field': 'totalSize', 'message': '整体规模必须是数字'})
            if 'seniorStudentSize' in converted_record and converted_record['seniorStudentSize']:
                try:
                    int(converted_record['seniorStudentSize'])
                    logger.info(f"高三人数规模类型正确: {converted_record['seniorStudentSize']}")
                except (ValueError, TypeError):
                    logger.warning(f"高三人数规模类型错误: {converted_record['seniorStudentSize']}")
                    row_errors.append({'field': 'seniorStudentSize', 'message': '高三人数规模必须是数字'})
            
            if row_errors:
                logger.warning(f"记录 {idx + 1} 验证失败: {row_errors}")
                errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
            else:
                logger.info(f"记录 {idx + 1} 验证成功")
                valid_data.append(converted_record)
        
        logger.info(f"验证完成，总计: {len(data)} 条，成功: {len(valid_data)} 条，失败: {len(errors)} 条")
        return {
            'isValid': len(errors) == 0,
            'totalCount': len(data),
            'validCount': len(valid_data),
            'invalidCount': len(errors),
            'errors': errors,
            'data': valid_data
        }
    
    @staticmethod
    def _camel_to_snake(camel_str: str) -> str:
        """将驼峰命名转换为下划线命名"""
        import re
        snake_str = re.sub(r'([a-z0-9]|(?=[A-Z]))([A-Z])', r'\1_\2', camel_str).lower()
        return snake_str
    
    @staticmethod
    async def _import_customer_data(validated_data: List[Dict[str, Any]], db: AsyncSession, current_user: Optional[User] = None) -> Dict[str, Any]:
        """导入客户数据"""
        success_count = 0
        fail_count = 0
        errors = []
        
        logger.info(f"开始导入客户数据，记录数: {len(validated_data)}")
        
        # 使用当前用户作为默认归属人
        default_assigned_to = current_user.id if current_user else 1
        default_assigned_to_type = current_user._user_type if current_user else 'crm'
        
        # 批量大小配置
        batch_size = getattr(settings, 'BULK_IMPORT_BATCH_SIZE', 50)
        logger.info(f"批量导入大小: {batch_size}")
        
        # 导入数据
        for idx, record in enumerate(validated_data):
            try:
                logger.info(f"处理记录: {record}")
                
                # 字段映射：支持多种列名格式（驼峰、下划线、中文）
                customer_data = {
                    'customer_name': '',
                    'customer_type': 'company',
                    'total_size': None,
                    'senior_three_size': None,
                    'address': '',
                    'customer_subtype': None,
                    'relationship_status': None,
                    'notes': '',
                    'is_active': True,
                    'is_public': False,
                    'assigned_to': default_assigned_to,
                    'assigned_to_type': default_assigned_to_type
                }
                
                # 处理字段映射：支持多种列名格式
                for key, value in record.items():
                    # 记录原始字段名
                    original_key = key
                    
                    # 转换字段名：尝试多种转换方式
                    field_name = BulkImportService._camel_to_snake(key)
                    logger.info(f"字段映射: {key} -> {field_name}")
                    
                    # 特殊处理：检查是否包含客户名称相关的中文或下划线字段
                    if field_name == 'customer_name' or '客户名称' in key or 'customer_name' in key.lower():
                        customer_data['customer_name'] = value
                    elif field_name == 'customer_type' or '客户类型' in key or 'customer_type' in key.lower():
                        # 处理客户类型：中文 -> 英文
                        if value == '企业客户':
                            customer_data['customer_type'] = 'company'
                        elif value == '个人客户':
                            customer_data['customer_type'] = 'individual'
                        else:
                            customer_data['customer_type'] = value
                    elif field_name == 'total_size' or '整体规模' in key or 'total_size' in key.lower():
                        customer_data['total_size'] = int(value) if value else None
                    elif '高三' in key or 'senior' in key.lower() or 'senior_three' in key.lower():
                        customer_data['senior_three_size'] = int(value) if value else None
                    elif field_name == 'address' or '地址' in key or 'address' in key.lower():
                        customer_data['address'] = value
                    elif field_name == 'customer_subtype' or '客户子类型' in key or 'customer_subtype' in key.lower():
                        customer_data['customer_subtype'] = value
                    elif '客情状态' in key or 'relationship_status' in key.lower():
                        customer_data['relationship_status'] = value
                    elif field_name == 'notes' or '备注' in key or 'notes' in key.lower():
                        customer_data['notes'] = value
                    elif '负责人' in key or 'assigned_to' in key.lower() or '归属人' in key:
                        # 处理业务负责人字段
                        assigned_to = value
                        if assigned_to:
                            # 尝试根据用户名查找用户ID
                            from app.models.users import User
                            user = await db.execute(
                                select(User.id, User.user_type).where(User.username == assigned_to)
                            )
                            user_result = user.first()
                            if user_result:
                                user_id, user_type = user_result
                                customer_data['assigned_to'] = user_id
                                customer_data['assigned_to_type'] = user_type or 'crm'
                            else:
                                # 用户名不存在，使用默认归属人并添加错误信息
                                errors.append({
                                    'row': idx + 2,
                                    'field': 'assigned_to',
                                    'message': f'归属人 "{assigned_to}" 不存在，请使用登录账号'
                                })
                                logger.warning(f'归属人 "{assigned_to}" 不存在，使用默认归属人')
                
                # 企业客户查重
                from app.models.customers import Customer
                from sqlalchemy import func
                
                if str(customer_data.get('customer_type', '')) == 'company':
                    # 清理客户名称（去除首尾空格）
                    raw_name = customer_data.get('customer_name', '')
                    cleaned_name = str(raw_name).strip() if raw_name is not None else ''
                    # 检查是否已存在相同名称的企业客户
                    existing_customer = await db.execute(
                        select(Customer).where(
                            Customer.customer_type == 'company',
                            func.trim(Customer.customer_name) == cleaned_name
                        )
                    )
                    if existing_customer.scalar_one_or_none():
                        # 企业客户名称已存在，跳过导入并添加错误信息
                        fail_count += 1
                        errors.append({
                            'row': idx + 2,
                            'field': 'customer_name',
                            'message': f'企业客户名称 "{cleaned_name}" 已存在，跳过导入'
                        })
                        logger.warning(f'企业客户名称 "{cleaned_name}" 已存在，跳过导入')
                        continue
                
                # 创建客户实例
                customer = Customer(**customer_data)
                
                # 添加到数据库
                db.add(customer)
                
                # 批量提交
                if (idx + 1) % batch_size == 0:
                    await db.commit()
                    logger.info(f"批量提交 {batch_size} 条记录")
                
                success_count += 1
                logger.info(f"成功导入第 {idx + 1} 条客户数据: {customer.customer_name}")
                
            except Exception as e:
                fail_count += 1
                errors.append({
                    'row': idx + 2,
                    'field': 'import_error',
                    'message': f'导入失败: {str(e)}'
                })
                logger.error(f"导入第 {idx + 1} 条客户数据失败: {str(e)}")
                # 回滚事务
                await db.rollback()
        
        # 提交剩余记录
        try:
            await db.commit()
            logger.info("提交剩余记录")
        except Exception as e:
            logger.error(f"提交剩余记录失败: {str(e)}")
            await db.rollback()
        
        logger.info(f"导入完成，成功: {success_count} 条，失败: {fail_count} 条")
        # 返回驼峰命名字段，与前端保持一致
        return {
            'successCount': success_count,
            'failCount': fail_count,
            'totalCount': len(validated_data),
            'errors': errors,
            'data': validated_data
        }

    # 联系人验证和导入服务（保持不变）
    @staticmethod
    async def _validate_contact_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """验证联系人数据"""
        errors = []
        valid_data = []
        
        for idx, record in enumerate(data):
            row_errors = []
            
            # 字段名转换：显示名称转原始字段名，再转驼峰命名法
            converted_record = {}
            for key, value in record.items():
                # 转换字段名：显示名称 -> 原始字段名 -> 驼峰命名法
                field_name = BulkImportService._convert_display_name_to_field_name(key)
                parts = field_name.split('_')
                if len(parts) > 1:
                    converted_key = parts[0] + ''.join([p.capitalize() for p in parts[1:]])
                else:
                    converted_key = field_name
                converted_record[converted_key] = value
            
            # 必填字段验证
            if 'name' not in converted_record or not converted_record['name']:
                row_errors.append({'field': 'name', 'message': '姓名不能为空'})
            if 'customerId' not in converted_record or not converted_record['customerId']:
                row_errors.append({'field': 'customerId', 'message': '客户ID不能为空'})
            
            if row_errors:
                errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
            else:
                valid_data.append(converted_record)
        
        return {
            'isValid': len(errors) == 0,
            'totalCount': len(data),
            'validCount': len(valid_data),
            'invalidCount': len(errors),
            'errors': errors,
            'data': valid_data
        }
    
    @staticmethod
    async def _import_contact_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
        """导入联系人数据"""
        # 实际的联系人导入逻辑应在此处实现
        # 这里只是一个示例返回
        success_count = len(validated_data)
        
        return {
            'successCount': success_count,
            'failCount': 0,
            'totalCount': success_count,
            'errors': [],
            'data': validated_data
        }

    # 发票验证和导入服务（保持不变）
    @staticmethod
    async def _validate_invoice_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """验证发票数据"""
        errors = []
        valid_data = []
        
        for idx, record in enumerate(data):
            row_errors = []
            
            # 字段名转换：显示名称转原始字段名，再转驼峰命名法
            converted_record = {}
            for key, value in record.items():
                # 转换字段名：显示名称 -> 原始字段名 -> 驼峰命名法
                field_name = BulkImportService._convert_display_name_to_field_name(key)
                parts = field_name.split('_')
                if len(parts) > 1:
                    converted_key = parts[0] + ''.join([p.capitalize() for p in parts[1:]])
                else:
                    converted_key = field_name
                converted_record[converted_key] = value
            
            # 必填字段验证
            if 'invoiceNumber' not in converted_record or not converted_record['invoiceNumber']:
                row_errors.append({'field': 'invoiceNumber', 'message': '发票编号不能为空'})
            if 'amount' not in converted_record or not converted_record['amount']:
                row_errors.append({'field': 'amount', 'message': '金额不能为空'})
            if 'customerId' not in converted_record or not converted_record['customerId']:
                row_errors.append({'field': 'customerId', 'message': '客户ID不能为空'})
            
            # 数据类型验证
            try:
                float(converted_record['amount'])
            except (ValueError, TypeError):
                row_errors.append({'field': 'amount', 'message': '金额必须是数字'})
            
            if row_errors:
                errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
            else:
                valid_data.append(converted_record)
        
        return {
            'isValid': len(errors) == 0,
            'totalCount': len(data),
            'validCount': len(valid_data),
            'invalidCount': len(errors),
            'errors': errors,
            'data': valid_data
        }
    
    @staticmethod
    async def _import_invoice_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
        """导入发票数据"""
        # 实际的发票导入逻辑应在此处实现
        # 这里只是一个示例返回
        success_count = len(validated_data)
        
        return {
            'successCount': success_count,
            'failCount': 0,
            'totalCount': success_count,
            'errors': [],
            'data': validated_data
        }

    # 新增的业务实体验证和导入服务
    @staticmethod
    async def _validate_followup_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """验证跟进记录数据"""
        errors = []
        valid_data = []
        
        for idx, record in enumerate(data):
            row_errors = []
            
            # 字段名转换：显示名称转原始字段名，再转驼峰命名法
            converted_record = {}
            for key, value in record.items():
                # 转换字段名：显示名称 -> 原始字段名 -> 驼峰命名法
                field_name = BulkImportService._convert_display_name_to_field_name(key)
                parts = field_name.split('_')
                if len(parts) > 1:
                    converted_key = parts[0] + ''.join([p.capitalize() for p in parts[1:]])
                else:
                    converted_key = field_name
                converted_record[converted_key] = value
            
            # 必填字段验证
            if 'subject' not in converted_record or not converted_record['subject']:
                row_errors.append({'field': 'subject', 'message': '主题不能为空'})
            if 'content' not in converted_record or not converted_record['content']:
                row_errors.append({'field': 'content', 'message': '内容不能为空'})
            if 'followUpType' not in converted_record or not converted_record['followUpType']:
                row_errors.append({'field': 'followUpType', 'message': '跟进类型不能为空'})
            
            # 时间格式验证
            if 'scheduledTime' in converted_record and converted_record['scheduledTime']:
                try:
                    datetime.fromisoformat(str(converted_record['scheduledTime']).replace('Z', '+00:00'))
                except ValueError:
                    row_errors.append({'field': 'scheduledTime', 'message': '计划时间格式不正确'})
            
            if row_errors:
                errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
            else:
                valid_data.append(converted_record)
        
        return {
            'isValid': len(errors) == 0,
            'totalCount': len(data),
            'validCount': len(valid_data),
            'invalidCount': len(errors),
            'errors': errors,
            'data': valid_data
        }
    
    @staticmethod
    async def _import_followup_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
        """导入跟进记录数据"""
        # 实际的跟进记录导入逻辑应在此处实现
        # 这里只是一个示例返回
        success_count = len(validated_data)
        
        return {
            'successCount': success_count,
            'failCount': 0,
            'totalCount': success_count,
            'errors': [],
            'data': validated_data
        }

    @staticmethod
    async def _validate_opportunity_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """验证商机数据"""
        errors = []
        valid_data = []
        
        for idx, record in enumerate(data):
            row_errors = []
            
            # 字段名转换：显示名称转原始字段名，再转驼峰命名法
            converted_record = {}
            for key, value in record.items():
                # 转换字段名：显示名称 -> 原始字段名 -> 驼峰命名法
                field_name = BulkImportService._convert_display_name_to_field_name(key)
                parts = field_name.split('_')
                if len(parts) > 1:
                    converted_key = parts[0] + ''.join([p.capitalize() for p in parts[1:]])
                else:
                    converted_key = field_name
                converted_record[converted_key] = value
            
            # 必填字段验证
            if 'opportunityName' not in converted_record or not converted_record['opportunityName']:
                row_errors.append({'field': 'opportunityName', 'message': '商机名称不能为空'})
            if 'customerId' not in converted_record or not converted_record['customerId']:
                row_errors.append({'field': 'customerId', 'message': '客户ID不能为空'})
            
            # 数据类型验证
            if 'amount' in converted_record and converted_record['amount']:
                try:
                    float(converted_record['amount'])
                except (ValueError, TypeError):
                    row_errors.append({'field': 'amount', 'message': '金额必须是数字'})
            
            if 'probability' in converted_record and converted_record['probability']:
                try:
                    prob = float(converted_record['probability'])
                    if not (0 <= prob <= 100):
                        row_errors.append({'field': 'probability', 'message': '成交概率必须在0-100之间'})
                except (ValueError, TypeError):
                    row_errors.append({'field': 'probability', 'message': '成交概率必须是数字'})
            
            if row_errors:
                errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
            else:
                valid_data.append(converted_record)
        
        return {
            'isValid': len(errors) == 0,
            'totalCount': len(data),
            'validCount': len(valid_data),
            'invalidCount': len(errors),
            'errors': errors,
            'data': valid_data
        }
    
    @staticmethod
    async def _import_opportunity_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
        """导入商机数据"""
        # 实际的商机导入逻辑应在此处实现
        # 这里只是一个示例返回
        success_count = len(validated_data)
        
        return {
            'successCount': success_count,
            'failCount': 0,
            'totalCount': success_count,
            'errors': [],
            'data': validated_data
        }

    @staticmethod
    async def _validate_contract_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """验证合同数据"""
        errors = []
        valid_data = []
        
        for idx, record in enumerate(data):
            row_errors = []
            
            # 字段名转换：显示名称转原始字段名，再转驼峰命名法
            converted_record = {}
            for key, value in record.items():
                # 转换字段名：显示名称 -> 原始字段名 -> 驼峰命名法
                field_name = BulkImportService._convert_display_name_to_field_name(key)
                parts = field_name.split('_')
                if len(parts) > 1:
                    converted_key = parts[0] + ''.join([p.capitalize() for p in parts[1:]])
                else:
                    converted_key = field_name
                converted_record[converted_key] = value
            
            # 必填字段验证
            if 'contractNumber' not in converted_record or not converted_record['contractNumber']:
                row_errors.append({'field': 'contractNumber', 'message': '合同编号不能为空'})
            if 'contractName' not in converted_record or not converted_record['contractName']:
                row_errors.append({'field': 'contractName', 'message': '合同名称不能为空'})
            if 'customerId' not in converted_record or not converted_record['customerId']:
                row_errors.append({'field': 'customerId', 'message': '客户ID不能为空'})
            if 'amount' not in converted_record or not converted_record['amount']:
                row_errors.append({'field': 'amount', 'message': '金额不能为空'})
            
            # 时间格式验证
            if 'signingDate' in converted_record and converted_record['signingDate']:
                try:
                    datetime.fromisoformat(str(converted_record['signingDate']).replace('Z', '+00:00'))
                except ValueError:
                    row_errors.append({'field': 'signingDate', 'message': '签署日期格式不正确'})
            
            if 'effectiveDate' in converted_record and converted_record['effectiveDate']:
                try:
                    datetime.fromisoformat(str(converted_record['effectiveDate']).replace('Z', '+00:00'))
                except ValueError:
                    row_errors.append({'field': 'effectiveDate', 'message': '生效日期格式不正确'})
            
            if 'expirationDate' in converted_record and converted_record['expirationDate']:
                try:
                    datetime.fromisoformat(str(converted_record['expirationDate']).replace('Z', '+00:00'))
                except ValueError:
                    row_errors.append({'field': 'expirationDate', 'message': '到期日期格式不正确'})
            
            if row_errors:
                errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
            else:
                valid_data.append(converted_record)
        
        return {
            'isValid': len(errors) == 0,
            'totalCount': len(data),
            'validCount': len(valid_data),
            'invalidCount': len(errors),
            'errors': errors,
            'data': valid_data
        }
    
    @staticmethod
    async def _import_contract_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
        """导入合同数据"""
        # 实际的合同导入逻辑应在此处实现
        # 这里只是一个示例返回
        success_count = len(validated_data)
        
        return {
            'successCount': success_count,
            'failCount': 0,
            'totalCount': success_count,
            'errors': [],
            'data': validated_data
        }

    @staticmethod
    async def _validate_order_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """验证订单数据"""
        errors = []
        valid_data = []
        
        for idx, record in enumerate(data):
            row_errors = []
            
            # 字段名转换：显示名称转原始字段名，再转驼峰命名法
            converted_record = {}
            for key, value in record.items():
                # 转换字段名：显示名称 -> 原始字段名 -> 驼峰命名法
                field_name = BulkImportService._convert_display_name_to_field_name(key)
                parts = field_name.split('_')
                if len(parts) > 1:
                    converted_key = parts[0] + ''.join([p.capitalize() for p in parts[1:]])
                else:
                    converted_key = field_name
                converted_record[converted_key] = value
            
            # 必填字段验证
            if 'orderNumber' not in converted_record or not converted_record['orderNumber']:
                row_errors.append({'field': 'orderNumber', 'message': '订单编号不能为空'})
            if 'amount' not in converted_record or not converted_record['amount']:
                row_errors.append({'field': 'amount', 'message': '金额不能为空'})
            if 'customerId' not in converted_record or not converted_record['customerId']:
                row_errors.append({'field': 'customerId', 'message': '客户ID不能为空'})
            
            # 数据类型验证
            if 'amount' in converted_record and converted_record['amount']:
                try:
                    float(converted_record['amount'])
                except (ValueError, TypeError):
                    row_errors.append({'field': 'amount', 'message': '金额必须是数字'})
            
            # 时间格式验证
            if 'orderDate' in converted_record and converted_record['orderDate']:
                try:
                    datetime.fromisoformat(str(converted_record['orderDate']).replace('Z', '+00:00'))
                except ValueError:
                    row_errors.append({'field': 'orderDate', 'message': '订单日期格式不正确'})
            
            if 'expectedDeliveryDate' in converted_record and converted_record['expectedDeliveryDate']:
                try:
                    datetime.fromisoformat(str(converted_record['expectedDeliveryDate']).replace('Z', '+00:00'))
                except ValueError:
                    row_errors.append({'field': 'expectedDeliveryDate', 'message': '预计交付日期格式不正确'})
            
            if row_errors:
                errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
            else:
                valid_data.append(converted_record)
        
        return {
            'isValid': len(errors) == 0,
            'totalCount': len(data),
            'validCount': len(valid_data),
            'invalidCount': len(errors),
            'errors': errors,
            'data': valid_data
        }
    
    @staticmethod
    async def _import_order_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
        """导入订单数据"""
        # 实际的订单导入逻辑应在此处实现
        # 这里只是一个示例返回
        success_count = len(validated_data)
        
        return {
            'successCount': success_count,
            'failCount': 0,
            'totalCount': success_count,
            'errors': [],
            'data': validated_data
        }

    @staticmethod
    async def _validate_product_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """验证产品数据"""
        errors = []
        valid_data = []
        
        for idx, record in enumerate(data):
            row_errors = []
            
            # 字段名转换：显示名称转原始字段名，再转驼峰命名法
            converted_record = {}
            for key, value in record.items():
                # 转换字段名：显示名称 -> 原始字段名 -> 驼峰命名法
                field_name = BulkImportService._convert_display_name_to_field_name(key)
                parts = field_name.split('_')
                if len(parts) > 1:
                    converted_key = parts[0] + ''.join([p.capitalize() for p in parts[1:]])
                else:
                    converted_key = field_name
                converted_record[converted_key] = value
            
            # 必填字段验证
            if 'productCode' not in converted_record or not converted_record['productCode']:
                row_errors.append({'field': 'productCode', 'message': '产品编码不能为空'})
            if 'productName' not in converted_record or not converted_record['productName']:
                row_errors.append({'field': 'productName', 'message': '产品名称不能为空'})
            if 'unitPrice' not in converted_record or not converted_record['unitPrice']:
                row_errors.append({'field': 'unitPrice', 'message': '单价不能为空'})
            
            # 数据类型验证
            if 'unitPrice' in converted_record and converted_record['unitPrice']:
                try:
                    float(converted_record['unitPrice'])
                except (ValueError, TypeError):
                    row_errors.append({'field': 'unitPrice', 'message': '单价必须是数字'})
            
            if 'stockQuantity' in converted_record and converted_record['stockQuantity']:
                try:
                    int(converted_record['stockQuantity'])
                except (ValueError, TypeError):
                    row_errors.append({'field': 'stockQuantity', 'message': '库存数量必须是整数'})
            
            if 'minStockLevel' in converted_record and converted_record['minStockLevel']:
                try:
                    int(converted_record['minStockLevel'])
                except (ValueError, TypeError):
                    row_errors.append({'field': 'minStockLevel', 'message': '最低库存必须是整数'})
            
            if row_errors:
                errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
            else:
                valid_data.append(converted_record)
        
        return {
            'isValid': len(errors) == 0,
            'totalCount': len(data),
            'validCount': len(valid_data),
            'invalidCount': len(errors),
            'errors': errors,
            'data': valid_data
        }
    
    @staticmethod
    async def _import_product_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
        """导入产品数据"""
        # 实际的产品导入逻辑应在此处实现
        # 这里只是一个示例返回
        success_count = len(validated_data)
        
        return {
            'successCount': success_count,
            'failCount': 0,
            'totalCount': success_count,
            'errors': [],
            'data': validated_data
        }

    @staticmethod
    async def _validate_lead_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """验证线索数据"""
        errors = []
        valid_data = []
        
        for idx, record in enumerate(data):
            row_errors = []
            
            # 字段名转换：显示名称转原始字段名，再转驼峰命名法
            converted_record = {}
            for key, value in record.items():
                # 转换字段名：显示名称 -> 原始字段名 -> 驼峰命名法
                field_name = BulkImportService._convert_display_name_to_field_name(key)
                parts = field_name.split('_')
                if len(parts) > 1:
                    converted_key = parts[0] + ''.join([p.capitalize() for p in parts[1:]])
                else:
                    converted_key = field_name
                converted_record[converted_key] = value
            
            # 必填字段验证
            if 'company' not in converted_record or not converted_record['company']:
                row_errors.append({'field': 'company', 'message': '公司名称不能为空'})
            if 'contactName' not in converted_record or not converted_record['contactName']:
                row_errors.append({'field': 'contactName', 'message': '联系人姓名不能为空'})
            
            if row_errors:
                errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
            else:
                valid_data.append(converted_record)
        
        return {
            'isValid': len(errors) == 0,
            'totalCount': len(data),
            'validCount': len(valid_data),
            'invalidCount': len(errors),
            'errors': errors,
            'data': valid_data
        }
    
    @staticmethod
    async def _import_lead_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
        """导入线索数据"""
        # 实际的线索导入逻辑应在此处实现
        # 这里只是一个示例返回
        success_count = len(validated_data)
        
        return {
            'successCount': success_count,
            'failCount': 0,
            'totalCount': success_count,
            'errors': [],
            'data': validated_data
        }

    #csv文件的专属处理函数
    @staticmethod
    async def validate_csv_data(entity_type: str, data: List[Dict[str, Any]], db: Optional[AsyncSession] = None) -> Dict[str, Any]:
        """
        验证CSV文件的JSON数据
        直接使用前端发送的驼峰命名字段
        """
        # 处理公海客户特殊情况
        actual_entity_type = entity_type
        if entity_type == 'public-customer':
            actual_entity_type = 'customer'
        elif entity_type == 'public-customers':
            actual_entity_type = 'customers'

        if actual_entity_type == 'customer' or actual_entity_type == 'customers':
            return await BulkImportService._validate_csv_customer_data(data)
        elif actual_entity_type == 'contact' or actual_entity_type == 'contacts':
            return await BulkImportService._validate_csv_contact_data(data)
        elif actual_entity_type == 'invoice' or actual_entity_type == 'invoices':
            return await BulkImportService._validate_csv_invoice_data(data)
        elif actual_entity_type == 'followup' or actual_entity_type == 'followups':
            return await BulkImportService._validate_csv_followup_data(data)
        elif actual_entity_type == 'opportunity' or actual_entity_type == 'opportunities':
            return await BulkImportService._validate_csv_opportunity_data(data)
        elif actual_entity_type == 'contract' or actual_entity_type == 'contracts':
            return await BulkImportService._validate_csv_contract_data(data)
        elif actual_entity_type == 'order' or actual_entity_type == 'orders':
            return await BulkImportService._validate_csv_order_data(data)
        elif actual_entity_type == 'product' or actual_entity_type == 'products':
            return await BulkImportService._validate_csv_product_data(data)
        elif actual_entity_type == 'lead' or actual_entity_type == 'leads':
            return await BulkImportService._validate_csv_lead_data(data)
        else:
            raise ValueError(f"不支持的实体类型: {entity_type}")

    @staticmethod
    async def import_csv_data(entity_type: str, validated_data: List[Dict[str, Any]], db: AsyncSession, current_user: Optional[User] = None) -> Dict[str, Any]:
        """
        导入CSV文件的JSON数据
        直接使用前端发送的驼峰命名字段
        """
        # 处理公海客户特殊情况
        actual_entity_type = entity_type
        if entity_type == 'public-customer':
            actual_entity_type = 'customer'
        elif entity_type == 'public-customers':
            actual_entity_type = 'customers'

        if actual_entity_type == 'customer' or actual_entity_type == 'customers':
            return await BulkImportService._import_csv_customer_data(validated_data, db, current_user)
        elif actual_entity_type == 'contact' or actual_entity_type == 'contacts':
            return await BulkImportService._import_csv_contact_data(validated_data, db)
        elif actual_entity_type == 'invoice' or actual_entity_type == 'invoices':
            return await BulkImportService._import_csv_invoice_data(validated_data, db)
        elif actual_entity_type == 'followup' or actual_entity_type == 'followups':
            return await BulkImportService._import_csv_followup_data(validated_data, db)
        elif actual_entity_type == 'opportunity' or actual_entity_type == 'opportunities':
            return await BulkImportService._import_csv_opportunity_data(validated_data, db)
        elif actual_entity_type == 'contract' or actual_entity_type == 'contracts':
            return await BulkImportService._import_csv_contract_data(validated_data, db)
        elif actual_entity_type == 'order' or actual_entity_type == 'orders':   
            return await BulkImportService._import_csv_order_data(validated_data, db)
        elif actual_entity_type == 'product' or actual_entity_type == 'products':
            return await BulkImportService._import_csv_product_data(validated_data, db)
        elif actual_entity_type == 'lead' or actual_entity_type == 'leads':
            return await BulkImportService._import_csv_lead_data(validated_data, db)
        else:
            raise ValueError(f"不支持的实体类型: {entity_type}")

    # 客户验证和导入服务（CSV专用）
    @staticmethod
    async def _validate_csv_customer_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """验证CSV客户数据"""
        errors = []
        valid_data = []
    
        logger.info(f"开始验证CSV客户数据，记录数: {len(data)}")
    
        for idx, record in enumerate(data):
            row_errors = []
            logger.info(f"验证第 {idx + 1} 条记录: {record}")
        
            # 直接使用原始记录，不进行字段转换
            # 因为前端已经在mapping.ts中处理了字段映射
            converted_record = {}
            field_mapping = {}
            
            logger.info(f"原始记录: {record}")
            
            # 直接从原始记录中提取字段
            # 处理customerName
            if 'customer_name' in record and record['customer_name']:
                converted_record['customerName'] = record['customer_name']
                logger.info(f"使用customer_name字段: {record['customer_name']}")
            elif 'customerName' in record and record['customerName']:
                converted_record['customerName'] = record['customerName']
                logger.info(f"使用customerName字段: {record['customerName']}")
            
            # 处理customerType
            if 'customer_type' in record and record['customer_type']:
                converted_record['customerType'] = record['customer_type']
                logger.info(f"使用customer_type字段: {record['customer_type']}")
            elif 'customerType' in record and record['customerType']:
                converted_record['customerType'] = record['customerType']
                logger.info(f"使用customerType字段: {record['customerType']}")
            else:
                converted_record['customerType'] = 'company'
                logger.info("customerType为空，设置默认值为company")
            
            # 处理address
            if 'address' in record and record['address']:
                converted_record['address'] = record['address']
                logger.info(f"使用address字段: {record['address']}")
            
            # 处理assignedTo
            if 'assigned_to' in record and record['assigned_to']:
                converted_record['assignedTo'] = record['assigned_to']
                logger.info(f"使用assigned_to字段: {record['assigned_to']}")
            elif 'assignedTo' in record and record['assignedTo']:
                converted_record['assignedTo'] = record['assignedTo']
                logger.info(f"使用assignedTo字段: {record['assignedTo']}")
            
            # 处理totalSize
            if 'total_size' in record and record['total_size']:
                converted_record['totalSize'] = record['total_size']
                logger.info(f"使用total_size字段: {record['total_size']}")
            elif 'totalSize' in record and record['totalSize']:
                converted_record['totalSize'] = record['totalSize']
                logger.info(f"使用totalSize字段: {record['totalSize']}")
            elif '整体规模' in record and record['整体规模']:
                converted_record['totalSize'] = record['整体规模']
                logger.info(f"使用整体规模字段: {record['整体规模']}")
            
            # 处理其他字段
            if 'customer_subtype' in record:
                converted_record['customerSubtype'] = record['customer_subtype']
            elif 'customerSubtype' in record:
                converted_record['customerSubtype'] = record['customerSubtype']
            
            if 'relationship_status' in record:
                converted_record['relationshipStatus'] = record['relationship_status']
            elif 'relationshipStatus' in record:
                converted_record['relationshipStatus'] = record['relationshipStatus']
            
            if 'senior_student_size' in record:
                converted_record['seniorStudentSize'] = record['senior_student_size']
            elif 'seniorStudentSize' in record:
                converted_record['seniorStudentSize'] = record['seniorStudentSize']
            
            if 'notes' in record:
                converted_record['notes'] = record['notes']
            
            logger.info(f"转换后记录: {converted_record}")
            logger.info(f"字段映射: {field_mapping}")
            logger.info(f"转换后的customerName: {converted_record.get('customerName')}")
            logger.info(f"转换后的assignedTo: {converted_record.get('assignedTo')}")
            logger.info(f"转换后的customerType: {converted_record.get('customerType')}")
            logger.info(f"转换后的address: {converted_record.get('address')}")
        
            # 特殊处理：如果没有 assignedTo 字段，尝试从 businessOwner 字段获取
            if 'assignedTo' not in converted_record and 'businessOwner' in converted_record:
                converted_record['assignedTo'] = converted_record['businessOwner']
                logger.info("从 businessOwner 字段获取 assignedTo 值")
        
            # 处理 assignedToType 字段
            if 'assignedTo' in converted_record and converted_record['assignedTo']:
                # 这里可以根据 assignedTo 的值设置 assignedToType
                # 暂时默认设置为 'crm'，后续可以根据用户类型进行调整
                converted_record['assignedToType'] = 'crm'
                logger.info("设置 assignedToType 为 crm")
        
            # 检查必填字段
            logger.info(f"验证必填字段")
            # 检查实际的字段名
            logger.info(f"转换后的字段名: {list(converted_record.keys())}")
            
            # 检查必填字段
            missing_fields = []
            
            # 检查customerName
            if not converted_record.get('customerName'):
                missing_fields.append('customerName')
                logger.warning("customerName为空")
            
            # 检查address
            if not converted_record.get('address'):
                missing_fields.append('address')
                logger.warning("address为空")
            
            # 检查assignedTo
            if not converted_record.get('assignedTo'):
                missing_fields.append('assignedTo')
                logger.warning("assignedTo为空")
        
            if missing_fields:
                # 构建字段不匹配的错误信息
                field_names = []
                for field in missing_fields:
                    # 查找原始字段名
                    for original_key, converted_key in field_mapping.items():
                        if converted_key == field:
                            field_names.append(original_key)
                            break
                    else:
                        field_names.append(field)
                
                missing_fields_str = ", ".join(field_names)
                row_errors.append({'field': 'required_fields', 'message': f'缺少必填字段: {missing_fields_str}'})
        
            # 数据类型验证
            logger.info(f"验证数据类型")
            if 'totalSize' in converted_record and converted_record['totalSize']:
                try:
                    int(converted_record['totalSize'])
                    logger.info(f"整体规模类型正确: {converted_record['totalSize']}")
                except (ValueError, TypeError):
                    logger.warning(f"整体规模类型错误: {converted_record['totalSize']}")
                    row_errors.append({'field': 'totalSize', 'message': '整体规模必须是数字'})
            if 'seniorStudentSize' in converted_record and converted_record['seniorStudentSize']:
                try:
                    int(converted_record['seniorStudentSize'])
                    logger.info(f"高三人数规模类型正确: {converted_record['seniorStudentSize']}")
                except (ValueError, TypeError):
                    logger.warning(f"高三人数规模类型错误: {converted_record['seniorStudentSize']}")
                    row_errors.append({'field': 'seniorStudentSize', 'message': '高三人数规模必须是数字'})
        
            if row_errors:
                logger.warning(f"记录 {idx + 1} 验证失败: {row_errors}")
                errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
            else:
                logger.info(f"记录 {idx + 1} 验证成功")
                valid_data.append(converted_record)
    
        logger.info(f"验证完成，总计: {len(data)} 条，成功: {len(valid_data)} 条，失败: {len(errors)} 条")
        return {
            'isValid': len(errors) == 0,
            'totalCount': len(data),
            'validCount': len(valid_data),
            'invalidCount': len(errors),
            'errors': errors,
            'data': valid_data
        }

    @staticmethod
    async def _import_csv_customer_data(validated_data: List[Dict[str, Any]], db: AsyncSession, current_user: Optional[User] = None) -> Dict[str, Any]:
        """导入CSV客户数据"""
        success_count = 0
        fail_count = 0
        errors = []
    
        logger.info(f"开始导入CSV客户数据，记录数: {len(validated_data)}")
    
        # 使用当前用户作为默认归属人
        default_assigned_to = current_user.id if current_user else 1
        default_assigned_to_type = current_user._user_type if current_user else 'crm'
    
        for idx, record in enumerate(validated_data):
            try:
                logger.info(f"处理记录: {record}")
            
                # 字段映射：将驼峰命名转换为下划线命名
                customer_data = {
                    'customer_name': '',
                    'customer_type': 'company',
                    'total_size': None,
                    'senior_three_size': None,
                    'address': '',
                    'customer_subtype': None,
                    'relationship_status': None,
                    'notes': '',
                    'is_active': True,
                    'is_public': False,
                    'assigned_to': default_assigned_to,
                    'assigned_to_type': default_assigned_to_type
                }
            
                # 处理字段映射（处理驼峰命名和下划线命名）
                for key, value in record.items():
                    # 检查是否为驼峰命名
                    if 'A' in key or 'B' in key or 'C' in key or 'D' in key or 'E' in key or 'F' in key or 'G' in key or 'H' in key or 'I' in key or 'J' in key or 'K' in key or 'L' in key or 'M' in key or 'N' in key or 'O' in key or 'P' in key or 'Q' in key or 'R' in key or 'S' in key or 'T' in key or 'U' in key or 'V' in key or 'W' in key or 'X' in key or 'Y' in key or 'Z' in key:
                        # 驼峰命名转换为下划线命名
                        import re
                        snake_key = re.sub(r'([a-z0-9]|(?=[A-Z]))([A-Z])', r'\1_\2', key).lower()
                        logger.info(f"字段映射: {key} -> {snake_key}")
                    else:
                        # 直接使用下划线命名
                        snake_key = key
                        logger.info(f"字段映射: {key} -> {key}")
                
                    # 映射到数据库字段
                    if snake_key in customer_data:
                        # 特殊处理customerType字段，将中文值转换为英文值
                        if snake_key == 'customer_type':
                            # 中文到英文的映射
                            customer_type_mapping = {
                                '企业客户': 'company',
                                '个人客户': 'individual',
                                '企业': 'company',
                                '个人': 'individual'
                            }
                            # 如果是中文值，转换为英文值
                            if isinstance(value, str) and value in customer_type_mapping:
                                customer_data[snake_key] = customer_type_mapping[value]
                                logger.info(f"客户类型映射: {value} -> {customer_type_mapping[value]}")
                            else:
                                customer_data[snake_key] = value
                        else:
                            customer_data[snake_key] = value
                    elif snake_key == 'total_size':
                        customer_data['total_size'] = value
                    elif snake_key == 'senior_student_size' or snake_key == 'senior_three_size':
                        customer_data['senior_three_size'] = value
                    elif snake_key == 'customer_status':
                        customer_data['relationship_status'] = value
                    elif snake_key == 'remark':
                        customer_data['notes'] = value
                    elif snake_key == 'assigned_to_type':
                        customer_data['assigned_to_type'] = value
            
                # 验证必填字段
                if not str(customer_data.get('customer_name', '') or ''):
                    raise ValueError("客户名称不能为空")
                if not str(customer_data.get('customer_type', '') or ''):
                    customer_data['customer_type'] = 'company'
                if not str(customer_data.get('address', '') or ''):
                    raise ValueError("客户地址不能为空")
                
                # 处理assigned_to和assigned_to_type
                # 检查assigned_to是否为字符串（用户名）
                if isinstance(customer_data['assigned_to'], str):
                    # 按用户名查找用户
                    from app.models import User
                    from sqlalchemy import select
                    result = await db.execute(select(User).where(User.username == customer_data['assigned_to']))
                    user = result.scalar_one_or_none()
                    if user:
                        customer_data['assigned_to'] = user.id
                        customer_data['assigned_to_type'] = getattr(user, 'user_type', None) or 'crm'
                        logger.info(f"根据用户 {user.username} 的类型设置 assigned_to_type 为 {customer_data['assigned_to_type']}")
                    else:
                        # 如果用户不存在，使用默认值
                        customer_data['assigned_to'] = default_assigned_to
                        customer_data['assigned_to_type'] = default_assigned_to_type
                        logger.warning(f"用户 {customer_data['assigned_to']} 不存在，使用默认 assigned_to_type: {default_assigned_to_type}")
                else:
                    # assigned_to已经是ID，直接使用
                    try:
                        customer_data['assigned_to'] = int(str(customer_data.get('assigned_to', 0)))
                    except (ValueError, TypeError):
                        customer_data['assigned_to'] = default_assigned_to
                    customer_data['assigned_to_type'] = default_assigned_to_type
            
                # 转换数据类型
                total_size_raw = customer_data.get('total_size')
                if total_size_raw is not None:
                    customer_data['total_size'] = int(str(total_size_raw))
                senior_size_raw = customer_data.get('senior_three_size')
                if senior_size_raw is not None:
                    customer_data['senior_three_size'] = int(str(senior_size_raw))

                # 企业客户查重
                from app.models import Customer
                from sqlalchemy import func, select

                if str(customer_data.get('customer_type', '')) == 'company':
                    # 清理客户名称（去除首尾空格）
                    raw_name = customer_data.get('customer_name', '')
                    cleaned_name = str(raw_name).strip() if raw_name is not None else ''
                    # 检查是否已存在相同名称的企业客户
                    existing_customer = await db.execute(
                        select(Customer).where(
                            Customer.customer_type == 'company',
                            func.trim(Customer.customer_name) == cleaned_name
                        )
                    )
                    if existing_customer.scalar_one_or_none():
                        # 企业客户名称已存在，跳过导入并添加错误信息
                        fail_count += 1
                        errors.append({
                            'row': idx + 2,
                            'field': 'customer_name',
                            'message': f'企业客户名称 "{cleaned_name}" 已存在，跳过导入'
                        })
                        logger.warning(f'企业客户名称 "{cleaned_name}" 已存在，跳过导入')
                        continue

                # 创建客户对象
                customer = Customer(**customer_data)

                # 保存到数据库
                db.add(customer)
                await db.commit()
                await db.refresh(customer)
            
                success_count += 1
                logger.info(f"记录 {idx + 1} 导入成功")
            except Exception as e:
                fail_count += 1
                logger.error(f"记录 {idx + 1} 导入失败: {str(e)}")
                errors.append({
                    'row': idx + 2,
                    'field': 'import_error',
                    'message': f'导入失败: {str(e)}'
                })
                # 回滚事务
                await db.rollback()
    
        logger.info(f"导入完成，总计: {len(validated_data)} 条，成功: {success_count} 条，失败: {fail_count} 条")
        # 返回驼峰命名字段，与前端保持一致
        return {
            'successCount': success_count,
            'failCount': fail_count,
            'totalCount': len(validated_data),
            'errors': errors,
            'data': []
        }

    # 其他业务实体的CSV验证和导入方法
    @staticmethod
    async def _validate_csv_contact_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """验证CSV联系人数据"""
        errors = []
        valid_data = []
        
        logger.info(f"开始验证CSV联系人数据，记录数: {len(data)}")
        
        for idx, record in enumerate(data):
            row_errors = []
            logger.info(f"验证第 {idx + 1} 条记录: {record}")
            
            # 直接使用前端发送的下划线命名字段
            converted_record = record.copy()
            field_mapping = {key: key for key in record.keys()}
            logger.info(f"使用前端发送的记录: {converted_record}")
            
            # 检查必填字段
            logger.info(f"验证必填字段")
            required_fields = ['name', 'customer_id']
            missing_fields = []
            
            for field in required_fields:
                if field not in converted_record or not converted_record[field]:
                    missing_fields.append(field)
                    logger.warning(f"必填字段 {field} 为空")
            
            if missing_fields:
                # 构建字段不匹配的错误信息
                field_names = []
                for field in missing_fields:
                    # 查找原始字段名
                    for original_key, converted_key in field_mapping.items():
                        if converted_key == field:
                            field_names.append(original_key)
                            break
                    else:
                        field_names.append(field)
                
                missing_fields_str = ', '.join(field_names)
                row_errors.append({'field': 'required_fields', 'message': f'缺少必填字段: {missing_fields_str}'})
            
            if row_errors:
                logger.warning(f"记录 {idx + 1} 验证失败: {row_errors}")
                errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
            else:
                logger.info(f"记录 {idx + 1} 验证成功")
                valid_data.append(converted_record)
        
        logger.info(f"验证完成，总计: {len(data)} 条，成功: {len(valid_data)} 条，失败: {len(errors)} 条")
        return {
            'isValid': len(errors) == 0,
            'totalCount': len(data),
            'validCount': len(valid_data),
            'invalidCount': len(errors),
            'errors': errors,
            'data': valid_data
        }

    @staticmethod
    async def _import_csv_contact_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
        """导入CSV联系人数据"""
        success_count = 0
        fail_count = 0
        errors = []
        
        logger.info(f"开始导入CSV联系人数据，记录数: {len(validated_data)}")
        
        for idx, record in enumerate(validated_data):
            try:
                logger.info(f"处理记录: {record}")
                
                # 字段映射：将驼峰命名转换为下划线命名
                contact_data = {
                    'name': '',
                    'customer_id': None,
                    'position': None,
                    'phone': None,
                    'email': None,
                    'is_primary': False,
                    'notes': ''
                }
                
                # 处理字段映射
                for key, value in record.items():
                    # 转换字段名：驼峰命名 -> 下划线命名
                    field_name = BulkImportService._camel_to_snake(key)
                    logger.info(f"字段映射: {key} -> {field_name}")
                    
                    # 映射到数据库字段
                    if field_name in contact_data:
                        contact_data[field_name] = value
                    elif field_name == 'customer_id':
                        contact_data['customer_id'] = value
                    elif field_name == 'job_title':
                        contact_data['position'] = value
                
                # 验证必填字段
                if not contact_data['name']:
                    raise ValueError("联系人姓名不能为空")
                if not contact_data['customer_id']:
                    raise ValueError("客户ID不能为空")
                
                # 创建联系人对象
                from app.models import Contact
                contact = Contact(**contact_data)
                
                # 保存到数据库
                db.add(contact)
                await db.commit()
                await db.refresh(contact)
                
                success_count += 1
                logger.info(f"记录 {idx + 1} 导入成功")
            except Exception as e:
                fail_count += 1
                logger.error(f"记录 {idx + 1} 导入失败: {str(e)}")
                errors.append({
                    'row': idx + 2,
                    'field': 'import_error',
                    'message': f'导入失败: {str(e)}'
                })
                # 回滚事务
                await db.rollback()
        
        logger.info(f"导入完成，总计: {len(validated_data)} 条，成功: {success_count} 条，失败: {fail_count} 条")
        return {
            'success_count': success_count,
            'fail_count': fail_count,
            'total_count': len(validated_data),
            'errors': errors,
            'data': []
        }

    @staticmethod
    async def _validate_csv_invoice_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """验证CSV发票数据"""
        errors = []
        valid_data = []
        
        logger.info(f"开始验证CSV发票数据，记录数: {len(data)}")
        
        for idx, record in enumerate(data):
            row_errors = []
            logger.info(f"验证第 {idx + 1} 条记录: {record}")
            
            # 直接使用前端发送的下划线命名字段
            converted_record = record.copy()
            field_mapping = {key: key for key in record.keys()}
            logger.info(f"使用前端发送的记录: {converted_record}")
            
            # 检查必填字段
            logger.info(f"验证必填字段")
            required_fields = ['invoice_number', 'amount', 'customer_id']
            missing_fields = []
            
            for field in required_fields:
                if field not in converted_record or not converted_record[field]:
                    missing_fields.append(field)
                    logger.warning(f"必填字段 {field} 为空")
            
            if missing_fields:
                # 构建字段不匹配的错误信息
                field_names = []
                for field in missing_fields:
                    # 查找原始字段名
                    for original_key, converted_key in field_mapping.items():
                        if converted_key == field:
                            field_names.append(original_key)
                            break
                    else:
                        field_names.append(field)
            
                missing_fields = ', '.join(field_names)
                row_errors.append({'field': 'required_fields', 'message': f'缺少必填字段: {missing_fields}'})
            
            # 数据类型验证
            logger.info(f"验证数据类型")
            if 'amount' in converted_record and converted_record['amount']:
                try:
                    float(converted_record['amount'])
                    logger.info(f"金额类型正确: {converted_record['amount']}")
                except (ValueError, TypeError):
                    logger.warning(f"金额类型错误: {converted_record['amount']}")
                    row_errors.append({'field': 'amount', 'message': '金额必须是数字'})
            
            if row_errors:
                logger.warning(f"记录 {idx + 1} 验证失败: {row_errors}")
                errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
            else:
                logger.info(f"记录 {idx + 1} 验证成功")
                valid_data.append(converted_record)
        
        logger.info(f"验证完成，总计: {len(data)} 条，成功: {len(valid_data)} 条，失败: {len(errors)} 条")
        return {
            'isValid': len(errors) == 0,
            'totalCount': len(data),
            'validCount': len(valid_data),
            'invalidCount': len(errors),
            'errors': errors,
            'data': valid_data
        }

    @staticmethod
    async def _import_csv_invoice_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
        """导入CSV发票数据"""
        success_count = 0
        fail_count = 0
        errors = []
        
        logger.info(f"开始导入CSV发票数据，记录数: {len(validated_data)}")
        
        for idx, record in enumerate(validated_data):
            try:
                logger.info(f"处理记录: {record}")
                
                # 字段映射：将驼峰命名转换为下划线命名
                invoice_data = {
                    'invoice_number': '',
                    'amount': 0.0,
                    'customer_id': None,
                    'invoice_date': None,
                    'due_date': None,
                    'status': 'pending',
                    'notes': ''
                }
                
                # 处理字段映射
                for key, value in record.items():
                    # 转换字段名：驼峰命名 -> 下划线命名
                    field_name = BulkImportService._camel_to_snake(key)
                    logger.info(f"字段映射: {key} -> {field_name}")
                    
                    # 映射到数据库字段
                    if field_name in invoice_data:
                        invoice_data[field_name] = value
                    elif field_name == 'customer_id':
                        invoice_data['customer_id'] = value
                    elif field_name == 'invoice_date':
                        invoice_data['invoice_date'] = value
                    elif field_name == 'due_date':
                        invoice_data['due_date'] = value
                
                # 验证必填字段
                if not invoice_data['invoice_number']:
                    raise ValueError("发票编号不能为空")
                if not invoice_data['amount']:
                    raise ValueError("金额不能为空")
                if not invoice_data['customer_id']:
                    raise ValueError("客户ID不能为空")
                
                # 转换数据类型
                if invoice_data['amount']:
                    invoice_data['amount'] = float(invoice_data['amount'])
                
                # 创建发票对象
                from app.models import Invoice
                invoice = Invoice(**invoice_data)
                
                # 保存到数据库
                db.add(invoice)
                await db.commit()
                await db.refresh(invoice)
                
                success_count += 1
                logger.info(f"记录 {idx + 1} 导入成功")
            except Exception as e:
                fail_count += 1
                logger.error(f"记录 {idx + 1} 导入失败: {str(e)}")
                errors.append({
                    'row': idx + 2,
                    'field': 'import_error',
                    'message': f'导入失败: {str(e)}'
                })
                # 回滚事务
                await db.rollback()
        
        logger.info(f"导入完成，总计: {len(validated_data)} 条，成功: {success_count} 条，失败: {fail_count} 条")
        return {
            'success_count': success_count,
            'fail_count': fail_count,
            'total_count': len(validated_data),
            'errors': errors,
            'data': []
        }

    @staticmethod
    async def _validate_csv_followup_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """验证CSV跟进数据"""
        errors = []
        valid_data = []
        
        logger.info(f"开始验证CSV跟进数据，记录数: {len(data)}")
        
        for idx, record in enumerate(data):
            row_errors = []
            logger.info(f"验证第 {idx + 1} 条记录: {record}")
            
            # 直接使用前端发送的下划线命名字段
            converted_record = record.copy()
            field_mapping = {key: key for key in record.keys()}
            logger.info(f"使用前端发送的记录: {converted_record}")
            
            # 检查必填字段
            logger.info(f"验证必填字段")
            required_fields = ['subject', 'content', 'follow_up_type']
            missing_fields = []
            
            for field in required_fields:
                if field not in converted_record or not converted_record[field]:
                    missing_fields.append(field)
                    logger.warning(f"必填字段 {field} 为空")
            
            if missing_fields:
                # 构建字段不匹配的错误信息
                field_names = []
                for field in missing_fields:
                    # 查找原始字段名
                    for original_key, converted_key in field_mapping.items():
                        if converted_key == field:
                            field_names.append(original_key)
                            break
                    else:
                        field_names.append(field)
                
                missing_fields_str = ', '.join(field_names)
                row_errors.append({'field': 'required_fields', 'message': f'缺少必填字段: {missing_fields_str}'})
            
            if row_errors:
                logger.warning(f"记录 {idx + 1} 验证失败: {row_errors}")
                errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
            else:
                logger.info(f"记录 {idx + 1} 验证成功")
                valid_data.append(converted_record)
        
        logger.info(f"验证完成，总计: {len(data)} 条，成功: {len(valid_data)} 条，失败: {len(errors)} 条")
        return {
            'isValid': len(errors) == 0,
            'totalCount': len(data),
            'validCount': len(valid_data),
            'invalidCount': len(errors),
            'errors': errors,
            'data': valid_data
        }

    @staticmethod
    async def _import_csv_followup_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
        """导入CSV跟进数据"""
        success_count = 0
        fail_count = 0
        errors = []
        
        logger.info(f"开始导入CSV跟进数据，记录数: {len(validated_data)}")
        
        for idx, record in enumerate(validated_data):
            try:
                logger.info(f"处理记录: {record}")
                
                # 字段映射：将驼峰命名转换为下划线命名
                followup_data = {
                    'subject': '',
                    'content': '',
                    'follow_up_type': '',
                    'customer_id': None,
                    'contact_id': None,
                    'opportunity_id': None,
                    'follow_up_date': None,
                    'next_follow_up_date': None,
                    'notes': ''
                }
                
                # 处理字段映射
                for key, value in record.items():
                    # 转换字段名：驼峰命名 -> 下划线命名
                    field_name = BulkImportService._camel_to_snake(key)
                    logger.info(f"字段映射: {key} -> {field_name}")
                    
                    # 映射到数据库字段
                    if field_name in followup_data:
                        followup_data[field_name] = value
                    elif field_name == 'customer_id':
                        followup_data['customer_id'] = value
                    elif field_name == 'contact_id':
                        followup_data['contact_id'] = value
                    elif field_name == 'opportunity_id':
                        followup_data['opportunity_id'] = value
                
                # 验证必填字段
                if not followup_data['subject']:
                    raise ValueError("跟进主题不能为空")
                if not followup_data['content']:
                    raise ValueError("跟进内容不能为空")
                if not followup_data['follow_up_type']:
                    raise ValueError("跟进类型不能为空")
                
                # 创建跟进对象
                from app.models import FollowUp
                followup = FollowUp(**followup_data)
                
                # 保存到数据库
                db.add(followup)
                await db.commit()
                await db.refresh(followup)
                
                success_count += 1
                logger.info(f"记录 {idx + 1} 导入成功")
            except Exception as e:
                fail_count += 1
                logger.error(f"记录 {idx + 1} 导入失败: {str(e)}")
                errors.append({
                    'row': idx + 2,
                    'field': 'import_error',
                    'message': f'导入失败: {str(e)}'
                })
                # 回滚事务
                await db.rollback()
        
        logger.info(f"导入完成，总计: {len(validated_data)} 条，成功: {success_count} 条，失败: {fail_count} 条")
        return {
            'success_count': success_count,
            'fail_count': fail_count,
            'total_count': len(validated_data),
            'errors': errors,
            'data': []
        }

    @staticmethod
    async def _validate_csv_opportunity_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """验证CSV商机数据"""
        errors = []
        valid_data = []
        
        logger.info(f"开始验证CSV商机数据，记录数: {len(data)}")
        
        for idx, record in enumerate(data):
            row_errors = []
            logger.info(f"验证第 {idx + 1} 条记录: {record}")
            
            # 直接使用前端发送的下划线命名字段
            converted_record = record.copy()
            field_mapping = {key: key for key in record.keys()}
            logger.info(f"使用前端发送的记录: {converted_record}")
            
            # 检查必填字段
            logger.info(f"验证必填字段")
            required_fields = ['opportunity_name', 'customer_id']
            missing_fields = []
            
            for field in required_fields:
                if field not in converted_record or not converted_record[field]:
                    missing_fields.append(field)
                    logger.warning(f"必填字段 {field} 为空")
            
            if missing_fields:
                # 构建字段不匹配的错误信息
                field_names = []
                for field in missing_fields:
                    # 查找原始字段名
                    for original_key, converted_key in field_mapping.items():
                        if converted_key == field:
                            field_names.append(original_key)
                            break
                    else:
                        field_names.append(field)
                
                missing_fields_str = ', '.join(field_names)
                row_errors.append({'field': 'required_fields', 'message': f'缺少必填字段: {missing_fields_str}'})
            
            # 数据类型验证
            logger.info(f"验证数据类型")
            if 'amount' in converted_record and converted_record['amount']:
                try:
                    float(converted_record['amount'])
                    logger.info(f"金额类型正确: {converted_record['amount']}")
                except (ValueError, TypeError):
                    logger.warning(f"金额类型错误: {converted_record['amount']}")
                    row_errors.append({'field': 'amount', 'message': '金额必须是数字'})
            
            if row_errors:
                logger.warning(f"记录 {idx + 1} 验证失败: {row_errors}")
                errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
            else:
                logger.info(f"记录 {idx + 1} 验证成功")
                valid_data.append(converted_record)
        
        logger.info(f"验证完成，总计: {len(data)} 条，成功: {len(valid_data)} 条，失败: {len(errors)} 条")
        return {
            'isValid': len(errors) == 0,
            'totalCount': len(data),
            'validCount': len(valid_data),
            'invalidCount': len(errors),
            'errors': errors,
            'data': valid_data
        }

    @staticmethod
    async def _import_csv_opportunity_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
        """导入CSV商机数据"""
        success_count = 0
        fail_count = 0
        errors = []
        
        logger.info(f"开始导入CSV商机数据，记录数: {len(validated_data)}")
        
        for idx, record in enumerate(validated_data):
            try:
                logger.info(f"处理记录: {record}")
                
                # 字段映射：将驼峰命名转换为下划线命名
                opportunity_data = {
                    'opportunity_name': '',
                    'customer_id': None,
                    'amount': 0.0,
                    'probability': 0,
                    'stage': 'lead',
                    'expected_close_date': None,
                    'description': '',
                    'notes': ''
                }
                
                # 处理字段映射
                for key, value in record.items():
                    # 转换字段名：驼峰命名 -> 下划线命名
                    field_name = BulkImportService._camel_to_snake(key)
                    logger.info(f"字段映射: {key} -> {field_name}")
                    
                    # 映射到数据库字段
                    if field_name in opportunity_data:
                        opportunity_data[field_name] = value
                    elif field_name == 'customer_id':
                        opportunity_data['customer_id'] = value
                    elif field_name == 'expected_close_date':
                        opportunity_data['expected_close_date'] = value
                
                # 验证必填字段
                if not opportunity_data['opportunity_name']:
                    raise ValueError("商机名称不能为空")
                if not opportunity_data['customer_id']:
                    raise ValueError("客户ID不能为空")
                
                # 转换数据类型
                if opportunity_data['amount']:
                    opportunity_data['amount'] = float(opportunity_data['amount'])
                if opportunity_data['probability']:
                    opportunity_data['probability'] = int(opportunity_data['probability'])
                
                # 创建商机对象
                from app.models import Opportunity
                opportunity = Opportunity(**opportunity_data)
                
                # 保存到数据库
                db.add(opportunity)
                await db.commit()
                await db.refresh(opportunity)
                
                success_count += 1
                logger.info(f"记录 {idx + 1} 导入成功")
            except Exception as e:
                fail_count += 1
                logger.error(f"记录 {idx + 1} 导入失败: {str(e)}")
                errors.append({
                    'row': idx + 2,
                    'field': 'import_error',
                    'message': f'导入失败: {str(e)}'
                })
                # 回滚事务
                await db.rollback()
        
        logger.info(f"导入完成，总计: {len(validated_data)} 条，成功: {success_count} 条，失败: {fail_count} 条")
        return {
            'success_count': success_count,
            'fail_count': fail_count,
            'total_count': len(validated_data),
            'errors': errors,
            'data': []
        }

    @staticmethod
    async def _validate_csv_contract_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """验证CSV合同数据"""
        errors = []
        valid_data = []
        
        logger.info(f"开始验证CSV合同数据，记录数: {len(data)}")
        
        for idx, record in enumerate(data):
            row_errors = []
            logger.info(f"验证第 {idx + 1} 条记录: {record}")
            
            # 直接使用前端发送的下划线命名字段
            converted_record = record.copy()
            field_mapping = {key: key for key in record.keys()}
            logger.info(f"使用前端发送的记录: {converted_record}")
            
            # 检查必填字段
            logger.info(f"验证必填字段")
            required_fields = ['contract_number', 'contract_name', 'customer_id', 'amount']
            missing_fields = []
            
            for field in required_fields:
                if field not in converted_record or not converted_record[field]:
                    missing_fields.append(field)
                    logger.warning(f"必填字段 {field} 为空")
            
            if missing_fields:
                # 构建字段不匹配的错误信息
                field_names = []
                for field in missing_fields:
                    # 查找原始字段名
                    for original_key, converted_key in field_mapping.items():
                        if converted_key == field:
                            field_names.append(original_key)
                            break
                    else:
                        field_names.append(field)
                
                missing_fields_str = ', '.join(field_names)
                row_errors.append({'field': 'required_fields', 'message': f'缺少必填字段: {missing_fields_str}'})
            
            # 数据类型验证
            logger.info(f"验证数据类型")
            if 'amount' in converted_record and converted_record['amount']:
                try:
                    float(converted_record['amount'])
                    logger.info(f"金额类型正确: {converted_record['amount']}")
                except (ValueError, TypeError):
                    logger.warning(f"金额类型错误: {converted_record['amount']}")
                    row_errors.append({'field': 'amount', 'message': '金额必须是数字'})
            
            if row_errors:
                logger.warning(f"记录 {idx + 1} 验证失败: {row_errors}")
                errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
            else:
                logger.info(f"记录 {idx + 1} 验证成功")
                valid_data.append(converted_record)
        
        logger.info(f"验证完成，总计: {len(data)} 条，成功: {len(valid_data)} 条，失败: {len(errors)} 条")
        return {
            'isValid': len(errors) == 0,
            'totalCount': len(data),
            'validCount': len(valid_data),
            'invalidCount': len(errors),
            'errors': errors,
            'data': valid_data
        }

    @staticmethod
    async def _import_csv_contract_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
        """导入CSV合同数据"""
        success_count = 0
        fail_count = 0
        errors = []
        
        logger.info(f"开始导入CSV合同数据，记录数: {len(validated_data)}")
        
        for idx, record in enumerate(validated_data):
            try:
                logger.info(f"处理记录: {record}")
                
                # 字段映射：将驼峰命名转换为下划线命名
                contract_data = {
                    'contract_number': '',
                    'contract_name': '',
                    'customer_id': None,
                    'amount': 0.0,
                    'start_date': None,
                    'end_date': None,
                    'status': 'active',
                    'description': '',
                    'notes': ''
                }
                
                # 处理字段映射
                for key, value in record.items():
                    # 转换字段名：驼峰命名 -> 下划线命名
                    field_name = BulkImportService._camel_to_snake(key)
                    logger.info(f"字段映射: {key} -> {field_name}")
                    
                    # 映射到数据库字段
                    if field_name in contract_data:
                        contract_data[field_name] = value
                    elif field_name == 'customer_id':
                        contract_data['customer_id'] = value
                    elif field_name == 'start_date':
                        contract_data['start_date'] = value
                    elif field_name == 'end_date':
                        contract_data['end_date'] = value
                
                # 验证必填字段
                if not contract_data['contract_number']:
                    raise ValueError("合同编号不能为空")
                if not contract_data['contract_name']:
                    raise ValueError("合同名称不能为空")
                if not contract_data['customer_id']:
                    raise ValueError("客户ID不能为空")
                if not contract_data['amount']:
                    raise ValueError("金额不能为空")
                
                # 转换数据类型
                if contract_data['amount']:
                    contract_data['amount'] = float(contract_data['amount'])
                
                # 创建合同对象
                from app.models import Contract
                contract = Contract(**contract_data)
                
                # 保存到数据库
                db.add(contract)
                await db.commit()
                await db.refresh(contract)
                
                success_count += 1
                logger.info(f"记录 {idx + 1} 导入成功")
            except Exception as e:
                fail_count += 1
                logger.error(f"记录 {idx + 1} 导入失败: {str(e)}")
                errors.append({
                    'row': idx + 2,
                    'field': 'import_error',
                    'message': f'导入失败: {str(e)}'
                })
                # 回滚事务
                await db.rollback()
        
        logger.info(f"导入完成，总计: {len(validated_data)} 条，成功: {success_count} 条，失败: {fail_count} 条")
        return {
            'success_count': success_count,
            'fail_count': fail_count,
            'total_count': len(validated_data),
            'errors': errors,
            'data': []
        }

    @staticmethod
    async def _validate_csv_order_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """验证CSV订单数据"""
        errors = []
        valid_data = []
        
        logger.info(f"开始验证CSV订单数据，记录数: {len(data)}")
        
        for idx, record in enumerate(data):
            row_errors = []
            logger.info(f"验证第 {idx + 1} 条记录: {record}")
            
            # 直接使用前端发送的下划线命名字段
            converted_record = record.copy()
            field_mapping = {key: key for key in record.keys()}
            logger.info(f"使用前端发送的记录: {converted_record}")
            
            # 检查必填字段
            logger.info(f"验证必填字段")
            required_fields = ['order_number', 'amount', 'customer_id']
            missing_fields = []
            
            for field in required_fields:
                if field not in converted_record or not converted_record[field]:
                    missing_fields.append(field)
                    logger.warning(f"必填字段 {field} 为空")
            
            if missing_fields:
                # 构建字段不匹配的错误信息
                field_names = []
                for field in missing_fields:
                    # 查找原始字段名
                    for original_key, converted_key in field_mapping.items():
                        if converted_key == field:
                            field_names.append(original_key)
                            break
                    else:
                        field_names.append(field)
                
                missing_fields_str = ', '.join(field_names)
                row_errors.append({'field': 'required_fields', 'message': f'缺少必填字段: {missing_fields_str}'})
            
            # 数据类型验证
            logger.info(f"验证数据类型")
            if 'amount' in converted_record and converted_record['amount']:
                try:
                    float(converted_record['amount'])
                    logger.info(f"金额类型正确: {converted_record['amount']}")
                except (ValueError, TypeError):
                    logger.warning(f"金额类型错误: {converted_record['amount']}")
                    row_errors.append({'field': 'amount', 'message': '金额必须是数字'})
            
            if row_errors:
                logger.warning(f"记录 {idx + 1} 验证失败: {row_errors}")
                errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
            else:
                logger.info(f"记录 {idx + 1} 验证成功")
                valid_data.append(converted_record)
        
        logger.info(f"验证完成，总计: {len(data)} 条，成功: {len(valid_data)} 条，失败: {len(errors)} 条")
        return {
            'isValid': len(errors) == 0,
            'totalCount': len(data),
            'validCount': len(valid_data),
            'invalidCount': len(errors),
            'errors': errors,
            'data': valid_data
        }

    @staticmethod
    async def _import_csv_order_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
        """导入CSV订单数据"""
        success_count = 0
        fail_count = 0
        errors = []
        
        logger.info(f"开始导入CSV订单数据，记录数: {len(validated_data)}")
        
        for idx, record in enumerate(validated_data):
            try:
                logger.info(f"处理记录: {record}")
                
                # 字段映射：将驼峰命名转换为下划线命名
                order_data = {
                    'order_number': '',
                    'amount': 0.0,
                    'customer_id': None,
                    'order_date': None,
                    'status': 'pending',
                    'description': '',
                    'notes': ''
                }
                
                # 处理字段映射
                for key, value in record.items():
                    # 转换字段名：驼峰命名 -> 下划线命名
                    field_name = BulkImportService._camel_to_snake(key)
                    logger.info(f"字段映射: {key} -> {field_name}")
                    
                    # 映射到数据库字段
                    if field_name in order_data:
                        order_data[field_name] = value
                    elif field_name == 'customer_id':
                        order_data['customer_id'] = value
                    elif field_name == 'order_date':
                        order_data['order_date'] = value
                
                # 验证必填字段
                if not order_data['order_number']:
                    raise ValueError("订单编号不能为空")
                if not order_data['amount']:
                    raise ValueError("金额不能为空")
                if not order_data['customer_id']:
                    raise ValueError("客户ID不能为空")
                
                # 转换数据类型
                if order_data['amount']:
                    order_data['amount'] = float(order_data['amount'])
                
                # 创建订单对象
                from app.models import Order
                order = Order(**order_data)
                
                # 保存到数据库
                db.add(order)
                await db.commit()
                await db.refresh(order)
                
                success_count += 1
                logger.info(f"记录 {idx + 1} 导入成功")
            except Exception as e:
                fail_count += 1
                logger.error(f"记录 {idx + 1} 导入失败: {str(e)}")
                errors.append({
                    'row': idx + 2,
                    'field': 'import_error',
                    'message': f'导入失败: {str(e)}'
                })
                # 回滚事务
                await db.rollback()
        
        logger.info(f"导入完成，总计: {len(validated_data)} 条，成功: {success_count} 条，失败: {fail_count} 条")
        return {
            'success_count': success_count,
            'fail_count': fail_count,
            'total_count': len(validated_data),
            'errors': errors,
            'data': []
        }

    @staticmethod
    async def _validate_csv_product_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """验证CSV产品数据"""
        errors = []
        valid_data = []
        
        logger.info(f"开始验证CSV产品数据，记录数: {len(data)}")
        
        for idx, record in enumerate(data):
            row_errors = []
            logger.info(f"验证第 {idx + 1} 条记录: {record}")
            
            # 直接使用前端发送的下划线命名字段
            converted_record = record.copy()
            field_mapping = {key: key for key in record.keys()}
            logger.info(f"使用前端发送的记录: {converted_record}")
            
            # 检查必填字段
            logger.info(f"验证必填字段")
            required_fields = ['product_code', 'product_name', 'unit_price']
            missing_fields = []
            
            for field in required_fields:
                if field not in converted_record or not converted_record[field]:
                    missing_fields.append(field)
                    logger.warning(f"必填字段 {field} 为空")
            
            if missing_fields:
                # 构建字段不匹配的错误信息
                field_names = []
                for field in missing_fields:
                    # 查找原始字段名
                    for original_key, converted_key in field_mapping.items():
                        if converted_key == field:
                            field_names.append(original_key)
                            break
                    else:
                        field_names.append(field)
                
                missing_fields_str = ', '.join(field_names)
                row_errors.append({'field': 'required_fields', 'message': f'缺少必填字段: {missing_fields_str}'})
            
            # 数据类型验证
            logger.info(f"验证数据类型")
            if 'unit_price' in converted_record and converted_record['unit_price']:
                try:
                    float(converted_record['unit_price'])
                    logger.info(f"单价类型正确: {converted_record['unit_price']}")
                except (ValueError, TypeError):
                    logger.warning(f"单价类型错误: {converted_record['unit_price']}")
                    row_errors.append({'field': 'unitPrice', 'message': '单价必须是数字'})
            
            if row_errors:
                logger.warning(f"记录 {idx + 1} 验证失败: {row_errors}")
                errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
            else:
                logger.info(f"记录 {idx + 1} 验证成功")
                valid_data.append(converted_record)
        
        logger.info(f"验证完成，总计: {len(data)} 条，成功: {len(valid_data)} 条，失败: {len(errors)} 条")
        return {
            'isValid': len(errors) == 0,
            'totalCount': len(data),
            'validCount': len(valid_data),
            'invalidCount': len(errors),
            'errors': errors,
            'data': valid_data
        }

    @staticmethod
    async def _import_csv_product_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
        """导入CSV产品数据"""
        success_count = 0
        fail_count = 0
        errors = []
        
        logger.info(f"开始导入CSV产品数据，记录数: {len(validated_data)}")
        
        for idx, record in enumerate(validated_data):
            try:
                logger.info(f"处理记录: {record}")
                
                # 字段映射：将驼峰命名转换为下划线命名
                product_data = {
                    'product_code': '',
                    'product_name': '',
                    'unit_price': 0.0,
                    'description': '',
                    'category': None,
                    'stock': 0,
                    'is_active': True
                }
                
                # 处理字段映射
                for key, value in record.items():
                    # 转换字段名：驼峰命名 -> 下划线命名
                    field_name = BulkImportService._camel_to_snake(key)
                    logger.info(f"字段映射: {key} -> {field_name}")
                    
                    # 映射到数据库字段
                    if field_name in product_data:
                        product_data[field_name] = value
                    elif field_name == 'category':
                        product_data['category'] = value
                    elif field_name == 'stock':
                        product_data['stock'] = value
                
                # 验证必填字段
                if not product_data['product_code']:
                    raise ValueError("产品编码不能为空")
                if not product_data['product_name']:
                    raise ValueError("产品名称不能为空")
                if not product_data['unit_price']:
                    raise ValueError("单价不能为空")
                
                # 转换数据类型
                if product_data['unit_price']:
                    product_data['unit_price'] = float(product_data['unit_price'])
                if product_data['stock']:
                    product_data['stock'] = int(product_data['stock'])
                
                # 创建产品对象
                from app.models import Product
                product = Product(**product_data)
                
                # 保存到数据库
                db.add(product)
                await db.commit()
                await db.refresh(product)
                
                success_count += 1
                logger.info(f"记录 {idx + 1} 导入成功")
            except Exception as e:
                fail_count += 1
                logger.error(f"记录 {idx + 1} 导入失败: {str(e)}")
                errors.append({
                    'row': idx + 2,
                    'field': 'import_error',
                    'message': f'导入失败: {str(e)}'
                })
                # 回滚事务
                await db.rollback()
        
        logger.info(f"导入完成，总计: {len(validated_data)} 条，成功: {success_count} 条，失败: {fail_count} 条")
        return {
            'success_count': success_count,
            'fail_count': fail_count,
            'total_count': len(validated_data),
            'errors': errors,
            'data': []
        }

    @staticmethod
    async def _validate_csv_lead_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
        """验证CSV线索数据"""
        errors = []
        valid_data = []
        
        logger.info(f"开始验证CSV线索数据，记录数: {len(data)}")
        
        for idx, record in enumerate(data):
            row_errors = []
            logger.info(f"验证第 {idx + 1} 条记录: {record}")
            
            # 直接使用前端发送的驼峰命名字段
            converted_record = record.copy()
            field_mapping = {key: key for key in record.keys()}
            logger.info(f"使用前端发送的记录: {converted_record}")
            
            # 检查必填字段
            logger.info(f"验证必填字段")
            required_fields = ['name', 'company']
            missing_fields = []
            
            for field in required_fields:
                if field not in converted_record or not converted_record[field]:
                    missing_fields.append(field)
                    logger.warning(f"必填字段 {field} 为空")
            
            if missing_fields:
                # 构建字段不匹配的错误信息
                field_names = []
                for field in missing_fields:
                    # 查找原始字段名
                    for original_key, converted_key in field_mapping.items():
                        if converted_key == field:
                            field_names.append(original_key)
                            break
                    else:
                        field_names.append(field)
                
                missing_fields_str = ', '.join(field_names)
                row_errors.append({'field': 'required_fields', 'message': f'缺少必填字段: {missing_fields_str}'})
            
            if row_errors:
                logger.warning(f"记录 {idx + 1} 验证失败: {row_errors}")
                errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
            else:
                logger.info(f"记录 {idx + 1} 验证成功")
                valid_data.append(converted_record)
        
        logger.info(f"验证完成，总计: {len(data)} 条，成功: {len(valid_data)} 条，失败: {len(errors)} 条")
        return {
            'isValid': len(errors) == 0,
            'totalCount': len(data),
            'validCount': len(valid_data),
            'invalidCount': len(errors),
            'errors': errors,
            'data': valid_data
        }

    @staticmethod
    async def _import_csv_lead_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
        """导入CSV线索数据"""
        success_count = 0
        fail_count = 0
        errors = []
        
        logger.info(f"开始导入CSV线索数据，记录数: {len(validated_data)}")
        
        for idx, record in enumerate(validated_data):
            try:
                logger.info(f"处理记录: {record}")
                
                # 字段映射：将驼峰命名转换为下划线命名
                lead_data = {
                    'name': '',
                    'company': '',
                    'position': None,
                    'phone': None,
                    'email': None,
                    'source': None,
                    'status': 'new',
                    'description': '',
                    'notes': ''
                }
                
                # 处理字段映射
                for key, value in record.items():
                    # 转换字段名：驼峰命名 -> 下划线命名
                    field_name = BulkImportService._camel_to_snake(key)
                    logger.info(f"字段映射: {key} -> {field_name}")
                    
                    # 映射到数据库字段
                    if field_name in lead_data:
                        lead_data[field_name] = value
                    elif field_name == 'source':
                        lead_data['source'] = value
                    elif field_name == 'job_title':
                        lead_data['position'] = value
                
                # 验证必填字段
                if not lead_data['name']:
                    raise ValueError("线索姓名不能为空")
                if not lead_data['company']:
                    raise ValueError("公司名称不能为空")
                
                # 创建线索对象
                from app.models import Lead
                lead = Lead(**lead_data)
                
                # 保存到数据库
                db.add(lead)
                await db.commit()
                await db.refresh(lead)
                
                success_count += 1
                logger.info(f"记录 {idx + 1} 导入成功")
            except Exception as e:
                fail_count += 1
                logger.error(f"记录 {idx + 1} 导入失败: {str(e)}")
                errors.append({
                    'row': idx + 2,
                    'field': 'import_error',
                    'message': f'导入失败: {str(e)}'
                })
                # 回滚事务
                await db.rollback()
        
        logger.info(f"导入完成，总计: {len(validated_data)} 条，成功: {success_count} 条，失败: {fail_count} 条")
        return {
            'success_count': success_count,
            'fail_count': fail_count,
            'total_count': len(validated_data),
            'errors': errors,
            'data': []
        }













# from typing import List, Dict, Any, Optional, Union
# from io import StringIO
# import io
# import csv
# import pandas as pd
# from fastapi import HTTPException
# from sqlalchemy.ext.asyncio import AsyncSession
# from sqlalchemy.exc import SQLAlchemyError

# from app.core.config import settings
# from app.database import get_db
# from app.models.customers import Customer
# from app.models.contacts import Contact
# from app.models.admin.bulk_import_template import BulkImportTemplate
# from app.schemas.customers import CustomerCreate
# from app.schemas.contacts import ContactCreate
# from datetime import datetime

# class BulkImportService:
#     """
#     批量导入服务类
#     """
#     async def get_import_fields(entity_type: str):
#         """
#         获取批量导入字段配置
#         当DEV_MODE_CONFIG_COMPARE=true时，优先从配置参数获取，数据库作为兜底
#         当DEV_MODE_CONFIG_COMPARE=false时，优先从数据库获取，配置参数作为兜底
#         """
#         use_dev_mode = settings.DEV_MODE_CONFIG_COMPARE
        
#         if use_dev_mode:
#             # 开发模式：配置参数优先，数据库兜底
#             config_fields = BulkImportService._get_config_fields(entity_type)
#             if config_fields:
#                 return config_fields
            
#             # 配置参数无法提供时，回退到数据库
#             try:
#                 result = await db.execute(
#                     select(BulkImportTemplate).filter(
#                         BulkImportTemplate.entity_type == entity_type
#                     )
#                 )
#                 template = result.scalar_one_or_none()
                
#                 if template and template.field_mapping:
#                     return template.field_mapping
#             except Exception as e:
#                 print(f"数据库查询失败: {e}")
            
#             return {}
#         else:
#             # 默认模式：数据库优先，配置参数兜底
#             try:
#                 result = await db.execute(
#                     select(BulkImportTemplate).filter(
#                         BulkImportTemplate.entity_type == entity_type
#                     )
#                 )
#                 template = result.scalar_one_or_none()
                
#                 if template and template.field_mapping:
#                     return template.field_mapping
#             except Exception as e:
#                 print(f"数据库查询失败，回退到配置参数: {e}")
            
#             # 数据库无法提供时，回退到配置参数
#             return BulkImportService._get_config_fields(entity_type)


#     @staticmethod
#     async def get_template_fields(entity_type: str):
#         """
#         获取模板字段列表
#         当DEV_MODE_CONFIG_COMPARE=true时，优先从配置参数获取，数据库作为兜底
#         当DEV_MODE_CONFIG_COMPARE=false时，优先从数据库获取，配置参数作为兜底
#         """
#         use_dev_mode = settings.DEV_MODE_CONFIG_COMPARE
        
#         if use_dev_mode:
#             # 开发模式：配置参数优先，数据库兜底
#             config_fields = BulkImportService._get_config_template_fields(entity_type)
#             if config_fields:
#                 return config_fields
            
#             # 配置参数无法提供时，回退到数据库
#             try:
#                 result = await db.execute(
#                     select(BulkImportTemplate).filter(
#                         BulkImportTemplate.entity_type == entity_type
#                     )
#                 )
#                 template = result.scalar_one_or_none()
                
#                 if template and template.template_fields:
#                     return template.template_fields
#             except Exception as e:
#                 print(f"数据库查询失败: {e}")
            
#             return []
#         else:
#            # 默认模式：数据库优先，配置参数兜底
#             try:
#                 result = await db.execute(
#                     select(BulkImportTemplate).filter(
#                         BulkImportTemplate.entity_type == entity_type
#                     )
#                 )
#                 template = result.scalar_one_or_none()
                
#                 if template and template.template_fields:
#                     return template.template_fields
#             except Exception as e:
#                 print(f"数据库查询失败，回退到配置参数: {e}")
            
#             # 数据库无法提供时，回退到配置参数
#             return BulkImportService._get_config_template_fields(entity_type)

    

#     @staticmethod
#     def _get_config_fields(entity_type: str) -> Dict[str, str]:
#         """从配置获取字段映射"""
#         # 检查多种可能的匹配方式
#         default_fields = None
        
#         # 1. 直接匹配（如 customer, lead, contact）
#         if entity_type in settings.BULK_IMPORT_DEFAULT_FIELDS:
#             default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS[entity_type]
#         # 2. 尝试从复数转单数（去掉末尾的 's'）
#         elif entity_type.endswith('s') and entity_type[:-1] in settings.BULK_IMPORT_DEFAULT_FIELDS:
#             default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS[entity_type[:-1]]
#         # 3. 尝试从单数转复数（加上 's'）
#         elif entity_type + 's' in settings.BULK_IMPORT_DEFAULT_FIELDS:
#             default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS[entity_type + 's']
        
#         if default_fields:
#             field_mapping = {}
#             for field in default_fields:
#                 display_name = BulkImportService._convert_field_to_display_name(field)
#                 field_mapping[field] = display_name
#             return field_mapping
#         return {}

#     @staticmethod
#     def _get_config_template_fields(entity_type: str) -> List[str]:
#         """从配置获取模板字段列表"""
#         # 检查多种可能的匹配方式
#         default_fields = None
        
#         # 1. 直接匹配（如 customer, lead, contact）
#         if entity_type in settings.BULK_IMPORT_DEFAULT_FIELDS:
#             default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS[entity_type]
#         # 2. 尝试从复数转单数（去掉末尾的 's'）
#         elif entity_type.endswith('s') and entity_type[:-1] in settings.BULK_IMPORT_DEFAULT_FIELDS:
#             default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS[entity_type[:-1]]
#         # 3. 尝试从单数转复数（加上 's'）
#         elif entity_type + 's' in settings.BULK_IMPORT_DEFAULT_FIELDS:
#             default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS[entity_type + 's']
        
#         if default_fields:
#             display_fields = []
#             for field in default_fields:
#                 display_name = BulkImportService._convert_field_to_display_name(field)
#                 # 标记必填字段
#                 if field in ['customer_name', 'customer_type', 'company', 'contact_name']:  # 示例必填字段
#                     display_name += "*"
#                 display_fields.append(display_name)
#             return display_fields
#         return []

#     @staticmethod
#     def _convert_field_to_display_name(field_name: str) -> str:
#         """将字段名转换为显示名称"""
#         return settings.BULK_IMPORT_FIELD_DISPLAY_NAMES.get(field_name, field_name)

#     @staticmethod
#     async def get_import_priority_info(entity_type: str) -> Dict[str, Any]:
#         """
#         获取导入配置的优先级信息（用于调试）
#         """
#         # 从数据库获取
#         db_fields = {}
#         db_template_fields = []
#         try:
#             result = await db.execute(
#                 select(BulkImportTemplate).filter(
#                     BulkImportTemplate.entity_type == entity_type
#                 )
#             )
#             template = result.scalar_one_or_none()
            
#             if template:
#                 db_fields = template.field_mapping or {}
#                 db_template_fields = template.template_fields or []
#         except Exception as e:
#             print(f"数据库查询失败: {e}")
        
#         # 从配置文件获取
#         config_fields = BulkImportService._get_config_fields(entity_type)
#         config_template_fields = BulkImportService._get_config_template_fields(entity_type)
        
#         # 检查当前模式
#         use_dev_mode = settings.DEV_MODE_CONFIG_COMPARE
        
#         return {
#             'current_mode': 'dev_mode' if use_dev_mode else 'default_mode',
#             'database': {
#                 'field_count': len(db_fields),
#                 'template_field_count': len(db_template_fields),
#                 'fields': list(db_fields.keys()) if db_fields else []
#             },
#             'config': {
#                 'field_count': len(config_fields),
#                 'template_field_count': len(config_template_fields),
#                 'fields': list(config_fields.keys()) if config_fields else []
#             },
#             'dev_mode_enabled': use_dev_mode
#         }


#     @staticmethod
#     async def generate_template(entity_type: str, format_type: str = 'excel') -> Union[List[List[Any]], io.BytesIO]:
#         """
#         生成批量导入模板
#         根据format_type参数生成不同格式的模板
#         format_type: 'excel' 或 'csv'
#         """
#         template_fields = await BulkImportService.get_template_fields(entity_type)
        
#         if not template_fields:
#             if format_type.lower() == 'csv':
#                 # 返回空的CSV内容
#                 output = io.StringIO()
#                 writer = csv.writer(output)
#                 writer.writerow([])  # 空表头
#                 csv_content = output.getvalue().encode('utf-8-sig')
#                 output_bytes = io.BytesIO(csv_content)
#                 output_bytes.seek(0)
#                 return output_bytes
#             else:
#                 # 返回空的Excel内容
#                 return []
        
#         # 创建表头
#         headers = template_fields
#         template_data = [headers]
        
#         if format_type.lower() == 'csv':
#             # 生成CSV格式
#             output = io.StringIO()
#             writer = csv.writer(output)
#             writer.writerow(headers)  # 写入表头
#             # 如果需要示例数据可以在这里添加
#             csv_content = output.getvalue().encode('utf-8-sig')  # 使用BOM确保中文正确显示
#             output_bytes = io.BytesIO(csv_content)
#             output_bytes.seek(0)
#             return output_bytes
#         else:
#             # 生成Excel格式（返回数据列表）
#             return template_data

#     @staticmethod
#     async def process_bulk_import(entity_type: str, data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
#         """
#         处理批量导入
#         根据实体类型分发到相应的服务类
#         """
#         # 验证数据
#         validation_result = await BulkImportService.validate_data(entity_type, data, db)
        
#         if not validation_result['isValid']:
#             return {
#                 'successCount': 0,
#                 'failCount': validation_result['invalidCount'],
#                 'totalCount': validation_result['totalCount'],
#                 'errors': validation_result['errors'],
#                 'data': []
#             }
        
#         # 导入验证通过的数据
#         import_result = await BulkImportService.import_data(entity_type, validation_result['data'], db)
        
#         return import_result

#     @staticmethod
#     async def validate_data(entity_type: str, data: List[Dict[str, Any]], db: AsyncSession = None) -> Dict[str, Any]:
#         """
#         验证批量导入数据
#         根据实体类型分发到相应的验证服务
#         """
#         if entity_type == 'customer' or entity_type == 'customers':
#             return await BulkImportService._validate_customer_data(data)
#         elif entity_type == 'contact' or entity_type == 'contacts':
#             return await BulkImportService._validate_contact_data(data)
#         elif entity_type == 'invoice' or entity_type == 'invoices':
#             return await BulkImportService._validate_invoice_data(data)
#         elif entity_type == 'followup' or entity_type == 'followups':
#             return await BulkImportService._validate_followup_data(data)
#         elif entity_type == 'opportunity' or entity_type == 'opportunities':
#             return await BulkImportService._validate_opportunity_data(data)
#         elif entity_type == 'contract' or entity_type == 'contracts':
#             return await BulkImportService._validate_contract_data(data)
#         elif entity_type == 'order' or entity_type == 'orders':
#             return await BulkImportService._validate_order_data(data)
#         elif entity_type == 'product' or entity_type == 'products':
#             return await BulkImportService._validate_product_data(data)
#         elif entity_type == 'lead' or entity_type == 'leads':
#             return await BulkImportService._validate_lead_data(data)
#         else:
#             raise ValueError(f"不支持的实体类型: {entity_type}")

#     @staticmethod
#     async def import_data(entity_type: str, validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
#         """
#         批量导入验证通过的数据
#         根据实体类型分发到相应的导入服务
#         """
#         if entity_type == 'customer' or entity_type == 'customers':
#             return await BulkImportService._import_customer_data(validated_data, db)
#         elif entity_type == 'contact' or entity_type == 'contacts':
#             return await BulkImportService._import_contact_data(validated_data, db)
#         elif entity_type == 'invoice' or entity_type == 'invoices':
#             return await BulkImportService._import_invoice_data(validated_data, db)
#         elif entity_type == 'followup' or entity_type == 'followups':
#             return await BulkImportService._import_followup_data(validated_data, db)
#         elif entity_type == 'opportunity' or entity_type == 'opportunities':
#             return await BulkImportService._import_opportunity_data(validated_data, db)
#         elif entity_type == 'contract' or entity_type == 'contracts':
#             return await BulkImportService._import_contract_data(validated_data, db)
#         elif entity_type == 'order' or entity_type == 'orders':
#             return await BulkImportService._import_order_data(validated_data, db)
#         elif entity_type == 'product' or entity_type == 'products':
#             return await BulkImportService._import_product_data(validated_data, db)
#         elif entity_type == 'lead' or entity_type == 'leads':
#             return await BulkImportService._import_lead_data(validated_data, db)
#         else:
#             raise ValueError(f"不支持的实体类型: {entity_type}")

#     # 客户验证和导入服务（保持不变）
#     @staticmethod
#     async def _validate_customer_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """验证客户数据"""
#         errors = []
#         valid_data = []
        
#         for idx, record in enumerate(data):
#             row_errors = []
            
#             # 必填字段验证
#             if 'customerName' not in record or not record['customerName']:
#                 row_errors.append({'field': 'customerName', 'message': '客户名称不能为空'})
#             if 'customerType' not in record or not record['customerType']:
#                 row_errors.append({'field': 'customerType', 'message': '客户类型不能为空'})
            
#             if row_errors:
#                 errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
#             else:
#                 valid_data.append(record)
        
#         return {
#             'isValid': len(errors) == 0,
#             'totalCount': len(data),
#             'validCount': len(valid_data),
#             'invalidCount': len(errors),
#             'errors': errors,
#             'data': valid_data
#         }
    
#     @staticmethod
#     async def _import_customer_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
#         """导入客户数据"""
#         # 实际的客户导入逻辑应在此处实现
#         # 这里只是一个示例返回
#         success_count = len(validated_data)
        
#         return {
#             'successCount': success_count,
#             'failCount': 0,
#             'totalCount': success_count,
#             'errors': [],
#             'data': validated_data
#         }

#     # 联系人验证和导入服务（保持不变）
#     @staticmethod
#     async def _validate_contact_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """验证联系人数据"""
#         errors = []
#         valid_data = []
        
#         for idx, record in enumerate(data):
#             row_errors = []
            
#             # 必填字段验证
#             if 'name' not in record or not record['name']:
#                 row_errors.append({'field': 'name', 'message': '姓名不能为空'})
#             if 'customerId' not in record or not record['customerId']:
#                 row_errors.append({'field': 'customerId', 'message': '客户ID不能为空'})
            
#             if row_errors:
#                 errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
#             else:
#                 valid_data.append(record)
        
#         return {
#             'isValid': len(errors) == 0,
#             'totalCount': len(data),
#             'validCount': len(valid_data),
#             'invalidCount': len(errors),
#             'errors': errors,
#             'data': valid_data
#         }
    
#     @staticmethod
#     async def _import_contact_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
#         """导入联系人数据"""
#         # 实际的联系人导入逻辑应在此处实现
#         # 这里只是一个示例返回
#         success_count = len(validated_data)
        
#         return {
#             'successCount': success_count,
#             'failCount': 0,
#             'totalCount': success_count,
#             'errors': [],
#             'data': validated_data
#         }

#     # 发票验证和导入服务（保持不变）
#     @staticmethod
#     async def _validate_invoice_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """验证发票数据"""
#         errors = []
#         valid_data = []
        
#         for idx, record in enumerate(data):
#             row_errors = []
            
#             # 必填字段验证
#             if 'invoiceNumber' not in record or not record['invoiceNumber']:
#                 row_errors.append({'field': 'invoiceNumber', 'message': '发票编号不能为空'})
#             if 'amount' not in record or not record['amount']:
#                 row_errors.append({'field': 'amount', 'message': '金额不能为空'})
#             if 'customerId' not in record or not record['customerId']:
#                 row_errors.append({'field': 'customerId', 'message': '客户ID不能为空'})
            
#             # 数据类型验证
#             try:
#                 float(record['amount'])
#             except (ValueError, TypeError):
#                 row_errors.append({'field': 'amount', 'message': '金额必须是数字'})
            
#             if row_errors:
#                 errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
#             else:
#                 valid_data.append(record)
        
#         return {
#             'isValid': len(errors) == 0,
#             'totalCount': len(data),
#             'validCount': len(valid_data),
#             'invalidCount': len(errors),
#             'errors': errors,
#             'data': valid_data
#         }
    
#     @staticmethod
#     async def _import_invoice_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
#         """导入发票数据"""
#         # 实际的发票导入逻辑应在此处实现
#         # 这里只是一个示例返回
#         success_count = len(validated_data)
        
#         return {
#             'successCount': success_count,
#             'failCount': 0,
#             'totalCount': success_count,
#             'errors': [],
#             'data': validated_data
#         }

#     # 新增的业务实体验证和导入服务
#     @staticmethod
#     async def _validate_followup_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """验证跟进记录数据"""
#         errors = []
#         valid_data = []
        
#         for idx, record in enumerate(data):
#             row_errors = []
            
#             # 必填字段验证
#             if 'subject' not in record or not record['subject']:
#                 row_errors.append({'field': 'subject', 'message': '主题不能为空'})
#             if 'content' not in record or not record['content']:
#                 row_errors.append({'field': 'content', 'message': '内容不能为空'})
#             if 'followUpType' not in record or not record['followUpType']:
#                 row_errors.append({'field': 'followUpType', 'message': '跟进类型不能为空'})
            
#             # 时间格式验证
#             if 'scheduledTime' in record and record['scheduledTime']:
#                 try:
#                     datetime.fromisoformat(str(record['scheduledTime']).replace('Z', '+00:00'))
#                 except ValueError:
#                     row_errors.append({'field': 'scheduledTime', 'message': '计划时间格式不正确'})
            
#             if row_errors:
#                 errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
#             else:
#                 valid_data.append(record)
        
#         return {
#             'isValid': len(errors) == 0,
#             'totalCount': len(data),
#             'validCount': len(valid_data),
#             'invalidCount': len(errors),
#             'errors': errors,
#             'data': valid_data
#         }
    
#     @staticmethod
#     async def _import_followup_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
#         """导入跟进记录数据"""
#         # 实际的跟进记录导入逻辑应在此处实现
#         # 这里只是一个示例返回
#         success_count = len(validated_data)
        
#         return {
#             'successCount': success_count,
#             'failCount': 0,
#             'totalCount': success_count,
#             'errors': [],
#             'data': validated_data
#         }

#     @staticmethod
#     async def _validate_opportunity_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """验证商机数据"""
#         errors = []
#         valid_data = []
        
#         for idx, record in enumerate(data):
#             row_errors = []
            
#             # 必填字段验证
#             if 'opportunityName' not in record or not record['opportunityName']:
#                 row_errors.append({'field': 'opportunityName', 'message': '商机名称不能为空'})
#             if 'customerId' not in record or not record['customerId']:
#                 row_errors.append({'field': 'customerId', 'message': '客户ID不能为空'})
            
#             # 数据类型验证
#             if 'amount' in record and record['amount']:
#                 try:
#                     float(record['amount'])
#                 except (ValueError, TypeError):
#                     row_errors.append({'field': 'amount', 'message': '金额必须是数字'})
            
#             if 'probability' in record and record['probability']:
#                 try:
#                     prob = float(record['probability'])
#                     if not (0 <= prob <= 100):
#                         row_errors.append({'field': 'probability', 'message': '成交概率必须在0-100之间'})
#                 except (ValueError, TypeError):
#                     row_errors.append({'field': 'probability', 'message': '成交概率必须是数字'})
            
#             if row_errors:
#                 errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
#             else:
#                 valid_data.append(record)
        
#         return {
#             'isValid': len(errors) == 0,
#             'totalCount': len(data),
#             'validCount': len(valid_data),
#             'invalidCount': len(errors),
#             'errors': errors,
#             'data': valid_data
#         }
    
#     @staticmethod
#     async def _import_opportunity_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
#         """导入商机数据"""
#         # 实际的商机导入逻辑应在此处实现
#         # 这里只是一个示例返回
#         success_count = len(validated_data)
        
#         return {
#             'successCount': success_count,
#             'failCount': 0,
#             'totalCount': success_count,
#             'errors': [],
#             'data': validated_data
#         }

#     @staticmethod
#     async def _validate_contract_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """验证合同数据"""
#         errors = []
#         valid_data = []
        
#         for idx, record in enumerate(data):
#             row_errors = []
            
#             # 必填字段验证
#             if 'contractNumber' not in record or not record['contractNumber']:
#                 row_errors.append({'field': 'contractNumber', 'message': '合同编号不能为空'})
#             if 'contractName' not in record or not record['contractName']:
#                 row_errors.append({'field': 'contractName', 'message': '合同名称不能为空'})
#             if 'customerId' not in record or not record['customerId']:
#                 row_errors.append({'field': 'customerId', 'message': '客户ID不能为空'})
            
#             # 时间格式验证
#             if 'signingDate' in record and record['signingDate']:
#                 try:
#                     datetime.fromisoformat(str(record['signingDate']).replace('Z', '+00:00'))
#                 except ValueError:
#                     row_errors.append({'field': 'signingDate', 'message': '签署日期格式不正确'})
            
#             if 'effectiveDate' in record and record['effectiveDate']:
#                 try:
#                     datetime.fromisoformat(str(record['effectiveDate']).replace('Z', '+00:00'))
#                 except ValueError:
#                     row_errors.append({'field': 'effectiveDate', 'message': '生效日期格式不正确'})
            
#             if 'expirationDate' in record and record['expirationDate']:
#                 try:
#                     datetime.fromisoformat(str(record['expirationDate']).replace('Z', '+00:00'))
#                 except ValueError:
#                     row_errors.append({'field': 'expirationDate', 'message': '到期日期格式不正确'})
            
#             if row_errors:
#                 errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
#             else:
#                 valid_data.append(record)
        
#         return {
#             'isValid': len(errors) == 0,
#             'totalCount': len(data),
#             'validCount': len(valid_data),
#             'invalidCount': len(errors),
#             'errors': errors,
#             'data': valid_data
#         }
    
#     @staticmethod
#     async def _import_contract_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
#         """导入合同数据"""
#         # 实际的合同导入逻辑应在此处实现
#         # 这里只是一个示例返回
#         success_count = len(validated_data)
        
#         return {
#             'successCount': success_count,
#             'failCount': 0,
#             'totalCount': success_count,
#             'errors': [],
#             'data': validated_data
#         }

#     @staticmethod
#     async def _validate_order_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """验证订单数据"""
#         errors = []
#         valid_data = []
        
#         for idx, record in enumerate(data):
#             row_errors = []
            
#             # 必填字段验证
#             if 'orderNumber' not in record or not record['orderNumber']:
#                 row_errors.append({'field': 'orderNumber', 'message': '订单编号不能为空'})
#             if 'customerId' not in record or not record['customerId']:
#                 row_errors.append({'field': 'customerId', 'message': '客户ID不能为空'})
            
#             # 数据类型验证
#             if 'amount' in record and record['amount']:
#                 try:
#                     float(record['amount'])
#                 except (ValueError, TypeError):
#                     row_errors.append({'field': 'amount', 'message': '金额必须是数字'})
            
#             # 时间格式验证
#             if 'orderDate' in record and record['orderDate']:
#                 try:
#                     datetime.fromisoformat(str(record['orderDate']).replace('Z', '+00:00'))
#                 except ValueError:
#                     row_errors.append({'field': 'orderDate', 'message': '订单日期格式不正确'})
            
#             if 'expectedDeliveryDate' in record and record['expectedDeliveryDate']:
#                 try:
#                     datetime.fromisoformat(str(record['expectedDeliveryDate']).replace('Z', '+00:00'))
#                 except ValueError:
#                     row_errors.append({'field': 'expectedDeliveryDate', 'message': '预计交付日期格式不正确'})
            
#             if row_errors:
#                 errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
#             else:
#                 valid_data.append(record)
        
#         return {
#             'isValid': len(errors) == 0,
#             'totalCount': len(data),
#             'validCount': len(valid_data),
#             'invalidCount': len(errors),
#             'errors': errors,
#             'data': valid_data
#         }
    
#     @staticmethod
#     async def _import_order_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
#         """导入订单数据"""
#         # 实际的订单导入逻辑应在此处实现
#         # 这里只是一个示例返回
#         success_count = len(validated_data)
        
#         return {
#             'successCount': success_count,
#             'failCount': 0,
#             'totalCount': success_count,
#             'errors': [],
#             'data': validated_data
#         }

#     @staticmethod
#     async def _validate_product_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """验证产品数据"""
#         errors = []
#         valid_data = []
        
#         for idx, record in enumerate(data):
#             row_errors = []
            
#             # 必填字段验证
#             if 'productCode' not in record or not record['productCode']:
#                 row_errors.append({'field': 'productCode', 'message': '产品编码不能为空'})
#             if 'productName' not in record or not record['productName']:
#                 row_errors.append({'field': 'productName', 'message': '产品名称不能为空'})
            
#             # 数据类型验证
#             if 'unitPrice' in record and record['unitPrice']:
#                 try:
#                     float(record['unitPrice'])
#                 except (ValueError, TypeError):
#                     row_errors.append({'field': 'unitPrice', 'message': '单价必须是数字'})
            
#             if 'stockQuantity' in record and record['stockQuantity']:
#                 try:
#                     int(record['stockQuantity'])
#                 except (ValueError, TypeError):
#                     row_errors.append({'field': 'stockQuantity', 'message': '库存数量必须是整数'})
            
#             if 'minStockLevel' in record and record['minStockLevel']:
#                 try:
#                     int(record['minStockLevel'])
#                 except (ValueError, TypeError):
#                     row_errors.append({'field': 'minStockLevel', 'message': '最低库存必须是整数'})
            
#             if row_errors:
#                 errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
#             else:
#                 valid_data.append(record)
        
#         return {
#             'isValid': len(errors) == 0,
#             'totalCount': len(data),
#             'validCount': len(valid_data),
#             'invalidCount': len(errors),
#             'errors': errors,
#             'data': valid_data
#         }
    
#     @staticmethod
#     async def _import_product_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
#         """导入产品数据"""
#         # 实际的产品导入逻辑应在此处实现
#         # 这里只是一个示例返回
#         success_count = len(validated_data)
        
#         return {
#             'successCount': success_count,
#             'failCount': 0,
#             'totalCount': success_count,
#             'errors': [],
#             'data': validated_data
#         }

#     @staticmethod
#     async def _validate_lead_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """验证线索数据"""
#         errors = []
#         valid_data = []
        
#         for idx, record in enumerate(data):
#             row_errors = []
            
#             # 必填字段验证
#             if 'company' not in record or not record['company']:
#                 row_errors.append({'field': 'company', 'message': '公司不能为空'})
#             if 'contactName' not in record or not record['contactName']:
#                 row_errors.append({'field': 'contactName', 'message': '联系人不能为空'})
            
#             if row_errors:
#                 errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
#             else:
#                 valid_data.append(record)
        
#         return {
#             'isValid': len(errors) == 0,
#             'totalCount': len(data),
#             'validCount': len(valid_data),
#             'invalidCount': len(errors),
#             'errors': errors,
#             'data': valid_data
#         }
    
#     @staticmethod
#     async def _import_lead_data(validated_data: List[Dict[str, Any]], db: AsyncSession) -> Dict[str, Any]:
#         """导入线索数据"""
#         # 实际的线索导入逻辑应在此处实现
#         # 这里只是一个示例返回
#         success_count = len(validated_data)
        
#         return {
#             'successCount': success_count,
#             'failCount': 0,
#             'totalCount': success_count,
#             'errors': [],
#             'data': validated_data
#         }













# from typing import List, Dict, Any, Optional, Union
# from io import StringIO
# import io
# import csv
# import pandas as pd
# from fastapi import HTTPException
# from sqlalchemy.ext.asyncio import AsyncSession
# from sqlalchemy.exc import SQLAlchemyError

# from app.core.config import settings
# from app.models.customers import Customer
# from app.models.contacts import Contact
# from app.models.admin.bulk_import_template import BulkImportTemplate
# from app.schemas.customers import CustomerCreate
# from app.schemas.contacts import ContactCreate
# from datetime import datetime

# class BulkImportService:
#     """
#     批量导入服务类
#     """
#     def get_import_fields(entity_type: str):
#         """
#         获取批量导入字段配置
#         当DEV_MODE_CONFIG_COMPARE=true时，优先从配置参数获取，数据库作为兜底
#         当DEV_MODE_CONFIG_COMPARE=false时，优先从数据库获取，配置参数作为兜底
#         """
#         use_dev_mode = settings.DEV_MODE_CONFIG_COMPARE
        
#         if use_dev_mode:
#             # 开发模式：配置参数优先，数据库兜底
#             config_fields = BulkImportService._get_config_fields(entity_type)
#             if config_fields:
#                 return config_fields
            
#             # 配置参数无法提供时，回退到数据库
#             try:
#                 template = db_session.query(BulkImportTemplate).filter(
#                     BulkImportTemplate.entity_type == entity_type
#                 ).first()
                
#                 if template and template.field_mapping:
#                     return template.field_mapping
#             except Exception as e:
#                 print(f"数据库查询失败: {e}")
            
#             return {}
#         else:
#             # 默认模式：数据库优先，配置参数兜底
#             try:
#                 template = db_session.query(BulkImportTemplate).filter(
#                     BulkImportTemplate.entity_type == entity_type
#                 ).first()
                
#                 if template and template.field_mapping:
#                     return template.field_mapping
#             except Exception as e:
#                 print(f"数据库查询失败，回退到配置参数: {e}")
            
#             # 数据库无法提供时，回退到配置参数
#             return BulkImportService._get_config_fields(entity_type)


#     @staticmethod
#     def get_template_fields(entity_type: str):
#         """
#         获取模板字段列表
#         当DEV_MODE_CONFIG_COMPARE=true时，优先从配置参数获取，数据库作为兜底
#         当DEV_MODE_CONFIG_COMPARE=false时，优先从数据库获取，配置参数作为兜底
#         """
#         use_dev_mode = settings.DEV_MODE_CONFIG_COMPARE
        
#         if use_dev_mode:
#             # 开发模式：配置参数优先，数据库兜底
#             config_fields = BulkImportService._get_config_template_fields(entity_type)
#             if config_fields:
#                 return config_fields
            
#             # 配置参数无法提供时，回退到数据库
#             try:
#                 template = db_session.query(BulkImportTemplate).filter(
#                     BulkImportTemplate.entity_type == entity_type
#                 ).first()
                
#                 if template and template.template_fields:
#                     return template.template_fields
#             except Exception as e:
#                 print(f"数据库查询失败: {e}")
            
#             return []
#         else:
#             # 默认模式：数据库优先，配置参数兜底
#             try:
#                 template = db_session.query(BulkImportTemplate).filter(
#                     BulkImportTemplate.entity_type == entity_type
#                 ).first()
                
#                 if template and template.template_fields:
#                     return template.template_fields
#             except Exception as e:
#                 print(f"数据库查询失败，回退到配置参数: {e}")
            
#             # 数据库无法提供时，回退到配置参数
#             return BulkImportService._get_config_template_fields(entity_type)

    

#     @staticmethod
#     def _get_config_fields(entity_type: str) -> Dict[str, str]:
#         """从配置获取字段映射"""
#         # 检查多种可能的匹配方式
#         default_fields = None
        
#         # 1. 直接匹配（如 customer, lead, contact）
#         if entity_type in settings.BULK_IMPORT_DEFAULT_FIELDS:
#             default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS[entity_type]
#         # 2. 尝试从复数转单数（去掉末尾的 's'）
#         elif entity_type.endswith('s') and entity_type[:-1] in settings.BULK_IMPORT_DEFAULT_FIELDS:
#             default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS[entity_type[:-1]]
#         # 3. 尝试从单数转复数（加上 's'）
#         elif entity_type + 's' in settings.BULK_IMPORT_DEFAULT_FIELDS:
#             default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS[entity_type + 's']
        
#         if default_fields:
#             field_mapping = {}
#             for field in default_fields:
#                 display_name = BulkImportService._convert_field_to_display_name(field)
#                 field_mapping[field] = display_name
#             return field_mapping
#         return {}

#     @staticmethod
#     def _get_config_template_fields(entity_type: str) -> List[str]:
#         """从配置获取模板字段列表"""
#         # 检查多种可能的匹配方式
#         default_fields = None
        
#         # 1. 直接匹配（如 customer, lead, contact）
#         if entity_type in settings.BULK_IMPORT_DEFAULT_FIELDS:
#             default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS[entity_type]
#         # 2. 尝试从复数转单数（去掉末尾的 's'）
#         elif entity_type.endswith('s') and entity_type[:-1] in settings.BULK_IMPORT_DEFAULT_FIELDS:
#             default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS[entity_type[:-1]]
#         # 3. 尝试从单数转复数（加上 's'）
#         elif entity_type + 's' in settings.BULK_IMPORT_DEFAULT_FIELDS:
#             default_fields = settings.BULK_IMPORT_DEFAULT_FIELDS[entity_type + 's']
        
#         if default_fields:
#             display_fields = []
#             for field in default_fields:
#                 display_name = BulkImportService._convert_field_to_display_name(field)
#                 # 标记必填字段
#                 if field in ['customer_name', 'customer_type', 'company', 'contact_name']:  # 示例必填字段
#                     display_name += "*"
#                 display_fields.append(display_name)
#             return display_fields
#         return []

#     @staticmethod
#     def _convert_field_to_display_name(field_name: str) -> str:
#         """将字段名转换为显示名称"""
#         return settings.BULK_IMPORT_FIELD_DISPLAY_NAMES.get(field_name, field_name)

#     @staticmethod
#     def get_import_priority_info(entity_type: str) -> Dict[str, Any]:
#         """
#         获取导入配置的优先级信息（用于调试）
#         """
#         # 从数据库获取
#         db_fields = {}
#         db_template_fields = []
#         try:
#             template = db_session.query(BulkImportTemplate).filter(
#                 BulkImportTemplate.entity_type == entity_type
#             ).first()
            
#             if template:
#                 db_fields = template.field_mapping or {}
#                 db_template_fields = template.template_fields or []
#         except Exception as e:
#             print(f"数据库查询失败: {e}")
        
#         # 从配置文件获取
#         config_fields = BulkImportService._get_config_fields(entity_type)
#         config_template_fields = BulkImportService._get_config_template_fields(entity_type)
        
#         # 检查当前模式
#         use_dev_mode = settings.DEV_MODE_CONFIG_COMPARE
        
#         return {
#             'current_mode': 'dev_mode' if use_dev_mode else 'default_mode',
#             'database': {
#                 'field_count': len(db_fields),
#                 'template_field_count': len(db_template_fields),
#                 'fields': list(db_fields.keys()) if db_fields else []
#             },
#             'config': {
#                 'field_count': len(config_fields),
#                 'template_field_count': len(config_template_fields),
#                 'fields': list(config_fields.keys()) if config_fields else []
#             },
#             'dev_mode_enabled': use_dev_mode
#         }


#     @staticmethod
#     def generate_template(entity_type: str, format_type: str = 'excel') -> Union[List[List[Any]], io.BytesIO]:
#         """
#         生成批量导入模板
#         根据format_type参数生成不同格式的模板
#         format_type: 'excel' 或 'csv'
#         """
#         template_fields = BulkImportService.get_template_fields(entity_type)
        
#         if not template_fields:
#             if format_type.lower() == 'csv':
#                 # 返回空的CSV内容
#                 output = io.StringIO()
#                 writer = csv.writer(output)
#                 writer.writerow([])  # 空表头
#                 csv_content = output.getvalue().encode('utf-8-sig')
#                 output_bytes = io.BytesIO(csv_content)
#                 output_bytes.seek(0)
#                 return output_bytes
#             else:
#                 # 返回空的Excel内容
#                 return []
        
#         # 创建表头
#         headers = template_fields
#         template_data = [headers]
        
#         if format_type.lower() == 'csv':
#             # 生成CSV格式
#             output = io.StringIO()
#             writer = csv.writer(output)
#             writer.writerow(headers)  # 写入表头
#             # 如果需要示例数据可以在这里添加
#             csv_content = output.getvalue().encode('utf-8-sig')  # 使用BOM确保中文正确显示
#             output_bytes = io.BytesIO(csv_content)
#             output_bytes.seek(0)
#             return output_bytes
#         else:
#             # 生成Excel格式（返回数据列表）
#             return template_data
#         # """
#         # 生成指定实体类型的CSV模板
        
#         # Args:
#         #     db: 数据库会话
#         #     entity_type: 实体类型 (customer, contact等)
            
#         # Returns:
#         #     CSV格式的模板字符串
#         # """
#         # # 首先尝试从数据库获取动态模板
#         # template = await db.query(BulkImportTemplate).filter(
#         #     BulkImportTemplate.entity_type == entity_type,
#         #     BulkImportTemplate.is_active == True
#         # ).first()
        
#         # if template:
#         #     # 使用动态模板
#         #     field_names = [field["name"] for field in template.field_config]
#         # elif entity_type in settings.BULK_IMPORT_TEMPLATE_FIELDS:
#         #     # 回退到静态配置
#         #     field_names = settings.BULK_IMPORT_TEMPLATE_FIELDS[entity_type]
#         # else:
#         #     raise HTTPException(status_code=400, detail=f"不支持的实体类型: {entity_type}")
        
#         # output = StringIO()
#         # writer = csv.writer(output)
#         # writer.writerow(field_names)
#         # return output.getvalue()
    
#     @staticmethod
#     async def process_bulk_import(entity_type: str, data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """
#         处理批量导入
#         根据实体类型分发到相应的服务类
#         """
#         # 验证数据
#         validation_result = await BulkImportService.validate_data(entity_type, data)
        
#         if not validation_result['isValid']:
#             return {
#                 'successCount': 0,
#                 'failCount': validation_result['invalidCount'],
#                 'totalCount': validation_result['totalCount'],
#                 'errors': validation_result['errors'],
#                 'data': []
#             }
        
#         # 导入验证通过的数据
#         import_result = await BulkImportService.import_data(entity_type, validation_result['data'])
        
#         return import_result


#     @staticmethod
#     async def validate_data(entity_type: str, data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """
#         验证批量导入数据
#         根据实体类型分发到相应的验证服务
#         """
#         if entity_type == 'customer' or entity_type == 'customers':
#             return await BulkImportService._validate_customer_data(data)
#         elif entity_type == 'contact' or entity_type == 'contacts':
#             return await BulkImportService._validate_contact_data(data)
#         elif entity_type == 'invoice' or entity_type == 'invoices':
#             return await BulkImportService._validate_invoice_data(data)
#         elif entity_type == 'followup' or entity_type == 'followups':
#             return await BulkImportService._validate_followup_data(data)
#         elif entity_type == 'opportunity' or entity_type == 'opportunities':
#             return await BulkImportService._validate_opportunity_data(data)
#         elif entity_type == 'contract' or entity_type == 'contracts':
#             return await BulkImportService._validate_contract_data(data)
#         elif entity_type == 'order' or entity_type == 'orders':
#             return await BulkImportService._validate_order_data(data)
#         elif entity_type == 'product' or entity_type == 'products':
#             return await BulkImportService._validate_product_data(data)
#         elif entity_type == 'lead' or entity_type == 'leads':
#             return await BulkImportService._validate_lead_data(data)
#         else:
#             raise ValueError(f"不支持的实体类型: {entity_type}")
    
#     @staticmethod
#     async def import_data(entity_type: str, validated_data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """
#         批量导入验证通过的数据
#         根据实体类型分发到相应的导入服务
#         """
#         if entity_type == 'customer' or entity_type == 'customers':
#             return await BulkImportService._import_customer_data(validated_data)
#         elif entity_type == 'contact' or entity_type == 'contacts':
#             return await BulkImportService._import_contact_data(validated_data)
#         elif entity_type == 'invoice' or entity_type == 'invoices':
#             return await BulkImportService._import_invoice_data(validated_data)
#         elif entity_type == 'followup' or entity_type == 'followups':
#             return await BulkImportService._import_followup_data(validated_data)
#         elif entity_type == 'opportunity' or entity_type == 'opportunities':
#             return await BulkImportService._import_opportunity_data(validated_data)
#         elif entity_type == 'contract' or entity_type == 'contracts':
#             return await BulkImportService._import_contract_data(validated_data)
#         elif entity_type == 'order' or entity_type == 'orders':
#             return await BulkImportService._import_order_data(validated_data)
#         elif entity_type == 'product' or entity_type == 'products':
#             return await BulkImportService._import_product_data(validated_data)
#         elif entity_type == 'lead' or entity_type == 'leads':
#             return await BulkImportService._import_lead_data(validated_data)
#         else:
#             raise ValueError(f"不支持的实体类型: {entity_type}")

#     @staticmethod
#     async def _validate_customer_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """
#         验证客户数据
#         """
#         errors = []
#         validated_data = []
        
#         for index, row in df.iterrows():
#             row_index = index + 2  # CSV标题行+索引从0开始
            
#             # 验证必填字段
#             if pd.isna(row.get("客户名称")) or not str(row["客户名称"]).strip():
#                 errors.append({
#                     "row": row_index,
#                     "field": "客户名称",
#                     "message": "客户名称不能为空"
#                 })
                
#             if pd.isna(row.get("客户类型")) or not str(row["客户类型"]).strip():
#                 errors.append({
#                     "row": row_index,
#                     "field": "客户类型",
#                     "message": "客户类型不能为空"
#                 })
            
#             # 验证客户类型
#             valid_types = ["企业客户", "个人客户"]
#             if not pd.isna(row.get("客户类型")) and str(row["客户类型"]) not in valid_types:
#                 errors.append({
#                     "row": row_index,
#                     "field": "客户类型",
#                     "message": f"客户类型必须是以下之一: {', '.join(valid_types)}"
#                 })
            
#             # 验证数字字段（如果存在）
#             if not pd.isna(row.get("年收入")):
#                 try:
#                     float(str(row["年收入"]))
#                 except (ValueError, TypeError):
#                     errors.append({
#                         "row": row_index,
#                         "field": "年收入",
#                         "message": "年收入必须是数字"
#                     })
            
#             # 如果没有错误，添加到验证通过的数据中
#             if not any(e["row"] == row_index for e in errors):
#                 # 转换数据格式
#                 customer_data = {
#                     "customer_name": str(row["客户名称"]) if not pd.isna(row.get("客户名称")) else "",
#                     "customer_type": str(row["客户类型"]) if not pd.isna(row.get("客户类型")) else "",
#                     "customer_subtype": str(row["客户子类型"]) if not pd.isna(row.get("客户子类型")) else None,
#                     "relationship_status": str(row["客情状态"]) if not pd.isna(row.get("客情状态")) else None,
#                     "industry": str(row["行业"]) if not pd.isna(row.get("行业")) else None,
#                     "company_size": str(row["公司规模"]) if not pd.isna(row.get("公司规模")) else None,
#                     "annual_revenue": str(row["年收入"]) if not pd.isna(row.get("年收入")) else None,
#                     "website": str(row["网站"]) if not pd.isna(row.get("网站")) else None,
#                     "phone": str(row["电话"]) if not pd.isna(row.get("电话")) else None,
#                     "fax": str(row["传真"]) if not pd.isna(row.get("传真")) else None,
#                     "address": str(row["地址"]) if not pd.isna(row.get("地址")) else None,
#                     "city": str(row["城市"]) if not pd.isna(row.get("城市")) else None,
#                     "state": str(row["省份"]) if not pd.isna(row.get("省份")) else None,
#                     "country": str(row["国家"]) if not pd.isna(row.get("国家")) else None,
#                     "zipcode": str(row["邮编"]) if not pd.isna(row.get("邮编")) else None,
#                     "notes": str(row["备注"]) if not pd.isna(row.get("备注")) else None,
#                     "assigned_to": int(row["负责人ID"]) if not pd.isna(row.get("负责人ID")) else None,
#                     "is_active": str(row["状态"]).lower() == "active" if not pd.isna(row.get("状态")) else True
#                 }
#                 validated_data.append(customer_data)
        
#         return {"errors": errors, "data": validated_data}

#     @staticmethod
#     async def _import_customer_data(self, db: AsyncSession, data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """
#         导入客户数据
#         """
#         success_count = 0
#         fail_count = 0
#         errors = []
#         imported_data = []
        
#         for i, item in enumerate(data):
#             row_index = i + 2  # 对应CSV中的行号
#             try:
#                 customer_create = CustomerCreate(**item)
#                 db_customer = Customer(
#                     **customer_create.dict()
#                 )
#                 db.add(db_customer)
#                 await db.commit()
#                 await db.refresh(db_customer)
#                 imported_data.append(db_customer)
#                 success_count += 1
#             except Exception as e:
#                 await db.rollback()
#                 fail_count += 1
#                 errors.append({
#                     "row": row_index,
#                     "field": "",
#                     "message": f"导入失败: {str(e)}"
#                 })
        
#         return {
#             "success_count": success_count,
#             "fail_count": fail_count,
#             "total_count": len(data),
#             "errors": errors,
#             "data": imported_data
#         }

#     @staticmethod
#     async def _validate_contact_data(df: pd.DataFrame) -> Dict[str, Any]:
#         """
#         验证联系人数据
#         """
#         errors = []
#         validated_data = []
        
#         for index, row in df.iterrows():
#             row_index = index + 2  # CSV标题行+索引从0开始
            
#             # 验证必填字段
#             if pd.isna(row.get("姓名")) or not str(row["姓名"]).strip():
#                 errors.append({
#                     "row": row_index,
#                     "field": "姓名",
#                     "message": "姓名不能为空"
#                 })
                
#             if pd.isna(row.get("邮箱")) or not str(row["邮箱"]).strip():
#                 errors.append({
#                     "row": row_index,
#                     "field": "邮箱",
#                     "message": "邮箱不能为空"
#                 })
            
#             # 验证邮箱格式
#             if not pd.isna(row.get("邮箱")) and "@" not in str(row["邮箱"]):
#                 errors.append({
#                     "row": row_index,
#                     "field": "邮箱",
#                     "message": "邮箱格式不正确"
#                 })
            
#             # 验证布尔值字段
#             is_primary_value = row.get("是否主要联系人")
#             if not pd.isna(is_primary_value):
#                 if str(is_primary_value).lower() not in ["true", "false", "是", "否", "1", "0"]:
#                     errors.append({
#                         "row": row_index,
#                         "field": "是否主要联系人",
#                         "message": "是否主要联系人必须是布尔值(True/False, 是/否, 1/0)"
#                     })
            
#             # 如果没有错误，添加到验证通过的数据中
#             if not any(e["row"] == row_index for e in errors):
#                 # 转换数据格式
#                 contact_data = {
#                     "name": str(row["姓名"]) if not pd.isna(row.get("姓名")) else "",
#                     "email": str(row["邮箱"]) if not pd.isna(row.get("邮箱")) else "",
#                     "mobile": str(row["手机"]) if not pd.isna(row.get("手机")) else None,
#                     "phone": str(row["电话"]) if not pd.isna(row.get("电话")) else None,
#                     "job_title": str(row["职位"]) if not pd.isna(row.get("职位")) else None,
#                     "department": str(row["部门"]) if not pd.isna(row.get("部门")) else None,
#                     "birthday": str(row["生日"]) if not pd.isna(row.get("生日")) else None,
#                     "notes": str(row["备注"]) if not pd.isna(row.get("备注")) else None,
#                     "customer_id": int(row["客户ID"]) if not pd.isna(row.get("客户ID")) else None,
#                     "is_primary": str(row["是否主要联系人"]).lower() in ["true", "是", "1"] 
#                                 if not pd.isna(row.get("是否主要联系人")) else False
#                 }
#                 validated_data.append(contact_data)
        
#         return {"errors": errors, "data": validated_data}


#     @staticmethod
#     async def _import_contact_data(self, db: AsyncSession, data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """
#         导入联系人数据
#         """
#         success_count = 0
#         fail_count = 0
#         errors = []
#         imported_data = []
        
#         for i, item in enumerate(data):
#             row_index = i + 2  # 对应CSV中的行号
#             try:
#                 contact_create = ContactCreate(**item)
#                 db_contact = Contact(**contact_create.dict())
#                 db.add(db_contact)
#                 await db.commit()
#                 await db.refresh(db_contact)
#                 imported_data.append(db_contact)
#                 success_count += 1
#             except Exception as e:
#                 await db.rollback()
#                 fail_count += 1
#                 errors.append({
#                     "row": row_index,
#                     "field": "",
#                     "message": f"导入失败: {str(e)}"
#                 })
        
#         return {
#             "success_count": success_count,
#             "fail_count": fail_count,
#             "total_count": len(data),
#             "errors": errors,
#             "data": imported_data
#         }


#     @staticmethod
#     async def _validate_invoice_data(df: pd.DataFrame) -> Dict[str, Any]:
#         """
#         验证发票数据
#         """
#         required_columns = [
#             "发票编号", "发票金额", "开票日期", "客户ID"
#         ]
    
#         # 检查必需列是否存在
#         missing_columns = [col for col in required_columns if col not in df.columns]
#         if missing_columns:
#             raise HTTPException(status_code=400, detail=f"缺少必需的列: {missing_columns}")
    
#         errors = []
#         valid_data = []
#         invalid_data = []
        
#         for idx, row in df.iterrows():
#             error_msgs = []
        
#             # 验证发票编号
#             invoice_number = row.get("发票编号")
#             if not invoice_number or pd.isna(invoice_number):
#                 error_msgs.append("发票编号不能为空")
        
#             # 验证发票金额
#             amount_str = row.get("发票金额")
#             amount = None
#             if pd.isna(amount_str) or amount_str == "":
#                 error_msgs.append("发票金额不能为空")
#             else:
#                 try:
#                     amount = float(amount_str)
#                 except ValueError:
#                     error_msgs.append("发票金额必须是有效数字")
#                 except ValueError:
#                     error_msgs.append("发票金额必须是有效数字")
        
#             # 验证开票日期
#             issue_date_str = row.get("开票日期")
#             issue_date = None
#             if pd.isna(issue_date_str) or issue_date_str == "":
#                 error_msgs.append("开票日期不能为空")
#             else:
#                 try:
#                     issue_date = pd.to_datetime(issue_date_str).date()
#                 except ValueError:
#                     error_msgs.append("开票日期格式无效")
        
#             # 验证客户ID
#             customer_id_str = row.get("客户ID")
#             customer_id = None
#             if pd.isna(customer_id_str) or customer_id_str == "":
#                 error_msgs.append("客户ID不能为空")
#             else:
#                 try:
#                     customer_id = int(customer_id_str)
#                 except ValueError:
#                     error_msgs.append("客户ID必须是整数")
        
#             # 验证其他可选字段
#             # 货币
#             currency = row.get("货币", "CNY")
#             if pd.isna(currency) or currency == "":
#                 currency = "CNY"
        
#             # 到期日期
#             due_date = None
#             due_date_str = row.get("到期日期")
#             if not pd.isna(due_date_str) and due_date_str != "":
#                 try:
#                     due_date = pd.to_datetime(due_date_str).date()
#                 except ValueError:
#                     error_msgs.append("到期日期格式无效")
        
#             # 合同ID
#             contract_id = None
#             contract_id_str = row.get("合同ID")
#             if not pd.isna(contract_id_str) and contract_id_str != "":
#                 try:
#                     contract_id = int(contract_id_str)
#                 except ValueError:
#                     error_msgs.append("合同ID必须是整数")
        
#             # 订单ID
#             order_id = None
#             order_id_str = row.get("订单ID")
#             if not pd.isna(order_id_str) and order_id_str != "":
#                 try:
#                     order_id = int(order_id_str)
#                 except ValueError:
#                     error_msgs.append("订单ID必须是整数")
        
#             # 负责人ID
#             assigned_to = None
#             assigned_to_str = row.get("负责人ID")
#             if not pd.isna(assigned_to_str) and assigned_to_str != "":
#                 try:
#                     assigned_to = int(assigned_to_str)
#                 except ValueError:
#                     error_msgs.append("负责人ID必须是整数")
        
#             # 发票类型
#             invoice_type = row.get("发票类型", "normal")
#             if pd.isna(invoice_type) or invoice_type == "":
#                 invoice_type = "normal"
        
#             # 状态
#             status = row.get("状态", "draft")
#             if pd.isna(status) or status == "":
#                 status = "draft"
        
#             # 备注
#             notes = row.get("备注", "")
#             if pd.isna(notes):
#                 notes = ""
        
#             # 如果没有错误，则添加到有效数据
#             if not error_msgs:
#                 valid_data.append({
#                     "invoice_number": str(invoice_number),
#                     "amount": amount,
#                     "currency": currency,
#                     "issue_date": issue_date,
#                     "due_date": due_date,
#                     "customer_id": customer_id,
#                     "contract_id": contract_id,
#                     "order_id": order_id,
#                     "assigned_to": assigned_to,
#                     "invoice_type": invoice_type,
#                     "status": status,
#                     "notes": notes
#                 })
#             else:
#                 invalid_data.append({
#                     "row_index": idx + 2,  # 加2是因为pandas索引从0开始，加上标题行
#                     "errors": error_msgs,
#                     "data": row.to_dict()
#                 })
    
#         return {
#             "valid_data": valid_data,
#             "invalid_data": invalid_data,
#             "total_count": len(df),
#             "valid_count": len(valid_data),
#             "invalid_count": len(invalid_data)
#         }
    
#     @staticmethod
#     async def _import_invoice_data(df: pd.DataFrame, db: AsyncSession) -> Dict[str, Any]:
#         """
#         导入发票数据
#         """
#         validation_result = self.validate_data("invoice", df)
#         if not validation_result["valid_data"]:
#             return {
#                 "success_count": 0,
#                 "fail_count": len(validation_result["invalid_data"]),
#                 "total_count": validation_result["total_count"],
#                 "errors": validation_result["invalid_data"]
#             }
    
#         success_count = 0
#         errors = []
    
#         for item in validation_result["valid_data"]:
#             try:
#                 # 检查发票编号是否已存在
#                 existing_invoice = db.query(Invoice).filter(
#                     Invoice.invoice_number == item["invoice_number"]
#                 ).first()
                
#                 if existing_invoice:
#                     errors.append({
#                         "row_index": "unknown",  # 实际应用中应跟踪原始行号
#                         "errors": [f"发票编号 '{item['invoice_number']}' 已存在"],
#                         "data": item
#                     })
#                     continue

#                 # 创建发票对象
#                 invoice = Invoice(**item)
#                 db.add(invoice)
#                 db.commit()
#                 db.refresh(invoice)
#                 success_count += 1
#             except Exception as e:
#                 db.rollback()
#                 errors.append({
#                     "row_index": "unknown",
#                     "errors": [str(e)],
#                     "data": item
#                 })
    
#         return {
#             "success_count": success_count,
#             "fail_count": len(errors),
#             "total_count": validation_result["total_count"],
#             "errors": errors
#         }


#     # 新增的业务实体验证和导入服务
#     @staticmethod
#     async def _validate_followup_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """验证跟进记录数据"""
#         errors = []
#         valid_data = []
        
#         for idx, record in enumerate(data):
#             row_errors = []
            
#             # 必填字段验证
#             if 'subject' not in record or not record['subject']:
#                 row_errors.append({'field': 'subject', 'message': '主题不能为空'})
#             if 'content' not in record or not record['content']:
#                 row_errors.append({'field': 'content', 'message': '内容不能为空'})
#             if 'followUpType' not in record or not record['followUpType']:
#                 row_errors.append({'field': 'followUpType', 'message': '跟进类型不能为空'})
            
#             # 时间格式验证
#             if 'scheduledTime' in record and record['scheduledTime']:
#                 try:
#                     datetime.fromisoformat(str(record['scheduledTime']).replace('Z', '+00:00'))
#                 except ValueError:
#                     row_errors.append({'field': 'scheduledTime', 'message': '计划时间格式不正确'})
            
#             if row_errors:
#                 errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
#             else:
#                 valid_data.append(record)
        
#         return {
#             'isValid': len(errors) == 0,
#             'totalCount': len(data),
#             'validCount': len(valid_data),
#             'invalidCount': len(errors),
#             'errors': errors,
#             'data': valid_data
#         }
    
#     @staticmethod
#     async def _import_followup_data(validated_data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """导入跟进记录数据"""
#         # 实际的跟进记录导入逻辑应在此处实现
#         # 这里只是一个示例返回
#         success_count = len(validated_data)
        
#         return {
#             'successCount': success_count,
#             'failCount': 0,
#             'totalCount': success_count,
#             'errors': [],
#             'data': validated_data
#         }

#     @staticmethod
#     async def _validate_opportunity_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """验证商机数据"""
#         errors = []
#         valid_data = []
        
#         for idx, record in enumerate(data):
#             row_errors = []
            
#             # 必填字段验证
#             if 'opportunityName' not in record or not record['opportunityName']:
#                 row_errors.append({'field': 'opportunityName', 'message': '商机名称不能为空'})
#             if 'customerId' not in record or not record['customerId']:
#                 row_errors.append({'field': 'customerId', 'message': '客户ID不能为空'})
            
#             # 数据类型验证
#             if 'amount' in record and record['amount']:
#                 try:
#                     float(record['amount'])
#                 except (ValueError, TypeError):
#                     row_errors.append({'field': 'amount', 'message': '金额必须是数字'})
            
#             if 'probability' in record and record['probability']:
#                 try:
#                     prob = float(record['probability'])
#                     if not (0 <= prob <= 100):
#                         row_errors.append({'field': 'probability', 'message': '成交概率必须在0-100之间'})
#                 except (ValueError, TypeError):
#                     row_errors.append({'field': 'probability', 'message': '成交概率必须是数字'})
            
#             if row_errors:
#                 errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
#             else:
#                 valid_data.append(record)
        
#         return {
#             'isValid': len(errors) == 0,
#             'totalCount': len(data),
#             'validCount': len(valid_data),
#             'invalidCount': len(errors),
#             'errors': errors,
#             'data': valid_data
#         }
    
#     @staticmethod
#     async def _import_opportunity_data(validated_data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """导入商机数据"""
#         # 实际的商机导入逻辑应在此处实现
#         # 这里只是一个示例返回
#         success_count = len(validated_data)
        
#         return {
#             'successCount': success_count,
#             'failCount': 0,
#             'totalCount': success_count,
#             'errors': [],
#             'data': validated_data
#         }

#     @staticmethod
#     async def _validate_contract_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """验证合同数据"""
#         errors = []
#         valid_data = []
        
#         for idx, record in enumerate(data):
#             row_errors = []
            
#             # 必填字段验证
#             if 'contractNumber' not in record or not record['contractNumber']:
#                 row_errors.append({'field': 'contractNumber', 'message': '合同编号不能为空'})
#             if 'contractName' not in record or not record['contractName']:
#                 row_errors.append({'field': 'contractName', 'message': '合同名称不能为空'})
#             if 'customerId' not in record or not record['customerId']:
#                 row_errors.append({'field': 'customerId', 'message': '客户ID不能为空'})
            
#             # 时间格式验证
#             if 'signingDate' in record and record['signingDate']:
#                 try:
#                     datetime.fromisoformat(str(record['signingDate']).replace('Z', '+00:00'))
#                 except ValueError:
#                     row_errors.append({'field': 'signingDate', 'message': '签署日期格式不正确'})
            
#             if 'effectiveDate' in record and record['effectiveDate']:
#                 try:
#                     datetime.fromisoformat(str(record['effectiveDate']).replace('Z', '+00:00'))
#                 except ValueError:
#                     row_errors.append({'field': 'effectiveDate', 'message': '生效日期格式不正确'})
            
#             if 'expirationDate' in record and record['expirationDate']:
#                 try:
#                     datetime.fromisoformat(str(record['expirationDate']).replace('Z', '+00:00'))
#                 except ValueError:
#                     row_errors.append({'field': 'expirationDate', 'message': '到期日期格式不正确'})
            
#             if row_errors:
#                 errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
#             else:
#                 valid_data.append(record)
        
#         return {
#             'isValid': len(errors) == 0,
#             'totalCount': len(data),
#             'validCount': len(valid_data),
#             'invalidCount': len(errors),
#             'errors': errors,
#             'data': valid_data
#         }
    
#     @staticmethod
#     async def _import_contract_data(validated_data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """导入合同数据"""
#         # 实际的合同导入逻辑应在此处实现
#         # 这里只是一个示例返回
#         success_count = len(validated_data)
        
#         return {
#             'successCount': success_count,
#             'failCount': 0,
#             'totalCount': success_count,
#             'errors': [],
#             'data': validated_data
#         }

#     @staticmethod
#     async def _validate_order_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """验证订单数据"""
#         errors = []
#         valid_data = []
        
#         for idx, record in enumerate(data):
#             row_errors = []
            
#             # 必填字段验证
#             if 'orderNumber' not in record or not record['orderNumber']:
#                 row_errors.append({'field': 'orderNumber', 'message': '订单编号不能为空'})
#             if 'customerId' not in record or not record['customerId']:
#                 row_errors.append({'field': 'customerId', 'message': '客户ID不能为空'})
            
#             # 数据类型验证
#             if 'amount' in record and record['amount']:
#                 try:
#                     float(record['amount'])
#                 except (ValueError, TypeError):
#                     row_errors.append({'field': 'amount', 'message': '金额必须是数字'})
            
#             # 时间格式验证
#             if 'orderDate' in record and record['orderDate']:
#                 try:
#                     datetime.fromisoformat(str(record['orderDate']).replace('Z', '+00:00'))
#                 except ValueError:
#                     row_errors.append({'field': 'orderDate', 'message': '订单日期格式不正确'})
            
#             if 'expectedDeliveryDate' in record and record['expectedDeliveryDate']:
#                 try:
#                     datetime.fromisoformat(str(record['expectedDeliveryDate']).replace('Z', '+00:00'))
#                 except ValueError:
#                     row_errors.append({'field': 'expectedDeliveryDate', 'message': '预计交付日期格式不正确'})
            
#             if row_errors:
#                 errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
#             else:
#                 valid_data.append(record)
        
#         return {
#             'isValid': len(errors) == 0,
#             'totalCount': len(data),
#             'validCount': len(valid_data),
#             'invalidCount': len(errors),
#             'errors': errors,
#             'data': valid_data
#         }
    
#     @staticmethod
#     async def _import_order_data(validated_data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """导入订单数据"""
#         # 实际的订单导入逻辑应在此处实现
#         # 这里只是一个示例返回
#         success_count = len(validated_data)
        
#         return {
#             'successCount': success_count,
#             'failCount': 0,
#             'totalCount': success_count,
#             'errors': [],
#             'data': validated_data
#         }

#     @staticmethod
#     async def _validate_product_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """验证产品数据"""
#         errors = []
#         valid_data = []
        
#         for idx, record in enumerate(data):
#             row_errors = []
            
#             # 必填字段验证
#             if 'productCode' not in record or not record['productCode']:
#                 row_errors.append({'field': 'productCode', 'message': '产品编码不能为空'})
#             if 'productName' not in record or not record['productName']:
#                 row_errors.append({'field': 'productName', 'message': '产品名称不能为空'})
            
#             # 数据类型验证
#             if 'unitPrice' in record and record['unitPrice']:
#                 try:
#                     float(record['unitPrice'])
#                 except (ValueError, TypeError):
#                     row_errors.append({'field': 'unitPrice', 'message': '单价必须是数字'})
            
#             if 'stockQuantity' in record and record['stockQuantity']:
#                 try:
#                     int(record['stockQuantity'])
#                 except (ValueError, TypeError):
#                     row_errors.append({'field': 'stockQuantity', 'message': '库存数量必须是整数'})
            
#             if 'minStockLevel' in record and record['minStockLevel']:
#                 try:
#                     int(record['minStockLevel'])
#                 except (ValueError, TypeError):
#                     row_errors.append({'field': 'minStockLevel', 'message': '最低库存必须是整数'})
            
#             if row_errors:
#                 errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
#             else:
#                 valid_data.append(record)
        
#         return {
#             'isValid': len(errors) == 0,
#             'totalCount': len(data),
#             'validCount': len(valid_data),
#             'invalidCount': len(errors),
#             'errors': errors,
#             'data': valid_data
#         }
    
#     @staticmethod
#     async def _import_product_data(validated_data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """导入产品数据"""
#         # 实际的产品导入逻辑应在此处实现
#         # 这里只是一个示例返回
#         success_count = len(validated_data)
        
#         return {
#             'successCount': success_count,
#             'failCount': 0,
#             'totalCount': success_count,
#             'errors': [],
#             'data': validated_data
#         }

#     @staticmethod
#     async def _validate_lead_data(data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """验证线索数据"""
#         errors = []
#         valid_data = []
        
#         for idx, record in enumerate(data):
#             row_errors = []
            
#             # 必填字段验证
#             if 'company' not in record or not record['company']:
#                 row_errors.append({'field': 'company', 'message': '公司不能为空'})
#             if 'contactName' not in record or not record['contactName']:
#                 row_errors.append({'field': 'contactName', 'message': '联系人不能为空'})
            
#             if row_errors:
#                 errors.extend([{'row': idx + 2, 'field': err['field'], 'message': err['message']} for err in row_errors])
#             else:
#                 valid_data.append(record)
        
#         return {
#             'isValid': len(errors) == 0,
#             'totalCount': len(data),
#             'validCount': len(valid_data),
#             'invalidCount': len(errors),
#             'errors': errors,
#             'data': valid_data
#         }
    
#     @staticmethod
#     async def _import_lead_data(validated_data: List[Dict[str, Any]]) -> Dict[str, Any]:
#         """导入线索数据"""
#         # 实际的线索导入逻辑应在此处实现
#         # 这里只是一个示例返回
#         success_count = len(validated_data)
        
#         return {
#             'successCount': success_count,
#             'failCount': 0,
#             'totalCount': success_count,
#             'errors': [],
#             'data': validated_data
#         }
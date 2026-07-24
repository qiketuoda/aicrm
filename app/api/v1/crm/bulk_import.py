from fastapi import APIRouter, Depends, UploadFile, File, Query, HTTPException, Body
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Dict, Any, Optional, Union
from io import StringIO, BytesIO
import pandas as pd
import io
import logging
import csv
from app.core.config import settings

from app.database import get_db
from app.services.crm.bulk_import_service import BulkImportService
from app.models import User
from app.api.auth import get_current_active_user

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/crm/bulk-import", tags=["批量导入"])





@router.get("/template/{entity_type}")
async def download_template(
    entity_type: str,
    format_type: str = Query(default='excel', description='模板格式: excel 或 csv'),
    current_user: User = Depends(get_current_active_user),
    db:AsyncSession = Depends(get_db)
):
    """
    下载批量导入模板
    根据format_type参数生成Excel或CSV格式的模板
    """
    try:
        # 使用BulkImportService生成模板
        template_result = BulkImportService.generate_template(entity_type, format_type.lower())
        
        if format_type.lower() == 'csv':
            # CSV格式：template_result是BytesIO对象
            if isinstance(template_result, BytesIO):
                return StreamingResponse(
                    template_result,
                    media_type='text/csv; charset=utf-8',
                    headers={
                        'Content-Disposition': f'attachment; filename="{entity_type}_template.csv"'
                    }
                )
            else:
                raise HTTPException(status_code=404, detail=f"CSV模板生成失败: {entity_type}")
        else:
            # Excel格式：template_result是BytesIO对象
            if isinstance(template_result, BytesIO):
                return StreamingResponse(
                    template_result,
                    media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    headers={
                        'Content-Disposition': f'attachment; filename="{entity_type}_template.xlsx"'
                    }
                )
            elif isinstance(template_result, list) and len(template_result) > 0:
                # 兼容旧版本：如果返回的是数据列表，手动创建Excel文件
                # 使用openpyxl直接创建Excel文件
                output = BytesIO()
                try:
                    from openpyxl import Workbook
                    
                    # 创建工作簿
                    wb = Workbook()
                    ws = wb.active
                    if ws is not None:
                        ws.title = '模板'
                    
                    # 写入数据
                    for row_idx, row_data in enumerate(template_result, 1):
                        for col_idx, cell_value in enumerate(row_data, 1):
                            if ws is not None:
                                ws.cell(row=row_idx, column=col_idx, value=cell_value)
                    
                    # 保存到BytesIO
                    wb.save(output)
                    output.seek(0)
                except Exception as e:
                    raise HTTPException(status_code=500, detail=f"Excel生成失败: {str(e)}")
                
                output.seek(0)
                
                return StreamingResponse(
                    output,
                    media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    headers={
                        'Content-Disposition': f'attachment; filename="{entity_type}_template.xlsx"'
                    }
                )
            else:
                raise HTTPException(status_code=404, detail=f"Excel模板生成失败: {entity_type}")
                
    except HTTPException:
        # 重新抛出HTTP异常
        raise
    except Exception as e:
        print(f"下载模板错误: {str(e)}")
        raise HTTPException(status_code=500, detail=f"下载模板失败: {str(e)}")




@router.post("/validate/{entity_type}",
             summary="验证导入数据",
             description="验证上传的CSV文件或JSON数据中的数据")
async def validate_import_data(
    entity_type: str,
    file: Optional[UploadFile] = File(None),
    request_data: Optional[Dict[str, Any]] = Body(None, embed=True),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    验证上传的CSV文件或JSON数据中的数据
    
    Args:
        entity_type: 实体类型
        file: 上传的CSV文件
        data: 以JSON格式发送的数据
        db: 数据库会话
        current_user: 当前用户
    """
    try:
        df = None
        
        # 处理文件上传
        if file and file.filename:
            # 使用服务层方法解析文件
            df = await BulkImportService.parse_file(file)
        # 处理前端发送的 { data: [...] } 格式
        elif request_data and 'data' in request_data:
            # 从请求体中提取data字段
            logger.info(f"处理请求体数据，数据条数: {len(request_data['data'])}")
            df = pd.DataFrame(request_data['data'])
        # 处理直接发送的JSON数据
        elif request_data and isinstance(request_data, list):
            # 直接使用列表数据
            logger.info(f"处理直接发送的JSON数据，数据条数: {len(request_data)}")
            df = pd.DataFrame(request_data)
        else:
            raise HTTPException(status_code=400, detail="请提供文件或数据")
        
        # 验证数据
        # 将DataFrame转换为字典列表
        data_list = df.to_dict('records')
        logger.info(f"准备验证数据，数据条数: {len(data_list)}")
        logger.info(f"前3条记录: {data_list[:3]}")
        
        # 打印完整的DataFrame信息
        logger.info(f"DataFrame列名: {list(df.columns)}")
        logger.info(f"DataFrame形状: {df.shape}")
        if len(df) > 0:
            logger.info(f"DataFrame前2行:\n{df.head(2)}")
        
        # 检查字段匹配情况
        try:
            # 获取所有列名
            csv_columns = list(df.columns)
            logger.info(f"CSV文件包含字段: {csv_columns}")
            
            # 检查必填字段
            required_fields = []
            if entity_type == 'customer' or entity_type == 'customers':
                required_fields = ['customer_name', 'customer_type', 'address']
            elif entity_type == 'contact' or entity_type == 'contacts':
                required_fields = ['name', 'customer_id']
            elif entity_type == 'invoice' or entity_type == 'invoices':
                required_fields = ['invoice_number', 'amount', 'customer_id']
            elif entity_type == 'followup' or entity_type == 'followups':
                required_fields = ['subject', 'content', 'follow_up_type']
            elif entity_type == 'opportunity' or entity_type == 'opportunities':
                required_fields = ['opportunity_name', 'customer_id']
            elif entity_type == 'contract' or entity_type == 'contracts':
                required_fields = ['contract_number', 'contract_name', 'customer_id', 'amount']
            elif entity_type == 'order' or entity_type == 'orders':
                required_fields = ['order_number', 'amount', 'customer_id']
            elif entity_type == 'product' or entity_type == 'products':
                required_fields = ['product_code', 'product_name', 'unit_price']
            elif entity_type == 'lead' or entity_type == 'leads':
                required_fields = ['name', 'company']
            
            logger.info(f"必填字段: {required_fields}")
            
            # 清理列名
            clean_columns = []
            for col in csv_columns:
                # 移除*标记
                clean_col = col.replace('*', '').strip()
                # 移除空格
                clean_col = clean_col.replace(' ', '')
                clean_columns.append(clean_col)
            
            logger.info(f"清理后列名: {clean_columns}")
            
            # 检查字段映射
            missing_required_fields = []
            missing_display_names = []
            
            # 创建字段映射字典：中文显示名称 -> 英文字段名
            display_name_to_field = {v: k for k, v in settings.BULK_IMPORT_FIELD_DISPLAY_NAMES.items()}
            
            # 收集所有找到的字段
            found_fields = set()
            
            # 对于每个CSV列名，查找对应的英文字段名
            for csv_field in csv_columns:
                # 移除可能的*标记和空格
                clean_csv_field = csv_field.replace('*', '').strip().replace(' ', '')
                
                # 查找对应的英文字段名
                for display_name, field in display_name_to_field.items():
                    if display_name in clean_csv_field or clean_csv_field in display_name:
                        found_fields.add(field)
                        logger.info(f"找到字段匹配: {csv_field} -> {field}")
                        break
                
                # 如果没有找到匹配的中文显示名称，尝试直接匹配英文字段名
                if not found_fields:
                    for field in required_fields:
                        if field in clean_csv_field:
                            found_fields.add(field)
                            logger.info(f"找到字段匹配: {csv_field} -> {field}")
                            break
            
            # 检查每个必填字段是否找到
            for field in required_fields:
                if field not in found_fields:
                    missing_required_fields.append(field)
                    display_name = settings.BULK_IMPORT_FIELD_DISPLAY_NAMES.get(field, field)
                    missing_display_names.append(display_name)
                    logger.warning(f"未找到字段: {field} ({display_name})")
            
            # 打印CSV列名和必填字段，用于调试
            logger.info(f"CSV文件列名: {csv_columns}")
            logger.info(f"必填字段: {required_fields}")
            logger.info(f"字段映射: {display_name_to_field}")
            
            if missing_required_fields:
                logger.warning(f"缺少必填字段: {missing_required_fields}")
                logger.warning(f"对应的中文表头: {missing_display_names}")
                # 返回字段不匹配的错误
                return {
                    "is_valid": False,
                    "total_count": len(df),
                    "valid_count": 0,
                    "invalid_count": len(df),
                    "errors": [{
                        "row": 1,
                        "field": "field_mismatch",
                        "message": f"缺少必填字段: {', '.join(missing_display_names)}"
                    }],
                    "data": []
                }
            
            # 执行验证
            validation_result = await BulkImportService.validate_data(entity_type, data_list, db)
            logger.info(f"验证完成，有效数据: {len(validation_result['data'])}, 错误数据: {len(validation_result['errors'])}")
            if validation_result['errors']:
                logger.warning(f"验证错误: {validation_result['errors']}")
        except Exception as e:
            logger.error(f"验证数据时出错: {str(e)}", exc_info=True)
            raise
        
        return {
            "is_valid": len(validation_result["errors"]) == 0,
            "total_count": len(df),
            "valid_count": len(validation_result["data"]),
            "invalid_count": len(validation_result["errors"]),
            "errors": validation_result["errors"],
            "data": validation_result["data"]
        }
    except pd.errors.EmptyDataError:
        raise HTTPException(status_code=400, detail="数据为空")
    except UnicodeDecodeError as e:
        logger.error(f"编码错误: {str(e)}")
        raise HTTPException(status_code=400, detail="文件编码错误，请确保使用UTF-8编码")
    except Exception as e:
        logger.error(f"验证数据时出错: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"验证数据时出错: {str(e)}")

@router.post("/import/{entity_type}",
             summary="导入数据",
             description="导入验证通过的CSV文件到数据库")
async def import_data(
    entity_type: str,
    file: UploadFile = File(...),
    skip_errors: bool = Query(False, description="是否跳过错误记录"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    导入CSV文件或JSON数据到数据库
    
    Args:
        entity_type: 实体类型
        file: 上传的CSV文件
        data: 以JSON格式发送的数据
        skip_errors: 是否跳过错误记录
        db: 数据库会话
        current_user: 当前用户
    """
    try:
        df = None
        
        # 添加调试日志
        logger.info(f"开始导入数据，实体类型: {entity_type}")
        logger.info(f"文件: {file.filename if file else 'None'}")
        # logger.info(f"数据: {data}")
        # logger.info(f"请求数据: {request_data}")
        
        # 处理文件上传
        logger.info("处理文件上传")
        df = await BulkImportService.parse_file(file)
        
        # 验证数据
        # 将DataFrame转换为字典列表
        data_list = df.to_dict('records')
        logger.info(f"转换为字典列表成功，记录数: {len(data_list)}")
        logger.info(f"前5条记录: {data_list[:5]}")
        
        try:
            validation_result = await BulkImportService.validate_data(entity_type, data_list, db)
            logger.info(f"验证完成，结果: {validation_result}")
        except Exception as e:
            logger.error(f"验证数据时出错: {str(e)}")
            raise
        
        # 如果有错误且不跳过错误，则返回错误信息
        if validation_result["errors"] and not skip_errors:
            return {
                "success_count": 0,
                "fail_count": len(df),
                "total_count": len(df),
                "errors": validation_result["errors"],
                "data": []
            }
        
        # 导入数据
        import_result = await BulkImportService.import_data(entity_type, validation_result["data"], db, current_user)
        
        # 确保返回的是字典类型
        if isinstance(import_result, dict):
            return import_result
        else:
            return {"success_count": 0, "fail_count": 0, "total_count": 0, "errors": [], "data": []}
        
    except pd.errors.EmptyDataError:
        raise HTTPException(status_code=400, detail="数据为空")
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="文件编码错误，请确保使用UTF-8编码")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"导入数据时出错: {str(e)}")


# ============================================================
# TRAE / Workbuddy 企业身份批量导入
# ============================================================

from app.services.enterprise_identity_service import EnterpriseIdentityService


@router.get("/enterprise/template", tags=["企业身份导入"])
async def download_enterprise_identity_template(
    format_type: str = Query(default='excel', description='模板格式: excel 或 csv'),
    current_user: User = Depends(get_current_active_user),
):
    """
    下载企业用户身份导入模板

    模板字段:
    - 企业平台: trae 或 codebuddy
    - 企业用户ID: TRAE/Workbuddy中的用户ID
    - 企业邮箱: 企业版中的邮箱（可选）
    - 手机号: CRM用户手机号，用于匹配（国内默认主匹配键）
    - 邮箱: CRM用户邮箱，用于匹配（备用匹配键）

    导入逻辑: 按手机号 → 邮箱查询CRM用户，找到则绑定企业身份
    """
    template_data = EnterpriseIdentityService.get_import_template_download()
    header, example = template_data[0], template_data[1]

    if format_type.lower() == 'csv':
        output = StringIO()
        writer = csv.writer(output)
        writer.writerow(header)
        writer.writerow(example)
        output.seek(0)

        return StreamingResponse(
            iter([output.getvalue()]),
            media_type='text/csv; charset=utf-8-sig',
            headers={
                'Content-Disposition': 'attachment; filename="enterprise_identity_template.csv"'
            }
        )
    else:
        # Excel格式
        output = BytesIO()
        try:
            from openpyxl import Workbook
            wb = Workbook()
            ws = wb.active
            assert ws is not None
            ws.title = "企业身份导入模板"
            ws.append(header)
            ws.append(example)

            # 调整列宽
            for col_idx in range(1, len(header) + 1):
                ws.column_dimensions[chr(64 + col_idx)].width = 20

            # 为表头设置样式（加粗）
            from openpyxl.styles import Font
            for cell in ws[1]:
                cell.font = Font(bold=True)

            wb.save(output)
            output.seek(0)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Excel生成失败: {str(e)}")

        return StreamingResponse(
            output,
            media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            headers={
                'Content-Disposition': 'attachment; filename="enterprise_identity_template.xlsx"'
            }
        )


@router.post("/enterprise/import", tags=["企业身份导入"])
async def import_enterprise_identity(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """
    批量导入企业用户身份绑定

    上传CSV或Excel文件，按手机号/邮箱匹配CRM用户并绑定TRAE/Workbuddy企业身份。

    文件格式要求:
    - CSV: 使用UTF-8编码，列名与模板一致
    - Excel: 第一个sheet包含数据

    返回:
    - total: 总行数
    - success: 成功绑定数
    - failed: 失败数
    - errors: 失败详情列表
    """
    if not file.filename:
        raise HTTPException(status_code=400, detail="请上传文件")

    # 检查文件类型
    ext = file.filename.rsplit('.', 1)[-1].lower() if '.' in file.filename else ''
    if ext not in ('csv', 'xlsx', 'xls'):
        raise HTTPException(
            status_code=400,
            detail=f"不支持的文件格式 '{ext}'，请上传 CSV 或 Excel (.xlsx/.xls) 文件"
        )

    try:
        content = await file.read()
        rows = []

        if ext == 'csv':
            # 解析CSV
            content_str = content.decode('utf-8-sig')
            reader = csv.DictReader(StringIO(content_str))
            for row in reader:
                rows.append(row)

        else:
            # 解析Excel
            df = pd.read_excel(BytesIO(content), engine='openpyxl' if ext == 'xlsx' else 'xlrd')
            columns = {}
            for col in df.columns:
                clean_col = col.strip().replace(' ', '').replace('*', '')
                columns[col] = clean_col

            # 字段名映射：中文显示名 → 英文字段名
            field_mapping = {
                f["display_name"]: f["field"]
                for f in EnterpriseIdentityService.get_import_template_fields()
            }
            # 添加英文别名支持
            field_mapping.update({
                "platform": "platform",
                "enterprise_user_id": "enterprise_user_id",
                "enterprise_email": "enterprise_email",
                "phone": "phone",
                "email": "email",
            })

            for _, row in df.iterrows():
                row_dict = {}
                for col_name, val in row.items():
                    clean_name = columns.get(str(col_name), str(col_name).strip().replace(' ', ''))
                    field = field_mapping.get(clean_name, clean_name)
                    if pd.notna(val):
                        row_dict[field] = str(val)
                    else:
                        row_dict[field] = ""
                rows.append(row_dict)

        if not rows:
            raise HTTPException(status_code=400, detail="文件中没有数据")

        # 执行批量导入
        result = await EnterpriseIdentityService.batch_import_enterprise_users(
            db=db, rows=rows, admin_user_id=getattr(current_user, 'id')
        )

        return {
            "success": True,
            "message": f"导入完成: 共{result['total']}行, 成功{result['success']}行, 失败{result['failed']}行",
            "data": result
        }

    except HTTPException:
        raise
    except pd.errors.EmptyDataError:
        raise HTTPException(status_code=400, detail="文件中没有数据")
    except Exception as e:
        logger.error(f"企业身份导入异常: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"导入处理异常: {str(e)}")


@router.post("/error-report/{entity_type}",
             summary="生成错误报告",
             description="根据验证结果生成错误报告文件")
async def generate_error_report(
    entity_type: str,
    validation_result: Dict[str, Any] = Body(...),
    format_type: str = Query(default='excel', description='报告格式: excel 或 csv'),
    current_user: User = Depends(get_current_active_user)
):
    """
    根据验证结果生成错误报告文件
    
    Args:
        entity_type: 实体类型
        validation_result: 验证结果数据
        format_type: 报告格式 (excel 或 csv)
        current_user: 当前用户
    """
    try:
        # 检查是否有错误
        errors = validation_result.get('errors', [])
        if not errors:
            raise HTTPException(status_code=400, detail="没有错误信息可生成报告")
        
        # 准备错误数据
        error_data = []
        for error in errors:
            error_row = {
                '行号': error.get('row', ''),
                '字段': error.get('field', ''),
                '错误信息': error.get('message', '')
            }
            error_data.append(error_row)
        
        if format_type.lower() == 'csv':
            # 生成CSV文件
            output = StringIO()
            fieldnames = ['行号', '字段', '错误信息']
            writer = csv.DictWriter(output, fieldnames=fieldnames)
            writer.writeheader()
            writer.writerows(error_data)
            output.seek(0)
            
            return StreamingResponse(
                StringIO(output.getvalue()),
                media_type='text/csv; charset=utf-8',
                headers={
                    'Content-Disposition': f'attachment; filename="{entity_type}_error_report.csv"'
                }
            )
        else:
            # 生成Excel文件
            output = BytesIO()
            try:
                from openpyxl import Workbook
                
                # 创建工作簿
                wb = Workbook()
                ws = wb.active
                if ws is not None:
                    ws.title = '错误报告'
                
                # 写入表头
                if ws is not None:
                    ws.append(['行号', '字段', '错误信息'])
                
                # 写入错误数据
                for error in error_data:
                    if ws is not None:
                        ws.append([error['行号'], error['字段'], error['错误信息']])
                
                # 保存到BytesIO
                wb.save(output)
                output.seek(0)
            except Exception as e:
                raise HTTPException(status_code=500, detail=f"Excel生成失败: {str(e)}")
            
            return StreamingResponse(
                output,
                media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                headers={
                    'Content-Disposition': f'attachment; filename="{entity_type}_error_report.xlsx"'
                }
            )
    except HTTPException:
        # 重新抛出HTTP异常
        raise
    except Exception as e:
        logger.error(f"生成错误报告失败: {str(e)}")
        raise HTTPException(status_code=500, detail=f"生成错误报告失败: {str(e)}")





@router.post("/validate-json/{entity_type}",
             summary="验证JSON数据",
             description="验证前端发送的JSON数据")
async def validate_data_json(
    entity_type: str,
    request_data: Dict[str, Any] = Body(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    验证前端发送的JSON数据
    
    Args:
        entity_type: 实体类型
        request_data: 包含数据的请求体，格式为 { data: [...] }
        db: 数据库会话
        current_user: 当前用户
    """
    try:
        # 处理前端发送的 { data: [...] } 格式
        if 'data' in request_data:
            # 从请求体中提取data字段
            data_list = request_data['data']
            logger.info(f"准备验证CSV JSON数据，数据条数: {len(data_list)}")
            logger.info(f"前3条记录: {data_list[:3]}")
            
            # 检查数据结构
            if data_list and isinstance(data_list[0], dict):
                logger.info(f"第一条记录的字段: {list(data_list[0].keys())}")
            
            # 执行CSV专用验证
            validation_result = await BulkImportService.validate_csv_data(entity_type, data_list, db)
            logger.info(f"验证完成，有效数据: {len(validation_result['data'])}, 错误数据: {len(validation_result['errors'])}")
            if validation_result['errors']:
                logger.warning(f"验证错误: {validation_result['errors']}")
        else:
            raise HTTPException(status_code=400, detail="请提供数据")
        
        return {
            "is_valid": validation_result["isValid"],
            "total_count": validation_result["totalCount"],
            "valid_count": validation_result["validCount"],
            "invalid_count": validation_result["invalidCount"],
            "errors": validation_result["errors"],
            "data": validation_result["data"]
        }
    except pd.errors.EmptyDataError:
        raise HTTPException(status_code=400, detail="数据为空")
    except UnicodeDecodeError as e:
        logger.error(f"编码错误: {str(e)}")
        raise HTTPException(status_code=400, detail="文件编码错误，请确保使用UTF-8编码")
    except Exception as e:
        logger.error(f"验证数据时出错: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"验证数据时出错: {str(e)}")




# @router.post("/validate-json/{entity_type}",
#              summary="验证JSON数据",
#              description="验证前端发送的JSON数据")
# async def validate_data_json(
#     entity_type: str,
#     request_data: Dict[str, Any] = Body(...),
#     db: AsyncSession = Depends(get_db),
#     current_user: User = Depends(get_current_active_user)
# ):
#     """
#     验证前端发送的JSON数据
    
#     Args:
#         entity_type: 实体类型
#         request_data: 包含数据的请求体，格式为 { data: [...] }
#         db: 数据库会话
#         current_user: 当前用户
#     """
#     try:
#         df = None
        
#         # 添加调试日志
#         logger.info(f"开始验证JSON数据，实体类型: {entity_type}")
#         logger.info(f"请求数据: {request_data}")
        
#         # 处理前端发送的 { data: [...] } 格式
#         if 'data' in request_data:
#             # 从请求体中提取data字段
#             logger.info("处理请求体中的data字段")
#             df = pd.DataFrame(request_data['data'])
#         else:
#             # 直接使用request_data作为数据
#             logger.info("直接使用request_data作为数据")
#             df = pd.DataFrame(request_data)
        
#         # 验证数据
#         # 将DataFrame转换为字典列表
#         data_list = df.to_dict('records')
#         logger.info(f"准备验证数据，数据条数: {len(data_list)}")
#         logger.info(f"前3条记录: {data_list[:3]}")
        
#         # 打印完整的DataFrame信息
#         logger.info(f"DataFrame列名: {list(df.columns)}")
#         logger.info(f"DataFrame形状: {df.shape}")
#         if len(df) > 0:
#             logger.info(f"DataFrame前2行:\n{df.head(2)}")
        
#         # 检查字段匹配情况
#         try:
#             # 获取所有列名
#             csv_columns = list(df.columns)
#             logger.info(f"CSV文件包含字段: {csv_columns}")
            
#             # 检查必填字段
#             required_fields = []
#             if entity_type == 'customer' or entity_type == 'customers':
#                 required_fields = ['customer_name', 'customer_type', 'total_size', 'address']
#             elif entity_type == 'contact' or entity_type == 'contacts':
#                 required_fields = ['name', 'customer_id']
#             elif entity_type == 'invoice' or entity_type == 'invoices':
#                 required_fields = ['invoice_number', 'amount', 'customer_id']
#             elif entity_type == 'followup' or entity_type == 'followups':
#                 required_fields = ['subject', 'content', 'follow_up_type']
#             elif entity_type == 'opportunity' or entity_type == 'opportunities':
#                 required_fields = ['opportunity_name', 'customer_id']
#             elif entity_type == 'contract' or entity_type == 'contracts':
#                 required_fields = ['contract_number', 'contract_name', 'customer_id', 'amount']
#             elif entity_type == 'order' or entity_type == 'orders':
#                 required_fields = ['order_number', 'amount', 'customer_id']
#             elif entity_type == 'product' or entity_type == 'products':
#                 required_fields = ['product_code', 'product_name', 'unit_price']
#             elif entity_type == 'lead' or entity_type == 'leads':
#                 required_fields = ['name', 'company']
            
#             logger.info(f"必填字段: {required_fields}")
            
#             # 清理列名
#             clean_columns = []
#             for col in csv_columns:
#                 # 移除*标记
#                 clean_col = col.replace('*', '').strip()
#                 # 移除空格
#                 clean_col = clean_col.replace(' ', '')
#                 clean_columns.append(clean_col)
            
#             logger.info(f"清理后列名: {clean_columns}")
            
#             # 检查字段映射
#             missing_required_fields = []
#             missing_display_names = []
            
#             # 创建字段映射字典：中文显示名称 -> 英文字段名
#             display_name_to_field = {v: k for k, v in settings.BULK_IMPORT_FIELD_DISPLAY_NAMES.items()}
            
#             # 收集所有找到的字段
#             found_fields = set()
            
#             # 对于每个CSV列名，查找对应的英文字段名
#             for csv_field in csv_columns:
#                 # 移除可能的*标记和空格
#                 clean_csv_field = csv_field.replace('*', '').strip().replace(' ', '')
                
#                 # 查找对应的英文字段名
#                 for display_name, field in display_name_to_field.items():
#                     if display_name in clean_csv_field or clean_csv_field in display_name:
#                         found_fields.add(field)
#                         logger.info(f"找到字段匹配: {csv_field} -> {field}")
#                         break
                
#                 # 如果没有找到匹配的中文显示名称，尝试直接匹配英文字段名
#                 if not found_fields:
#                     for field in required_fields:
#                         if field in clean_csv_field:
#                             found_fields.add(field)
#                             logger.info(f"找到字段匹配: {csv_field} -> {field}")
#                             break
            
#             # 检查每个必填字段是否找到
#             for field in required_fields:
#                 if field not in found_fields:
#                     missing_required_fields.append(field)
#                     display_name = settings.BULK_IMPORT_FIELD_DISPLAY_NAMES.get(field, field)
#                     missing_display_names.append(display_name)
#                     logger.warning(f"未找到字段: {field} ({display_name})")
            
#             # 打印CSV列名和必填字段，用于调试
#             logger.info(f"CSV文件列名: {csv_columns}")
#             logger.info(f"必填字段: {required_fields}")
#             logger.info(f"字段映射: {display_name_to_field}")
            
#             if missing_required_fields:
#                 logger.warning(f"缺少必填字段: {missing_required_fields}")
#                 logger.warning(f"对应的中文表头: {missing_display_names}")
#                 # 返回字段不匹配的错误
#                 return {
#                     "is_valid": False,
#                     "total_count": len(df),
#                     "valid_count": 0,
#                     "invalid_count": len(df),
#                     "errors": [{
#                         "row": 1,
#                         "field": "field_mismatch",
#                         "message": f"缺少必填字段: {', '.join(missing_display_names)}"
#                     }],
#                     "data": []
#                 }
            
#             # 执行验证
#             validation_result = await BulkImportService.validate_data(entity_type, data_list, db)
#             logger.info(f"验证完成，有效数据: {len(validation_result['data'])}, 错误数据: {len(validation_result['errors'])}")
#             if validation_result['errors']:
#                 logger.warning(f"验证错误: {validation_result['errors']}")
#         except Exception as e:
#             logger.error(f"验证数据时出错: {str(e)}", exc_info=True)
#             raise
        
#         return {
#             "is_valid": len(validation_result["errors"]) == 0,
#             "total_count": len(df),
#             "valid_count": len(validation_result["data"]),
#             "invalid_count": len(validation_result["errors"]),
#             "errors": validation_result["errors"],
#             "data": validation_result["data"]
#         }
#     except pd.errors.EmptyDataError:
#         raise HTTPException(status_code=400, detail="数据为空")
#     except UnicodeDecodeError as e:
#         logger.error(f"编码错误: {str(e)}")
#         raise HTTPException(status_code=400, detail="文件编码错误，请确保使用UTF-8编码")
#     except Exception as e:
#         logger.error(f"验证数据时出错: {str(e)}", exc_info=True)
#         raise HTTPException(status_code=500, detail=f"验证数据时出错: {str(e)}")


@router.post("/import-json/{entity_type}",
             summary="导入JSON数据",
             description="导入验证通过的JSON数据到数据库")
async def import_data_json(
    entity_type: str,
    request_data: Dict[str, Any] = Body(...),
    skip_errors: bool = Query(False, description="是否跳过错误记录"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
):
    """
    导入JSON数据到数据库
    
    Args:
        entity_type: 实体类型
        request_data: 包含数据的请求体，格式为 { data: [...] }
        skip_errors: 是否跳过错误记录
        db: 数据库会话
        current_user: 当前用户
    """
    try:
        # 处理前端发送的 { data: [...] } 格式
        if 'data' in request_data:
            # 从请求体中提取data字段
            data_list = request_data['data']
            logger.info(f"准备导入CSV JSON数据，数据条数: {len(data_list)}")
            logger.info(f"前3条记录: {data_list[:3]}")
            
            # 执行CSV专用验证
            validation_result = await BulkImportService.validate_csv_data(entity_type, data_list, db)
            logger.info(f"验证完成，结果: {validation_result}")
            
            # 如果有错误且不跳过错误，则返回错误信息
            if validation_result["errors"] and not skip_errors:
                return {
                    "success_count": 0,
                    "fail_count": len(data_list),
                    "total_count": len(data_list),
                    "errors": validation_result["errors"],
                    "data": []
                }
            
            # 执行CSV专用导入
            import_result = await BulkImportService.import_csv_data(entity_type, validation_result["data"], db, current_user)
            logger.info(f"导入完成，成功: {import_result['success_count']}, 失败: {import_result['fail_count']}")
        else:
            raise HTTPException(status_code=400, detail="请提供数据")
        
        # 确保返回的是字典类型
        if isinstance(import_result, dict):
            return import_result
        else:
            return {"success_count": 0, "fail_count": 0, "total_count": 0, "errors": [], "data": []}
        
    except pd.errors.EmptyDataError:
        raise HTTPException(status_code=400, detail="数据为空")
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="文件编码错误，请确保使用UTF-8编码")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"导入数据时出错: {str(e)}")
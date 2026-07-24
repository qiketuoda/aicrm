# app/services/wechat/workflow_service.py
import httpx
import time
import json
from typing import Dict, Any
from app.core.config import settings
from app.utils.logger import get_logger

logger = get_logger(__name__)

class WorkflowService:
    """企微工作流服务"""
    
    async def get_access_token(self) -> str:
        """获取企微access_token"""
        url = f"https://qyapi.weixin.qq.com/cgi-bin/gettoken"
        params = {
            "corpid": settings.WECHAT_WORK_CORP_ID,
            "corpsecret": settings.WECHAT_WORK_SECRET
        }
        
        async with httpx.AsyncClient() as client:
            response = await client.get(url, params=params)
            data = response.json()
            if data.get("errcode") != 0:
                raise Exception(f"获取access_token失败: {data.get('errmsg')}")
            return data.get("access_token")
    
    async def get_template_detail(self, template_id: str) -> Dict[str, Any]:
        """获取审批模板详情"""
        access_token = await self.get_access_token()
        url = f"https://qyapi.weixin.qq.com/cgi-bin/oa/gettemplatedetail?access_token={access_token}"
        
        data = {
            "template_id": template_id
        }
        
        async with httpx.AsyncClient() as client:
            response = await client.post(url, json=data)
            logger.info(f"获取审批模板详情响应状态码: {response.status_code}")
            logger.info(f"获取审批模板详情响应内容: {response.content}")
            
            try:
                result = response.json()
                logger.info(f"获取审批模板详情响应解析结果: {result}")
                if result.get("errcode") != 0:
                    raise Exception(f"获取审批模板详情失败: {result.get('errmsg')}")
                
                return result
            except json.JSONDecodeError as e:
                logger.error(f"获取审批模板详情响应解析失败: {e}")
                raise Exception(f"企微API响应格式错误: {e}")
            except Exception as e:
                logger.error(f"获取审批模板详情失败: {e}")
                raise
    
    async def initiate_approval(self, contract_id: int, contract_data: Dict[str, Any], user_id: str) -> Dict[str, Any]:
        """发起企微审批"""
        # 获取审批模板详情
        template_detail = await self.get_template_detail(settings.WECHAT_WORK_APPROVAL_TEMPLATE_ID)
        
        # 构造审批数据
        access_token = await self.get_access_token()
        url = f"https://qyapi.weixin.qq.com/cgi-bin/oa/applyevent?access_token={access_token}"
        
        # 构造审批数据
        third_no = f"contract_{contract_id}_{int(time.time())}"
        
        # 构建apply_data.contents
        contents = []
        template_controls = template_detail.get("template_content", {}).get("controls", [])
        
        for control in template_controls:
            property_info = control.get("property", {})
            control_type = property_info.get("control")
            control_id = property_info.get("id")
            
            # 根据控件类型和ID构建value
            value = {}
            if control_type == "Text" or control_type == "Textarea":
                # 文本控件
                if "contract_number" in control_id.lower():
                    value["text"] = contract_data.get("contract_number", "")
                elif "contract_name" in control_id.lower():
                    value["text"] = contract_data.get("contract_name", "")
                elif "amount" in control_id.lower():
                    value["text"] = str(contract_data.get("amount", 0))
                elif "customer" in control_id.lower():
                    value["text"] = contract_data.get("customer_name", "")
                else:
                    # 其他文本控件，设置为空
                    value["text"] = ""
            elif control_type == "Number":
                # 数字控件
                if "amount" in control_id.lower():
                    value["new_number"] = str(contract_data.get("amount", 0))
                else:
                    value["new_number"] = "0"
            elif control_type == "Money":
                # 金额控件
                if "amount" in control_id.lower():
                    value["new_money"] = str(contract_data.get("amount", 0))
                else:
                    value["new_money"] = "0"
            
            # 添加控件数据
            if control_id:
                contents.append({
                    "control": control_type,
                    "id": control_id,
                    "value": value
                })
        
        # 构建请求数据
        data = {
            "creator_userid": user_id,
            "template_id": settings.WECHAT_WORK_APPROVAL_TEMPLATE_ID,
            "use_template_approver": 1,  # 1-使用模板设置的审批流程
            "apply_data": {
                "contents": contents
            },
            # 添加必填的摘要信息
            "summary_list": [
                {
                    "summary_info": [{
                        "text": f"合同编号: {contract_data.get('contract_number', '')}",
                        "lang": "zh_CN"
                    }]
                },
                {
                    "summary_info": [{
                        "text": f"合同名称: {contract_data.get('contract_name', '')}",
                        "lang": "zh_CN"
                    }]
                },
                {
                    "summary_info": [{
                        "text": f"合同金额: {contract_data.get('amount', 0)}",
                        "lang": "zh_CN"
                    }]
                }
            ]
        }
        
        logger.info(f"发起企微审批请求数据: {data}")
        
        async with httpx.AsyncClient() as client:
            response = await client.post(url, json=data)
            logger.info(f"企微审批API响应状态码: {response.status_code}")
            logger.info(f"企微审批API响应内容: {response.content}")
            
            try:
                result = response.json()
                logger.info(f"企微审批API响应解析结果: {result}")
                if result.get("errcode") != 0:
                    raise Exception(f"发起审批失败: {result.get('errmsg')}")
                
                return {
                    "third_no": result.get("sp_no", third_no),  # 使用企微返回的sp_no
                    "approval_url": ""  # 企微API不返回approval_url，需要通过其他方式获取
                }
            except json.JSONDecodeError as e:
                logger.error(f"企微审批API响应解析失败: {e}")
                raise Exception(f"企微API响应格式错误: {e}")
            except Exception as e:
                logger.error(f"发起审批失败: {e}")
                raise
# 企微消息加解密工具类
"""
企业微信消息加解密工具
基于企业微信官方提供的加解密算法
"""

import base64
import hashlib
import struct
import binascii
import random
import time
import xml.etree.ElementTree as ET
from Crypto.Cipher import AES
from app.core.config import settings
from app.utils.logger import get_logger

logger = get_logger(__name__)


class WeChatCrypto:
    """企微消息加解密类"""
    
    def __init__(self, token: str | None = None, encoding_aes_key: str | None = None, corp_id: str | None = None):
        """
        初始化加解密类
        
        Args:
            token: 企微回调Token
            encoding_aes_key: 企微EncodingAESKey
            corp_id: 企业ID
        """
        self.token = token or settings.WECHAT_WORK_CALLBACK_TOKEN
        self.encoding_aes_key = encoding_aes_key or settings.WECHAT_WORK_ENCODING_AES_KEY
        self.corp_id = corp_id or settings.WECHAT_WORK_CORP_ID
        
        # 解码EncodingAESKey
        try:
            self.aes_key = base64.b64decode(self.encoding_aes_key + "=")
            self.iv = self.aes_key[:16]
        except Exception as e:
            logger.error(f"解码EncodingAESKey失败: {e}")
            raise ValueError("无效的EncodingAESKey")
    
    def _generate_random_str(self) -> str:
        """生成随机字符串"""
        chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
        return "".join(random.choice(chars) for _ in range(16))
    
    def _encrypt(self, text: str) -> str:
        """
        加密消息
        
        Args:
            text: 待加密的文本
            
        Returns:
            加密后的base64字符串
        """
        # 拼接：随机字符串 + 消息长度 + 消息内容 + corp_id
        random_str = self._generate_random_str()
        text_bytes = text.encode("utf-8")
        msg_len = struct.pack("!I", len(text_bytes))
        corp_id_bytes = self.corp_id.encode("utf-8")
        
        full_msg = random_str.encode("utf-8") + msg_len + text_bytes + corp_id_bytes
        
        # PKCS#7填充
        block_size = 32
        padding = block_size - len(full_msg) % block_size
        full_msg += bytes([padding]) * padding
        
        # AES加密
        cipher = AES.new(self.aes_key, AES.MODE_CBC, self.iv)
        encrypted = cipher.encrypt(full_msg)
        
        # Base64编码
        return base64.b64encode(encrypted).decode("utf-8")
    
    def _decrypt(self, encrypted: str) -> str:
        """
        解密消息
        
        Args:
            encrypted: 加密的base64字符串
            
        Returns:
            解密后的文本
        """
        # Base64解码
        encrypted_bytes = base64.b64decode(encrypted)
        
        # AES解密
        cipher = AES.new(self.aes_key, AES.MODE_CBC, self.iv)
        decrypted = cipher.decrypt(encrypted_bytes)
        
        # 去除PKCS#7填充
        padding = decrypted[-1]
        decrypted = decrypted[:-padding]
        
        # 解析：随机字符串(16) + 消息长度(4) + 消息内容 + corp_id
        random_str = decrypted[:16]
        msg_len = struct.unpack("!I", decrypted[16:20])[0]
        msg_content = decrypted[20:20+msg_len]
        from_corp_id = decrypted[20+msg_len:].decode("utf-8")
        
        # 验证corp_id
        if from_corp_id != self.corp_id:
            raise ValueError(f"CorpID不匹配，期望: {self.corp_id}, 实际: {from_corp_id}")
        
        return msg_content.decode("utf-8")
    
    def _get_signature(self, timestamp: str, nonce: str, encrypt: str) -> str:
        """
        生成签名
        
        Args:
            timestamp: 时间戳
            nonce: 随机字符串
            encrypt: 加密后的消息
            
        Returns:
            签名字符串
        """
        # 排序并拼接
        params = [self.token, timestamp, nonce, encrypt]
        params.sort()
        sort_str = "".join(params)
        
        # SHA1加密
        sha1 = hashlib.sha1()
        sha1.update(sort_str.encode("utf-8"))
        return sha1.hexdigest()
    
    def verify_url(self, msg_signature: str, timestamp: str, nonce: str, echostr: str) -> str:
        """
        验证回调URL
        
        Args:
            msg_signature: 消息签名
            timestamp: 时间戳
            nonce: 随机字符串
            echostr: 加密的随机字符串
            
        Returns:
            解密后的echostr
        """
        try:
            # 验证签名
            signature = self._get_signature(timestamp, nonce, echostr)
            if signature != msg_signature:
                raise ValueError("签名验证失败")
            
            # 解密echostr
            return self._decrypt(echostr)
        except Exception as e:
            logger.error(f"验证回调URL失败: {e}")
            raise
    
    def decrypt_message(self, msg_signature: str, timestamp: str, nonce: str, encrypted_msg: str) -> str:
        """
        解密消息
        
        Args:
            msg_signature: 消息签名
            timestamp: 时间戳
            nonce: 随机字符串
            encrypted_msg: 加密的消息
            
        Returns:
            解密后的XML消息
        """
        try:
            # 验证签名
            signature = self._get_signature(timestamp, nonce, encrypted_msg)
            if signature != msg_signature:
                raise ValueError("签名验证失败")
            
            # 解密消息
            return self._decrypt(encrypted_msg)
        except Exception as e:
            logger.error(f"解密消息失败: {e}")
            raise
    
    def encrypt_message(self, reply_msg: str, timestamp: str | None = None, nonce: str | None = None) -> str:
        """
        加密回复消息
        
        Args:
            reply_msg: 回复的XML消息
            timestamp: 时间戳（可选）
            nonce: 随机字符串（可选）
            
        Returns:
            加密后的XML消息
        """
        try:
            if timestamp is None:
                timestamp = str(int(time.time()))
            if nonce is None:
                nonce = self._generate_random_str()
            
            # 加密消息
            encrypt = self._encrypt(reply_msg)
            
            # 生成签名
            signature = self._get_signature(timestamp, nonce, encrypt)
            
            # 构造XML
            xml_content = f"""<xml>
<Encrypt><![CDATA[{encrypt}]]></Encrypt>
<MsgSignature><![CDATA[{signature}]]></MsgSignature>
<TimeStamp>{timestamp}</TimeStamp>
<Nonce><![CDATA[{nonce}]]></Nonce>
</xml>"""
            
            return xml_content
        except Exception as e:
            logger.error(f"加密消息失败: {e}")
            raise


# 创建全局实例
def get_wechat_crypto() -> WeChatCrypto:
    """获取企微加解密实例"""
    return WeChatCrypto()
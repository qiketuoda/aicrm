"""
fastapi事件监听（已废弃）
注意: 启动/关闭逻辑已合并到 main.py 的 @app.on_event("startup") / @app.on_event("shutdown") 中。
本模块保留 setup_event_handlers 函数仅为向后兼容，实际已不再注册任何事件。
"""

from fastapi import FastAPI


def setup_event_handlers(app: FastAPI):
    """设置事件处理器（已弃用，现由 main.py 统一管理）"""
    pass
/**
 * 数据实时同步 Hook
 *
 * 通过 SSE (Server-Sent Events) 监听后端 MCP 工具操作引发的数据变更事件，
 * 自动刷新对应模块的 Redux Store 数据，确保前端与 MCP 操作保持数据一致。
 *
 * 使用方式:
 *   // 在 App.tsx 中引入 <DataSyncProvider> 包裹应用即可
 *   // 所有数据变更会自动触发对应 Redux slice 的重新 fetch
 */

import { useEffect, useRef, useCallback } from 'react';
import { useAppDispatch } from './redux';
import { fetchCustomers } from '@/store/slices/customerSlice';
import { fetchContacts } from '@/store/slices/contactSlice';
import { fetchLeads } from '@/store/slices/leadSlice';
import { fetchOpportunities } from '@/store/slices/opportunitySlice';
import { fetchContracts } from '@/store/slices/contractSlice';
import { fetchOrders } from '@/store/slices/orderSlice';
import { fetchInvoices } from '@/store/slices/invoiceSlice';
import { fetchProducts } from '@/store/slices/productSlice';
import { fetchFollowUps } from '@/store/slices/followUpSlice';
import { fetchPublicCustomers } from '@/store/slices/publicCustomerSlice';
import { fetchUsers } from '@/store/slices/usersSlice';

// ============================================================
// 事件类型定义
// ============================================================

interface DataChangeEvent {
  type: 'data_changed';
  entity_type: string;
  action: 'create' | 'update' | 'delete';
  entity_id: number | null;
  user_id: number | null;
  timestamp: number;
}

// ============================================================
// 实体类型 → Redux Action 映射表
// ============================================================

/** 实体类型与对应的 Redux fetch action 映射 */
const ENTITY_ACTION_MAP: Record<string, () => any> = {
  customer: () => fetchCustomers({}),
  contact: () => fetchContacts({}),
  lead: () => fetchLeads({}),
  opportunity: () => fetchOpportunities({}),
  contract: () => fetchContracts({}),
  order: () => fetchOrders({}),
  invoice: () => fetchInvoices({}),
  product: () => fetchProducts({}),
  followup: () => fetchFollowUps({}),
  public_customer: () => fetchPublicCustomers({}),
  user: () => fetchUsers(),
};

// ============================================================
// SSE 连接管理
// ============================================================

/**
 * 获取 MCP 事件 SSE 端点 URL
 *
 * 从 apiBaseUrl 推导出 MCP 事件端点：
 *   apiBaseUrl: http://localhost:8003/api/v1
 *   SSE URL:    http://localhost:8003/mcp/events
 */
function getMCPEventsUrl(): string {
  // 优先从环境变量获取
  if (import.meta.env.VITE_MCP_EVENTS_URL) {
    return import.meta.env.VITE_MCP_EVENTS_URL;
  }

  // 从当前页面 origin 推导（前后端同域部署）
  return `${window.location.origin}/mcp/events`;
}

// ============================================================
// 数据同步 Hook
// ============================================================

/**
 * useDataSync - 数据实时同步 Hook
 *
 * 建立 SSE 连接，监听后端数据变更事件，自动刷新 Redux Store。
 *
 * @param enabled 是否启用数据同步，默认 true
 */
export function useDataSync(enabled: boolean = true) {
  const dispatch = useAppDispatch();
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  /** 重新连接 SSE（指数退避） */
  const scheduleReconnect = useCallback((attempt: number = 0) => {
    if (!mountedRef.current) return;
    const delay = Math.min(1000 * Math.pow(2, attempt), 30000);
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
    }
    reconnectTimerRef.current = setTimeout(() => {
      connectSSE();
    }, delay);
  }, []);

  /** 建立 SSE 连接 */
  const connectSSE = useCallback(() => {
    if (!mountedRef.current || !enabled) return;

    // 关闭旧连接
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }

    try {
      const url = getMCPEventsUrl();
      const eventSource = new EventSource(url);
      eventSourceRef.current = eventSource;

      // 监听数据变更事件
      eventSource.addEventListener('data_changed', (event: MessageEvent) => {
        try {
          const data: DataChangeEvent = JSON.parse(event.data);
          handleDataChange(data, dispatch);
        } catch (e) {
          console.warn('[DataSync] 解析事件数据失败:', e);
        }
      });

      // 连接成功
      eventSource.onopen = () => {
        console.log('[DataSync] SSE 连接已建立');
      };

      // 连接错误（自动重连）
      eventSource.onerror = () => {
        console.warn('[DataSync] SSE 连接异常，将自动重连');
        eventSource.close();
        eventSourceRef.current = null;
        // 使用指数退避重连
        const attempt = parseInt(
          sessionStorage.getItem('data_sync_reconnect_attempt') || '0',
          10
        );
        sessionStorage.setItem('data_sync_reconnect_attempt', String(attempt + 1));
        scheduleReconnect(attempt);
      };
    } catch (e) {
      console.warn('[DataSync] 初始化 SSE 连接失败:', e);
      scheduleReconnect(0);
    }
  }, [enabled, dispatch, scheduleReconnect]);

  /** 处理数据变更事件 */
  useEffect(() => {
    mountedRef.current = true;
    connectSSE();

    return () => {
      mountedRef.current = false;
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    };
  }, [connectSSE]);
}

// ============================================================
// 事件处理核心逻辑
// ============================================================

/**
 * 处理数据变更事件，刷新对应 Redux 数据
 */
function handleDataChange(event: DataChangeEvent, dispatch: any) {
  const { entity_type, action } = event;

  // 查找对应的 Redux action
  const fetchAction = ENTITY_ACTION_MAP[entity_type];
  if (!fetchAction) {
    console.warn(`[DataSync] 未知实体类型: ${entity_type}，跳过刷新`);
    return;
  }

  console.log(
    `[DataSync] 数据变更: ${entity_type} ${action} (id=${event.entity_id})，正在刷新...`
  );

  // 延迟 500ms 再刷新，确保后端事务已提交
  setTimeout(() => {
    dispatch(fetchAction());
  }, 500);
}

// ============================================================
// DataSyncProvider 组件
// ============================================================

import React from 'react';

interface DataSyncProviderProps {
  children: React.ReactNode;
  enabled?: boolean;
}

/**
 * 数据同步 Provider
 *
 * 在应用根组件中包裹此 Provider，即可自动启用数据实时同步。
 * 当前端页面因为 MCP 工具操作导致数据变更时，自动刷新对应模块。
 *
 * 用法:
 *   <DataSyncProvider>
 *     <App />
 *   </DataSyncProvider>
 */
export const DataSyncProvider: React.FC<DataSyncProviderProps> = ({
  children,
  enabled = true,
}) => {
  useDataSync(enabled);
  return <>{children}</>;
};
import React, { useEffect, useState, useCallback } from 'react';
import {
  Table,
  Button,
  Space,
  Card,
  Typography,
  Tag,
  Drawer,
  message,
  Pagination
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
  UploadOutlined,
  DownloadOutlined
} from '@ant-design/icons';
// import { useNavigate } from 'react-router-dom';
import OrderDetail from './OrderDetail';
import { orderService, customerService, contractService, userService } from '@/services';
import { Order, User } from '@/types';
import BatchImportModal from '@/components/common/BatchImportModal';
import BatchOperations from '@/components/common/BatchOperations';
import UnifiedSearch from '@/components/common/UnifiedSearch';
import { useOwnerField } from '@/hooks/useOwnerField';
import { useAppSelector } from '@/hooks/redux';
import apiClient from '@/services/api';

const { Title } = Typography;

const OrderList: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
  const [currentOrderId, setCurrentOrderId] = useState<number | undefined>(undefined);
  const [importModalVisible, setImportModalVisible] = useState(false);
  // 添加批量操作状态
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  // 存储客户信息的缓存
  const [customerCache, setCustomerCache] = useState<Record<number, any>>({});
  // 存储合同信息的缓存
  const [contractCache, setContractCache] = useState<Record<number, any>>({});
  // 存储用户信息的缓存
  const [userCache, setUserCache] = useState<Record<number, any>>({});
  const [searchParams, setSearchParams] = useState<any>({}); // 添加搜索参数状态
  const { canSeeOwner } = useOwnerField();
  const { user } = useAppSelector(state => state.auth);
  const isAdmin = user?.isAdmin || false;
  
  // 分页参数类型
  interface PaginationParams {
    page: number;
    pageSize: number;
    total: number;
  }
  
  // 分页状态
  const [pagination, setPagination] = useState<PaginationParams>({
    page: 1,
    pageSize: 20,
    total: 0
  });

  // 表格行选择配置
  const rowSelection = {
    selectedRowKeys,
    onChange: (newSelectedRowKeys: React.Key[]) => {
      setSelectedRowKeys(newSelectedRowKeys);
    },
  };

  // 获取客户信息
  const fetchCustomer = useCallback(async (customerId: number) => {
    if (customerCache[customerId]) {
      return customerCache[customerId];
    }
    
    try {
      const customer = await customerService.getCustomer(customerId);
      setCustomerCache(prev => ({ ...prev, [customerId]: customer }));
      return customer;
    } catch (error) {
      console.error(`获取客户 ${customerId} 信息失败:`, error);
      return { id: customerId, customerName: `客户${customerId}` };
    }
  }, [customerCache]);

  // 获取合同信息
  const fetchContract = useCallback(async (contractId: number) => {
    if (contractCache[contractId]) {
      return contractCache[contractId];
    }
    
    try {
      const contract = await contractService.getContract(contractId);
      setContractCache(prev => ({ ...prev, [contractId]: contract }));
      return contract;
    } catch (error) {
      console.error(`获取合同 ${contractId} 信息失败:`, error);
      return { id: contractId, contractName: `合同${contractId}` };
    }
  }, [contractCache]);

  // 获取用户信息
  const fetchUser = useCallback(async (userId: number) => {
    if (userCache[userId]) {
      return userCache[userId];
    }
    
    try {
      const user = await userService.getUser(String(userId));
      setUserCache(prev => ({ ...prev, [userId]: user }));
      return user;
    } catch (error) {
      console.error(`获取用户 ${userId} 信息失败:`, error);
      return { id: userId, username: `用户${userId}` };
    }
  }, [userCache]);

  // 获取订单数据
  const fetchOrders = async (params?: any) => {
    setLoading(true);
    try {
      const data = await orderService.getOrders(params);
      const total = (apiClient as any).getLastTotalCount();
      setOrders(data);
      
      // 更新分页信息，使用后端返回的总数
      setPagination(prev => ({
        ...prev,
        total: total
      }));
    } catch (error) {
      message.error('获取订单数据失败: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  // 批量删除处理
  const handleBatchDelete = async (ids: React.Key[]) => {
    for (const id of ids) {
      await orderService.deleteOrder(Number(id));
    }
    setSelectedRowKeys([]); // 清空选择
    fetchOrders(); // 重新加载数据
  };

  const handleDelete = async (id: number) => {
    try {
      await orderService.deleteOrder(id);
      message.success('订单删除成功');
      fetchOrders(); // 重新加载数据
    } catch (error) {
      message.error('删除订单失败: ' + (error as Error).message);
    }
  };

  const handleCreate = () => {
    setDetailMode('create');
    setCurrentOrderId(undefined);
    setDrawerVisible(true);
  };

  const handleEdit = (id: number) => {
    setDetailMode('edit');
    setCurrentOrderId(id);
    setDrawerVisible(true);
  };

  const handleView = (id: number) => {
    setDetailMode('view');
    setCurrentOrderId(id);
    setDrawerVisible(true);
  };

  const handleImportSuccess = () => {
    setImportModalVisible(false);
    fetchOrders(searchParams); // 重新加载数据
    message.success('订单导入成功');
  };

  // 处理搜索
  const handleSearch = (params: any) => {
    setSearchParams(params);
    fetchOrders(params);
  };
  
  // 处理分页变化
  const handlePageChange = (page: number, pageSize?: number) => {
    if (pageSize && pageSize !== pagination.pageSize) {
      setPagination(prev => ({ ...prev, pageSize, page: 1 }));
    } else {
      setPagination(prev => ({ ...prev, page }));
    }
  };

  // 处理批量导出
  const handleBatchExport = async () => {
    try {
      const ids = selectedRowKeys.map(key => Number(key));
      let url = '/crm/bulk-export/orders';
      
      if (ids.length > 0) {
        url += `?ids=${ids.join(',')}`;
      }
      
      const response = await apiClient.get(url, { responseType: 'blob' });
      
      // 创建下载链接
      const urlBlob = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = urlBlob;
      link.setAttribute('download', `orders_${new Date().getTime()}.xlsx`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      message.success('导出成功');
    } catch (error) {
      message.error('导出失败');
    }
  };

  const getStatusTag = (status: string) => {
    // 处理可能的空值或undefined
    if (!status) {
      return <Tag color="default">未知</Tag>;
    }
    
    // 统一转换为小写进行比较，以处理大小写不一致的情况
    const normalizedStatus = status.toLowerCase();
    
    switch (normalizedStatus) {
      case 'pending':
      case '待处理':
        return <Tag color="orange">待处理</Tag>;
      case 'confirmed':
      case '已确认':
        return <Tag color="blue">已确认</Tag>;
      case 'processing':
      case '处理中':
        return <Tag color="purple">处理中</Tag>;
      case 'shipped':
      case '已发货':
        return <Tag color="cyan">已发货</Tag>;
      case 'delivered':
      case '已交付':
        return <Tag color="green">已交付</Tag>;
      case 'cancelled':
      case '已取消':
        return <Tag color="red">已取消</Tag>;
      default:
        return <Tag color="default">未知</Tag>;
    }
  };

  // 处理订单数据以包含客户、合同和负责人名称
  const [processedOrders, setProcessedOrders] = useState<any[]>([]);

  useEffect(() => {
    const processOrders = async () => {
      const processed = await Promise.all(
        orders.map(async (order) => {
          // 获取客户名称
          let customerName = order.customerName;
          if (!customerName && order.customerId) {
            const customer = await fetchCustomer(order.customerId);
            customerName = customer?.customerName || `客户${order.customerId}`;
          } else if (!customerName && !order.customerId) {
            customerName = '未指定';
          }
          
          // 获取合同名称
          let contractName = order.contractName;
          if (!contractName && order.contractId) {
            const contract = await fetchContract(order.contractId);
            contractName = contract?.contractName || `合同${order.contractId}`;
          } else if (!contractName && !order.contractId) {
            contractName = '未指定';
          }
          
          // 获取负责人用户名
          let ownerUsername = order.ownerUsername;
          if (!ownerUsername && order.assignedTo) {
            const user = await fetchUser(order.assignedTo);
            ownerUsername = user?.username || `用户${order.assignedTo}`;
          } else if (!ownerUsername && !order.assignedTo) {
            ownerUsername = '未分配';
          }
          
          return {
            ...order,
            customerName,
            contractName,
            ownerUsername,
          };
        })
      );
      
      setProcessedOrders(processed);
    };

    processOrders();
  }, [orders, fetchCustomer, fetchContract, fetchUser]);


  const columns = [
    {
      title: '订单编号',
      dataIndex: 'orderNumber',
      key: 'orderNumber',
    },
    {
      title: '客户',
      dataIndex: 'customerName',
      key: 'customerName',
      render: (customerName: string) => customerName || '未指定',
    },
    {
      title: '合同',
      dataIndex: 'contractName',
      key: 'contractName',
      render: (contractName: string) => contractName || '未指定',
    },
    {
      title: '订单金额',
      dataIndex: 'amount',
      key: 'amount',
      render: (amount: number) => `¥${amount?.toLocaleString()}`,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => getStatusTag(status),
    },
    {
      title: '下单日期',
      dataIndex: 'orderDate',
      key: 'orderDate',
      render: (orderDate: string) => orderDate ? new Date(orderDate).toLocaleDateString('zh-CN') : '未设置',
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (createdAt: string) => createdAt ? new Date(createdAt).toLocaleString('zh-CN') : '未设置',
    },
    ...(canSeeOwner() ? [{
      title: '负责人',
      dataIndex: 'ownerUsername',
      key: 'ownerUsername',
      render: (ownerUsername: string) => ownerUsername || '未分配',
    }] : []),
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: any) => (
        <Space size="middle">
          <Button 
            type="primary" 
            icon={<EyeOutlined />} 
            size="small"
            onClick={() => handleView(record.id)}
          >
            查看
          </Button>
          <Button 
            icon={<EditOutlined />} 
            size="small"
            onClick={() => handleEdit(record.id)}
          >
            编辑
          </Button>
          <Button 
            icon={<DeleteOutlined />} 
            size="small" 
            danger
            onClick={() => handleDelete(record.id)}
          >
            删除
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Title level={2}>订单管理</Title>
      <UnifiedSearch 
        moduleName="Order"
        onSearch={handleSearch}
        loading={loading}
        globalSearchConfig={{
          showKeywordSearch: true,
          showDateRangeSearch: true,
          keywordLabel: "订单编号、客户",
          dateRangeLabel: "创建时间"
        }}
      />
      <Card 
        title="订单列表"
        extra={
          <Space>
            <BatchOperations
              selectedRowKeys={selectedRowKeys}
              onBatchDelete={handleBatchDelete}
              entityType="order"
              entityName="订单"
            />
            {isAdmin && (
              <Button 
                type="default" 
                icon={<DownloadOutlined />} 
                onClick={handleBatchExport}
              >
                批量导出
              </Button>
            )}
            <Button 
              type="primary" 
              icon={<UploadOutlined />} 
              onClick={() => setImportModalVisible(true)}
            >
              批量导入
            </Button>
            <Button 
              type="primary" 
              icon={<PlusOutlined />} 
              onClick={handleCreate}
            >
              创建订单
            </Button>
          </Space>
        }
      >
        <Table 
          dataSource={processedOrders} 
          columns={columns} 
          loading={loading}
          rowKey="id"
          pagination={false} // 禁用Table自带的分页
          rowSelection={rowSelection}
        />
        <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
          <Pagination
            current={pagination.page}
            pageSize={pagination.pageSize}
            total={pagination.total}
            onChange={handlePageChange}
            showSizeChanger={true}
            pageSizeOptions={['10', '20', '50', '100']}
            showTotal={(total) => `共 ${total} 条记录`}
            style={{ marginLeft: 'auto' }}
            locale={{
              items_per_page: '条/页',
              jump_to: '跳至',
              jump_to_confirm: '确定',
              page: '页',
              prev_page: '上一页',
              next_page: '下一页',
              prev_5: '向前 5 页',
              next_5: '向后 5 页'
            }}
          />
        </div>
      </Card>

      {/* 使用 Drawer 显示订单详情 */}
      <Drawer
        title={detailMode === 'create' ? "创建订单" : detailMode === 'edit' ? "编辑订单" : "订单详情"}
        width={800}
        onClose={() => setDrawerVisible(false)}
        open={drawerVisible}
        bodyStyle={{ padding: 0 }}
      >
        <OrderDetail
          orderId={currentOrderId}
          mode={detailMode}
          onClose={() => setDrawerVisible(false)}
          onEdit={() => {
            setDetailMode('edit');
            setDrawerVisible(true);
          }}
          onSuccess={() => {
            setDrawerVisible(false);
            fetchOrders();
          }}
        />
      </Drawer>
      
      {/* 批量导入模态框 */}
      <BatchImportModal
        visible={importModalVisible}
        onCancel={() => setImportModalVisible(false)}
        onSuccess={handleImportSuccess}
        entityType="order"
        title="订单批量导入"
      />
    </div>
  );
};

export default OrderList;











// import React, { useEffect, useState } from 'react';
// import {
//   Table,
//   Button,
//   Space,
//   Card,
//   Typography,
//   Tag,
//   Drawer,
//   message
// } from 'antd';
// import {
//   PlusOutlined,
//   EditOutlined,
//   DeleteOutlined,
//   EyeOutlined,
//   UploadOutlined
// } from '@ant-design/icons';
// // import { useNavigate } from 'react-router-dom';
// import OrderDetail from './OrderDetail';
// import { orderService,customerService,contractService  } from '@/services';
// import { Order } from '@/types';
// import BatchImportModal from '@/components/common/BatchImportModal';
// import BatchOperations from '@/components/common/BatchOperations';



// const { Title } = Typography;

// const OrderList: React.FC = () => {
//   const [orders, setOrders] = useState<Order[]>([]);
//   const [loading, setLoading] = useState(false);
//   const [drawerVisible, setDrawerVisible] = useState(false);
//   const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
//   const [currentOrderId, setCurrentOrderId] = useState<number | undefined>(undefined);
//   const [importModalVisible, setImportModalVisible] = useState(false);
//   const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
//   // const navigate = useNavigate();
//   // 添加状态用于存储客户和合同名称映射
//   const [customerNames, setCustomerNames] = useState<Record<number, string>>({});
//   const [contractNames, setContractNames] = useState<Record<number, string>>({});
  

//   // 修改获取订单数据的函数
// const fetchOrders = async () => {
//   setLoading(true);
//   try {
//     const data = await orderService.getOrders();
//     console.log('Order data:', data);
    
//     // 提取所有需要加载的客户ID和合同ID
//     const customerIds = [...new Set(data.map(order => order.customerId).filter(id => id !== undefined))];
//     const contractIds = [...new Set(data.map(order => order.contractId).filter(id => id !== undefined && id !== null))];
    
//     // 批量获取客户名称
//     if (customerIds.length > 0) {
//       try {
//         // 这里可以优化为批量请求，但目前先用并行请求
//         const customerPromises = customerIds.map(id => 
//           customerService.getCustomer(id).catch(() => ({ customerName: '未知客户' }))
//         );
//         const customers = await Promise.all(customerPromises);
//         const newCustomerNames: Record<number, string> = {};
//         customerIds.forEach((id, index) => {
//           newCustomerNames[id] = customers[index].customerName || '未知客户';
//         });
//         setCustomerNames(prev => ({ ...prev, ...newCustomerNames }));
//       } catch (error) {
//         console.error('Failed to load customer names:', error);
//       }
//     }
    
//     // 批量获取合同名称
//     if (contractIds.length > 0) {
//       try {
//         const contractPromises = contractIds.map(id => 
//           contractService.getContract(id).catch(() => ({ contractName: '无合同' }))
//         );
//         const contracts = await Promise.all(contractPromises);
//         const newContractNames: Record<number, string> = {};
//         contractIds.forEach((id, index) => {
//           newContractNames[id] = contracts[index].contractName || '无合同';
//         });
//         setContractNames(prev => ({ ...prev, ...newContractNames }));
//       } catch (error) {
//         console.error('Failed to load contract names:', error);
//       }
//     }
    
//     setOrders(data);
//   } catch (error) {
//     message.error('获取订单数据失败: ' + (error as Error).message);
//   } finally {
//     setLoading(false);
//   }
// };

//   useEffect(() => {
//     fetchOrders();
//   }, []);

//   const handleDelete = async (id: number) => {
//     try {
//       await orderService.deleteOrder(id);
//       message.success('订单删除成功');
//       fetchOrders(); // 重新加载数据
//     } catch (error) {
//       message.error('删除订单失败: ' + (error as Error).message);
//     }
//   };

//   const handleCreate = () => {
//     setDetailMode('create');
//     setCurrentOrderId(undefined);
//     setDrawerVisible(true);
//   };

//   const handleEdit = (id: number) => {
//     setDetailMode('edit');
//     setCurrentOrderId(id);
//     setDrawerVisible(true);
//   };

//   const handleView = (id: number) => {
//     setDetailMode('view');
//     setCurrentOrderId(id);
//     setDrawerVisible(true);
//   };

//   const handleImportSuccess = () => {
//     setImportModalVisible(false);
//     fetchOrders(); // 重新加载数据
//     message.success('订单导入成功');
//   };

//   const handleBatchDelete = async (ids: React.Key[]) => {
//     const deletePromises = ids.map(id => orderService.deleteOrder(id as number));
//     await Promise.all(deletePromises);
//     fetchOrders(); // 重新加载数据
//     setSelectedRowKeys([]); // 清空选择
//   };

//   const rowSelection = {
//     selectedRowKeys,
//     onChange: (newSelectedRowKeys: React.Key[]) => {
//       setSelectedRowKeys(newSelectedRowKeys);
//     },
//   };

//   const getStatusTag = (status: string) => {
//     switch (status) {
//       case 'pending':
//         return <Tag color="orange">待处理</Tag>;
//       case 'confirmed':
//         return <Tag color="blue">已确认</Tag>;
//       case 'shipped':
//         return <Tag color="cyan">已发货</Tag>;
//       case 'delivered':
//         return <Tag color="green">已交付</Tag>;
//       case 'cancelled':
//         return <Tag color="red">已取消</Tag>;
//       default:
//         return <Tag color="default">未知</Tag>;
//     }
//   };


//   const columns = [
//     {
//       title: '订单编号',
//       dataIndex: 'orderNumber',
//       key: 'orderNumber',
//     },
//     {
//       title: '客户',
//       dataIndex: 'customerId',
//       key: 'customerName',
//       render: (customerId: number) => customerNames[customerId] || '未知客户'
//     },
//     {
//       title: '合同',
//       dataIndex: 'contractId',
//       key: 'contractName',
//       render: (contractId: number | null) => contractId ? contractNames[contractId] || '无合同' : '无合同'
//     },
//     {
//       title: '订单金额',
//       dataIndex: 'amount',
//       key: 'amount',
//       render: (amount: number) => `¥${amount?.toLocaleString()}`,
//     },
//     {
//       title: '状态',
//       dataIndex: 'status',
//       key: 'status',
//       render: (status: string) => getStatusTag(status),
//     },
//     {
//       title: '下单日期',
//       dataIndex: 'orderDate',
//       key: 'orderDate',
//     },
//     {
//       title: '创建时间',
//       dataIndex: 'createdAt',
//       key: 'createdAt',
//     },
//     {
//       title: '操作',
//       key: 'action',
//       render: (_: any, record: Order) => (
//         <Space size="middle">
//           <Button 
//             type="primary" 
//             icon={<EyeOutlined />} 
//             size="small"
//             onClick={() => handleView(record.id)}
//           >
//             查看
//           </Button>
//           <Button 
//             icon={<EditOutlined />} 
//             size="small"
//             onClick={() => handleEdit(record.id)}
//           >
//             编辑
//           </Button>
//           <Button 
//             icon={<DeleteOutlined />} 
//             size="small" 
//             danger
//             onClick={() => handleDelete(record.id)}
//           >
//             删除
//           </Button>
//         </Space>
//       ),
//     },
//   ];

//   return (
//     <div>
//       <Title level={2}>订单管理</Title>
//       <Card 
//         title="订单列表"
//         extra={
//           <Space>
//             <BatchOperations
//               selectedRowKeys={selectedRowKeys}
//               onBatchDelete={handleBatchDelete}
//               entityType="order"
//               entityName="订单"
//             />
//             <Button 
//               type="primary" 
//               icon={<UploadOutlined />} 
//               onClick={() => setImportModalVisible(true)}
//             >
//               批量导入
//             </Button>
//             <Button 
//               type="primary" 
//               icon={<PlusOutlined />} 
//               onClick={handleCreate}
//             >
//               创建订单
//             </Button>
//           </Space>
//         }
//       >
//         <Table 
//           rowSelection={rowSelection}
//           dataSource={orders} 
//           columns={columns} 
//           loading={loading}
//           rowKey="id"
//           pagination={{
//             pageSize: 10,
//           }}
//         />
//       </Card>

//       {/* 使用 Drawer 显示订单详情 */}
//       <Drawer
//         title={detailMode === 'create' ? "创建订单" : detailMode === 'edit' ? "编辑订单" : "订单详情"}
//         width={800}
//         onClose={() => setDrawerVisible(false)}
//         open={drawerVisible}
//         bodyStyle={{ padding: 0 }}
//       >
//         <OrderDetail 
//           orderId={currentOrderId} 
//           mode={detailMode}
//           onClose={() => setDrawerVisible(false)}
//           onSuccess={() => {
//             setDrawerVisible(false);
//             fetchOrders();
//           }}
//         />
//       </Drawer>
      
//       {/* 批量导入模态框 */}
//       <BatchImportModal
//         visible={importModalVisible}
//         onCancel={() => setImportModalVisible(false)}
//         onSuccess={handleImportSuccess}
//         entityType="order"
//         title="订单批量导入"
//       />
//     </div>
//   );
// };

// export default OrderList;











// // import React, { useEffect, useState } from 'react';
// // import {
// //   Table,
// //   Button,
// //   Space,
// //   Card,
// //   Typography,
// //   Tag,
// //   Drawer,
// //   message
// // } from 'antd';
// // import {
// //   PlusOutlined,
// //   EditOutlined,
// //   DeleteOutlined,
// //   EyeOutlined
// // } from '@ant-design/icons';
// // // import { useNavigate } from 'react-router-dom';
// // import OrderDetail from './OrderDetail';
// // import { orderService } from '@/services';
// // import { Order } from '@/types';

// // const { Title } = Typography;

// // const OrderList: React.FC = () => {
// //   const [orders, setOrders] = useState<Order[]>([]);
// //   const [loading, setLoading] = useState(false);
// //   const [drawerVisible, setDrawerVisible] = useState(false);
// //   const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
// //   const [currentOrderId, setCurrentOrderId] = useState<number | undefined>(undefined);
// //   // const navigate = useNavigate();

// //   // 获取订单数据
// //   const fetchOrders = async () => {
// //     setLoading(true);
// //     try {
// //       const data = await orderService.getOrders();
// //       setOrders(data);
// //     } catch (error) {
// //       message.error('获取订单数据失败');
// //     } finally {
// //       setLoading(false);
// //     }
// //   };

// //   useEffect(() => {
// //     fetchOrders();
// //   }, []);

// //   const handleDelete = async (id: number) => {
// //     try {
// //       await orderService.deleteOrder(id);
// //       message.success('订单删除成功');
// //       fetchOrders(); // 刷新列表
// //     } catch (error) {
// //       message.error('订单删除失败');
// //     }
// //   };

// //   const handleCreate = () => {
// //     setDetailMode('create');
// //     setCurrentOrderId(undefined);
// //     setDrawerVisible(true);
// //   };

// //   const handleEdit = (id: number) => {
// //     setDetailMode('edit');
// //     setCurrentOrderId(id);
// //     setDrawerVisible(true);
// //   };

// //   const handleView = (id: number) => {
// //     setDetailMode('view');
// //     setCurrentOrderId(id);
// //     setDrawerVisible(true);
// //   };

// //   const getStatusTag = (status: string) => {
// //     switch (status) {
// //       case 'pending':
// //         return <Tag color="default">待确认</Tag>;
// //       case 'confirmed':
// //         return <Tag color="blue">已确认</Tag>;
// //       case 'processing':
// //         return <Tag color="orange">处理中</Tag>;
// //       case 'shipped':
// //         return <Tag color="purple">已发货</Tag>;
// //       case 'delivered':
// //         return <Tag color="green">已交付</Tag>;
// //       case 'cancelled':
// //         return <Tag color="red">已取消</Tag>;
// //       default:
// //         return <Tag>{status}</Tag>;
// //     }
// //   };

// //   const columns = [
// //     {
// //       title: '订单号',
// //       dataIndex: 'orderNumber',
// //       key: 'orderNumber',
// //     },
// //     {
// //       title: '客户',
// //       dataIndex: ['customer', 'customerName'],
// //       key: 'customerName',
// //     },
// //     {
// //       title: '金额',
// //       dataIndex: 'amount',
// //       key: 'amount',
// //       render: (amount: number) => `¥${amount.toLocaleString()}`,
// //     },
// //     {
// //       title: '状态',
// //       dataIndex: 'status',
// //       key: 'status',
// //       render: (status: string) => getStatusTag(status),
// //     },
// //     {
// //       title: '创建时间',
// //       dataIndex: 'createdAt',
// //       key: 'createdAt',
// //       render: (date: string) => new Date(date).toLocaleDateString(),
// //     },
// //     {
// //       title: '预计交付日期',
// //       dataIndex: 'expectedDeliveryDate',
// //       key: 'expectedDeliveryDate',
// //     },
// //     {
// //       title: '负责人',
// //       dataIndex: ['assignedUser', 'username'],
// //       key: 'owner',
// //     },
// //     {
// //       title: '操作',
// //       key: 'action',
// //       render: (_: any, record: Order) => (
// //         <Space size="middle">
// //           <Button 
// //             type="primary" 
// //             icon={<EyeOutlined />} 
// //             size="small"
// //             onClick={() => handleView(record.id)}
// //           >
// //             查看
// //           </Button>
// //           <Button 
// //             icon={<EditOutlined />} 
// //             size="small"
// //             onClick={() => handleEdit(record.id)}
// //           >
// //             编辑
// //           </Button>
// //           <Button 
// //             icon={<DeleteOutlined />} 
// //             size="small" 
// //             danger
// //             onClick={() => handleDelete(record.id)}
// //           >
// //             删除
// //           </Button>
// //         </Space>
// //       ),
// //     },
// //   ];

// //   return (
// //     <div>
// //       <Title level={2}>订单管理</Title>
// //       <Card 
// //         title="订单列表"
// //         extra={
// //           <Button 
// //             type="primary" 
// //             icon={<PlusOutlined />} 
// //             onClick={handleCreate}
// //           >
// //             创建订单
// //           </Button>
// //         }
// //       >
// //         <Table 
// //           dataSource={orders} 
// //           columns={columns} 
// //           loading={loading}
// //           rowKey="id"
// //           pagination={{
// //             pageSize: 10,
// //           }}
// //         />
// //       </Card>

// //       {/* 使用 Drawer 显示订单详情 */}
// //       <Drawer
// //         title={detailMode === 'create' ? "创建订单" : detailMode === 'edit' ? "编辑订单" : "订单详情"}
// //         width={800}
// //         onClose={() => setDrawerVisible(false)}
// //         open={drawerVisible}
// //         bodyStyle={{ padding: 0 }}
// //       >
// //         <OrderDetail 
// //           orderId={currentOrderId} 
// //           mode={detailMode}
// //           onClose={() => {
// //             setDrawerVisible(false);
// //             fetchOrders(); // 关闭抽屉时刷新列表
// //           }}
// //         />
// //       </Drawer>
// //     </div>
// //   );
// // };

// // export default OrderList;











// // import React, { useEffect, useState } from 'react';
// // import {
// //   Table,
// //   Button,
// //   Space,
// //   Card,
// //   Typography,
// //   Tag,
// //   Drawer,
// //   message
// // } from 'antd';
// // import {
// //   PlusOutlined,
// //   EditOutlined,
// //   DeleteOutlined,
// //   EyeOutlined
// // } from '@ant-design/icons';
// // // import { useNavigate } from 'react-router-dom';
// // import OrderDetail from './OrderDetail';

// // const { Title } = Typography;

// // // 模拟订单数据类型
// // interface Order {
// //   id: number;
// //   order_number: string;
// //   customer_name: string;
// //   amount: number;
// //   status: 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
// //   created_at: string;
// //   expected_delivery: string;
// //   owner: string;
// // }

// // const OrderList: React.FC = () => {
// //   const [orders, setOrders] = useState<Order[]>([]);
// //   const [loading, setLoading] = useState(false);
// //   const [drawerVisible, setDrawerVisible] = useState(false);
// //   const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
// //   const [currentOrderId, setCurrentOrderId] = useState<number | undefined>(undefined);
// //   // const navigate = useNavigate();

// //   // 模拟获取订单数据
// //   const fetchOrders = async () => {
// //     setLoading(true);
// //     try {
// //       // 模拟API调用
// //       const mockData: Order[] = [
// //         {
// //           id: 1,
// //           order_number: 'ORD-2023001',
// //           customer_name: 'ABC公司',
// //           amount: 50000,
// //           status: 'confirmed',
// //           created_at: '2023-06-15',
// //           expected_delivery: '2023-06-30',
// //           owner: '张三'
// //         },
// //         {
// //           id: 2,
// //           order_number: 'ORD-2023002',
// //           customer_name: 'XYZ公司',
// //           amount: 75000,
// //           status: 'processing',
// //           created_at: '2023-06-18',
// //           expected_delivery: '2023-07-05',
// //           owner: '李四'
// //         },
// //         {
// //           id: 3,
// //           order_number: 'ORD-2023003',
// //           customer_name: 'DEF公司',
// //           amount: 30000,
// //           status: 'pending',
// //           created_at: '2023-06-20',
// //           expected_delivery: '2023-07-10',
// //           owner: '王五'
// //         }
// //       ];
// //       setOrders(mockData);
// //     } catch (error) {
// //       message.error('获取订单数据失败');
// //     } finally {
// //       setLoading(false);
// //     }
// //   };

// //   useEffect(() => {
// //     fetchOrders();
// //   }, []);

// //   const handleDelete = (id: number) => {
// //     setOrders(orders.filter(order => order.id !== id));
// //     message.success('订单删除成功');
// //   };

// //   const handleCreate = () => {
// //     setDetailMode('create');
// //     setCurrentOrderId(undefined);
// //     setDrawerVisible(true);
// //   };

// //   const handleEdit = (id: number) => {
// //     setDetailMode('edit');
// //     setCurrentOrderId(id);
// //     setDrawerVisible(true);
// //   };

// //   const handleView = (id: number) => {
// //     setDetailMode('view');
// //     setCurrentOrderId(id);
// //     setDrawerVisible(true);
// //   };

// //   const getStatusTag = (status: string) => {
// //     switch (status) {
// //       case 'pending':
// //         return <Tag color="default">待确认</Tag>;
// //       case 'confirmed':
// //         return <Tag color="blue">已确认</Tag>;
// //       case 'processing':
// //         return <Tag color="orange">处理中</Tag>;
// //       case 'shipped':
// //         return <Tag color="purple">已发货</Tag>;
// //       case 'delivered':
// //         return <Tag color="green">已交付</Tag>;
// //       case 'cancelled':
// //         return <Tag color="red">已取消</Tag>;
// //       default:
// //         return <Tag>{status}</Tag>;
// //     }
// //   };

// //   const columns = [
// //     {
// //       title: '订单号',
// //       dataIndex: 'order_number',
// //       key: 'order_number',
// //     },
// //     {
// //       title: '客户',
// //       dataIndex: 'customer_name',
// //       key: 'customer_name',
// //     },
// //     {
// //       title: '金额',
// //       dataIndex: 'amount',
// //       key: 'amount',
// //       render: (amount: number) => `¥${amount.toLocaleString()}`,
// //     },
// //     {
// //       title: '状态',
// //       dataIndex: 'status',
// //       key: 'status',
// //       render: (status: string) => getStatusTag(status),
// //     },
// //     {
// //       title: '创建时间',
// //       dataIndex: 'created_at',
// //       key: 'created_at',
// //     },
// //     {
// //       title: '预计交付日期',
// //       dataIndex: 'expected_delivery',
// //       key: 'expected_delivery',
// //     },
// //     {
// //       title: '负责人',
// //       dataIndex: 'owner',
// //       key: 'owner',
// //     },
// //     {
// //       title: '操作',
// //       key: 'action',
// //       render: (_: any, record: Order) => (
// //         <Space size="middle">
// //           <Button 
// //             type="primary" 
// //             icon={<EyeOutlined />} 
// //             size="small"
// //             onClick={() => handleView(record.id)}
// //           >
// //             查看
// //           </Button>
// //           <Button 
// //             icon={<EditOutlined />} 
// //             size="small"
// //             onClick={() => handleEdit(record.id)}
// //           >
// //             编辑
// //           </Button>
// //           <Button 
// //             icon={<DeleteOutlined />} 
// //             size="small" 
// //             danger
// //             onClick={() => handleDelete(record.id)}
// //           >
// //             删除
// //           </Button>
// //         </Space>
// //       ),
// //     },
// //   ];

// //   return (
// //     <div>
// //       <Title level={2}>订单管理</Title>
// //       <Card 
// //         title="订单列表"
// //         extra={
// //           <Button 
// //             type="primary" 
// //             icon={<PlusOutlined />} 
// //             onClick={handleCreate}
// //           >
// //             创建订单
// //           </Button>
// //         }
// //       >
// //         <Table 
// //           dataSource={orders} 
// //           columns={columns} 
// //           loading={loading}
// //           rowKey="id"
// //           pagination={{
// //             pageSize: 10,
// //           }}
// //         />
// //       </Card>

// //       {/* 使用 Drawer 显示订单详情 */}
// //       <Drawer
// //         title={detailMode === 'create' ? "创建订单" : detailMode === 'edit' ? "编辑订单" : "订单详情"}
// //         width={800}
// //         onClose={() => setDrawerVisible(false)}
// //         visible={drawerVisible}
// //         bodyStyle={{ padding: 0 }}
// //       >
// //         <OrderDetail 
// //           orderId={currentOrderId} 
// //           mode={detailMode}
// //           onClose={() => setDrawerVisible(false)}
// //         />
// //       </Drawer>
// //     </div>
// //   );
// // };

// // export default OrderList;
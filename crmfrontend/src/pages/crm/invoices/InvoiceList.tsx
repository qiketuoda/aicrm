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
import InvoiceDetail from './InvoiceDetail';
import { invoiceService, userService, customerService, contractService } from '@/services';
import { useAppSelector } from '@/hooks/redux';
import apiClient from '@/services/api';
import { Invoice, User } from '@/types';
import BatchImportModal from '@/components/common/BatchImportModal';
import BatchOperations from '@/components/common/BatchOperations';
import UnifiedSearch from '@/components/common/UnifiedSearch';
import { useOwnerField } from '@/hooks/useOwnerField';

const { Title } = Typography;

const InvoiceList: React.FC = () => {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
  const [currentInvoiceId, setCurrentInvoiceId] = useState<number | undefined>(undefined);
  const [importModalVisible, setImportModalVisible] = useState(false);
  // 添加批量操作状态
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  // 存储用户信息的缓存
  const [userCache, setUserCache] = useState<Record<number, any>>({});
  // 存储客户信息的缓存
  const [customerCache, setCustomerCache] = useState<Record<number, any>>({});

  // 存储合同信息的缓存
  const [contractCache, setContractCache] = useState<Record<number, any>>({});
  // 搜索参数
  const [searchParams, setSearchParams] = useState<any>({});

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


  // 获取发票数据
  const fetchInvoices = async (params?: any) => {
    setLoading(true);
    try {
      const data = await invoiceService.getInvoices(params || searchParams);
      const total = (apiClient as any).getLastTotalCount();
      setInvoices(data);
      
      // 更新分页信息，使用后端返回的总数
      setPagination(prev => ({
        ...prev,
        total: total
      }));
    } catch (error) {
      message.error('获取发票数据失败: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, [searchParams]);

  // 批量删除处理
  const handleBatchDelete = async (ids: React.Key[]) => {
    for (const id of ids) {
      await invoiceService.deleteInvoice(Number(id));
    }
    setSelectedRowKeys([]); // 清空选择
    fetchInvoices(); // 重新加载数据
  };

  const handleDelete = async (id: number) => {
    try {
      await invoiceService.deleteInvoice(id);
      message.success('发票删除成功');
      fetchInvoices(); // 重新加载数据
    } catch (error) {
      message.error('删除发票失败: ' + (error as Error).message);
    }
  };

  const handleCreate = () => {
    setDetailMode('create');
    setCurrentInvoiceId(undefined);
    setDrawerVisible(true);
  };

  const handleEdit = (id: number) => {
    setDetailMode('edit');
    setCurrentInvoiceId(id);
    setDrawerVisible(true);
  };

  const handleView = (id: number) => {
    setDetailMode('view');
    setCurrentInvoiceId(id);
    setDrawerVisible(true);
  };

  // 处理搜索
  const handleSearch = useCallback((params: any) => {
    setSearchParams(params);
  }, []);

  // 处理重置
  const handleReset = useCallback(() => {
    setSearchParams({});
  }, []);
  
  // 处理分页变化
  const handlePageChange = (page: number, pageSize?: number) => {
    if (pageSize && pageSize !== pagination.pageSize) {
      setPagination(prev => ({ ...prev, pageSize, page: 1 }));
    } else {
      setPagination(prev => ({ ...prev, page }));
    }
  };

  const handleImportSuccess = () => {
    setImportModalVisible(false);
    fetchInvoices(); // 重新加载数据
    message.success('发票导入成功');
  };

  const handleBatchExport = async () => {
    try {
      const ids = selectedRowKeys.map(key => Number(key));
      let url = '/crm/bulk-export/invoices';
      
      if (ids.length > 0) {
        url += `?ids=${ids.join(',')}`;
      }
      
      const response = await apiClient.get(url, { responseType: 'blob' });
      
      const urlBlob = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = urlBlob;
      link.setAttribute('download', `invoices_${new Date().getTime()}.xlsx`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      message.success('导出成功');
    } catch (error) {
      message.error('导出失败');
    }
  };

  const getStatusTag = (status: string) => {
    switch (status) {
      case 'draft':
        return <Tag color="default">草稿</Tag>;
      case 'issued':
        return <Tag color="blue">已开具</Tag>;
      case 'paid':
        return <Tag color="green">已支付</Tag>;
      case 'overdue':
        return <Tag color="orange">已逾期</Tag>;
      case 'cancelled':
        return <Tag color="red">已作废</Tag>;
      default:
        return <Tag color="default">未知</Tag>;
    }
  };

  const getTypeTag = (type: string) => {
    switch (type) {
      case 'vat':
        return <Tag color="blue">增值税发票</Tag>;
      case 'electronic':
        return <Tag color="purple">电子发票</Tag>;
      case 'normal':
      default:
        return <Tag color="green">普通发票</Tag>;
    }
  };

  // 更新发票数据以包含负责人姓名
  const [processedInvoices, setProcessedInvoices] = useState<any[]>([]);

  useEffect(() => {
    const processInvoices = async () => {
      const processed = await Promise.all(
        invoices.map(async (invoice) => {
          let ownerUsername = invoice.ownerUsername;
          
          // 如果owner_username为空但assigned_to有值，通过API获取用户信息
          if (!ownerUsername && invoice.assignedTo) {
            const user = await fetchUser(invoice.assignedTo);
            ownerUsername = user?.username || `用户${invoice.assignedTo}`;
          } else if (!ownerUsername && !invoice.assignedTo) {
            ownerUsername = '未分配';
          }
          // 获取客户名称
        let customerName = invoice.customerName;
        if (!customerName && invoice.customerId) {
          const customer = await fetchCustomer(invoice.customerId);
          customerName = customer?.customerName || `客户${invoice.customerId}`;
        } else if (!customerName && !invoice.customerId) {
          customerName = '未指定';
        }
        
        // 获取合同名称
        let contractName = invoice.contractName;
        if (!contractName && invoice.contractId) {
          const contract = await fetchContract(invoice.contractId);
          contractName = contract?.contractName || `合同${invoice.contractId}`;
        } else if (!contractName && !invoice.contractId) {
          contractName = '未指定';
        }
          return {
            ...invoice,
            ownerUsername: ownerUsername,
            customerName: customerName,
            contractName: contractName,
          // 使用ownerUsername字段来显示负责人
          };
        })
      );
      
      setProcessedInvoices(processed);
    };

    processInvoices();
  }, [invoices, fetchUser, fetchCustomer, fetchContract]);

  const columns = [
    {
      title: '发票编号',
      dataIndex: 'invoiceNumber',
      key: 'invoiceNumber',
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
      title: '发票类型',
      dataIndex: 'invoiceType',
      key: 'invoiceType',
      render: (invoiceType: string) => getTypeTag(invoiceType),
    },
    {
      title: '金额',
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
      title: '开票日期',
      dataIndex: 'issueDate',
      key: 'issueDate',
      render: (issueDate: string) => issueDate ? new Date(issueDate).toLocaleDateString('zh-CN') : '未设置',
    },
    {
      title: '到期日期',
      dataIndex: 'dueDate',
      key: 'dueDate',
      render: (dueDate: string) => dueDate ? new Date(dueDate).toLocaleDateString('zh-CN') : '未设置',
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
      <Title level={2}>发票管理</Title>
      <UnifiedSearch 
        moduleName="Invoice"
        onSearch={handleSearch}
        loading={loading}
        globalSearchConfig={{
          showKeywordSearch: true,
          showDateRangeSearch: true,
          keywordLabel: "发票编号、客户",
          dateRangeLabel: "开票时间"
        }}
      />
      <Card 
        title="发票列表"
        extra={
          <Space>
            <BatchOperations
              selectedRowKeys={selectedRowKeys}
              onBatchDelete={handleBatchDelete}
              entityType="invoice"
              entityName="发票"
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
              创建发票
            </Button>
          </Space>
        }
      >
        <Table 
          dataSource={processedInvoices} 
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

      {/* 使用 Drawer 显示发票详情 */}
      <Drawer
        title={detailMode === 'create' ? "创建发票" : detailMode === 'edit' ? "编辑发票" : "发票详情"}
        width={800}
        onClose={() => setDrawerVisible(false)}
        open={drawerVisible}
        bodyStyle={{ padding: 0 }}
      >
        <InvoiceDetail 
          invoiceId={currentInvoiceId} 
          mode={detailMode}
          onClose={() => setDrawerVisible(false)}
          onEdit={() => {
            setDetailMode('edit');
            setDrawerVisible(true);
          }}
          onSuccess={() => {
            setDrawerVisible(false);
            fetchInvoices();
          }}
        />
      </Drawer>
      
      {/* 批量导入模态框 */}
      <BatchImportModal
        visible={importModalVisible}
        onCancel={() => setImportModalVisible(false)}
        onSuccess={handleImportSuccess}
        entityType="invoice"
        title="发票批量导入"
      />
    </div>
  );
};

export default InvoiceList;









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
// import InvoiceDetail from './InvoiceDetail';
// import { invoiceService } from '@/services';
// import { Invoice } from '@/types';
// import BatchImportModal from '@/components/common/BatchImportModal';
// import BatchOperations from '@/components/common/BatchOperations';

// const { Title } = Typography;

// const InvoiceList: React.FC = () => {
//   const [invoices, setInvoices] = useState<Invoice[]>([]);
//   const [loading, setLoading] = useState(false);
//   const [drawerVisible, setDrawerVisible] = useState(false);
//   const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
//   const [currentInvoiceId, setCurrentInvoiceId] = useState<number | undefined>(undefined);
//   const [importModalVisible, setImportModalVisible] = useState(false);
//   // 添加批量操作状态
//   const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

//   // 表格行选择配置
//   const rowSelection = {
//     selectedRowKeys,
//     onChange: (newSelectedRowKeys: React.Key[]) => {
//       setSelectedRowKeys(newSelectedRowKeys);
//     },
//   };

//   // const navigate = useNavigate();

//   // 获取发票数据
//   const fetchInvoices = async () => {
//     setLoading(true);
//     try {
//       const data = await invoiceService.getInvoices();
//       setInvoices(data);
//     } catch (error) {
//       message.error('获取发票数据失败: ' + (error as Error).message);
//     } finally {
//       setLoading(false);
//     }
//   };


//   useEffect(() => {
//     fetchInvoices();
//   }, []);

//   // 批量删除处理
//   const handleBatchDelete = async (ids: React.Key[]) => {
//     for (const id of ids) {
//       await invoiceService.deleteInvoice(Number(id));
//     }
//     setSelectedRowKeys([]); // 清空选择
//     fetchInvoices(); // 重新加载数据
//   };

//   const handleDelete = async (id: number) => {
//     try {
//       await invoiceService.deleteInvoice(id);
//       message.success('发票删除成功');
//       fetchInvoices(); // 重新加载数据
//     } catch (error) {
//       message.error('删除发票失败: ' + (error as Error).message);
//     }
//   };

//   const handleCreate = () => {
//     setDetailMode('create');
//     setCurrentInvoiceId(undefined);
//     setDrawerVisible(true);
//   };

//   const handleEdit = (id: number) => {
//     setDetailMode('edit');
//     setCurrentInvoiceId(id);
//     setDrawerVisible(true);
//   };

//   const handleView = (id: number) => {
//     setDetailMode('view');
//     setCurrentInvoiceId(id);
//     setDrawerVisible(true);
//   };

//   const handleImportSuccess = () => {
//     setImportModalVisible(false);
//     fetchInvoices(); // 重新加载数据
//     message.success('发票导入成功');
//   };

//   const getStatusTag = (status: string) => {
//     switch (status) {
//       case 'draft':
//         return <Tag color="default">草稿</Tag>;
//       case 'issued':
//         return <Tag color="blue">已开具</Tag>;
//       case 'paid':
//         return <Tag color="green">已支付</Tag>;
//       case 'overdue':
//         return <Tag color="orange">已逾期</Tag>;
//       case 'cancelled':
//         return <Tag color="red">已作废</Tag>;
//       default:
//         return <Tag color="default">未知</Tag>;
//     }
//   };

//   const getTypeTag = (type: string) => {
//     switch (type) {
//       case 'vat':
//         return <Tag color="blue">增值税发票</Tag>;
//       case 'electronic':
//         return <Tag color="purple">电子发票</Tag>;
//       case 'normal':
//       default:
//         return <Tag color="green">普通发票</Tag>;
//     }
//   };


//   const columns = [
//     {
//       title: '发票编号',
//       dataIndex: 'invoiceNumber',
//       key: 'invoiceNumber',
//     },
//     {
//       title: '客户',
//       dataIndex: 'customerName',
//       key: 'customerName',
//       render: (customerName: string) => customerName || '未指定',
//     },
  
//     {
//       title: '合同',
//     dataIndex: 'contract',
//     key: 'contract',
//     render: (contract: any, record: Invoice) => {
//       if (contract && contract.contractName) {
//         return contract.contractName;
//       } else if (record.contractId) {
//         return `合同${record.contractId}`;
//       }
//       return '未指定';
//     },
//     },
//     {
//       title: '发票类型',
//       dataIndex: 'invoiceType',
//       key: 'invoiceType',
//       render: (invoiceType: string) => getTypeTag(invoiceType),
//     },
//     {
//       title: '金额',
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
//       title: '开票日期',
//       dataIndex: 'issueDate',
//       key: 'issueDate',
//       render: (issueDate: string) => issueDate ? new Date(issueDate).toLocaleDateString('zh-CN') : '未设置',
//     },
//     {
//       title: '到期日期',
//       dataIndex: 'dueDate',
//       key: 'dueDate',
//       render: (dueDate: string) => dueDate ? new Date(dueDate).toLocaleDateString('zh-CN') : '未设置',
//     },
//     {
//       title: '负责人',
//       dataIndex: 'owner',
//       key: 'owner',
//       render: (owner: any) => owner?.username || '未指定',
//     },
//     {
//       title: '操作',
//       key: 'action',
//       render: (_: any, record: Invoice) => (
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
//       <Title level={2}>发票管理</Title>
//       <Card 
//         title="发票列表"
//         extra={
//           <Space>
//             <BatchOperations
//               selectedRowKeys={selectedRowKeys}
//               onBatchDelete={handleBatchDelete}
//               entityType="invoice"
//               entityName="发票"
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
//               创建发票
//             </Button>
//           </Space>
//         }
//       >
//         <Table 
//           dataSource={invoices} 
//           columns={columns} 
//           loading={loading}
//           rowKey="id"
//           pagination={{
//             pageSize: 10,
//           }}
//           rowSelection={rowSelection}
//         />
//       </Card>

//       {/* 使用 Drawer 显示发票详情 */}
//       <Drawer
//         title={detailMode === 'create' ? "创建发票" : detailMode === 'edit' ? "编辑发票" : "发票详情"}
//         width={800}
//         onClose={() => setDrawerVisible(false)}
//         open={drawerVisible}
//         bodyStyle={{ padding: 0 }}
//       >
//         <InvoiceDetail 
//           invoiceId={currentInvoiceId} 
//           mode={detailMode}
//           onClose={() => setDrawerVisible(false)}
//           onSuccess={() => {
//             setDrawerVisible(false);
//             fetchInvoices();
//           }}
//         />
//       </Drawer>
      
//       {/* 批量导入模态框 */}
//       <BatchImportModal
//         visible={importModalVisible}
//         onCancel={() => setImportModalVisible(false)}
//         onSuccess={handleImportSuccess}
//         entityType="invoice"
//         title="发票批量导入"
//       />
//     </div>
//   );
// };

// export default InvoiceList;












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
// //   EyeOutlined,
// //   UploadOutlined
// // } from '@ant-design/icons';
// // // import { useNavigate } from 'react-router-dom';
// // import InvoiceDetail from './InvoiceDetail';
// // import { invoiceService, customerService, contractService, userService } from '@/services';
// // import { Invoice, Customer, Contract, User } from '@/types';
// // import BatchImportModal from '@/components/common/BatchImportModal';

// // const { Title } = Typography;

// // const InvoiceList: React.FC = () => {
// //   const [invoices, setInvoices] = useState<Invoice[]>([]);
// //   const [loading, setLoading] = useState(false);
// //   const [drawerVisible, setDrawerVisible] = useState(false);
// //   const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
// //   const [currentInvoiceId, setCurrentInvoiceId] = useState<number | undefined>(undefined);
// //   const [importModalVisible, setImportModalVisible] = useState(false);

// //   // const navigate = useNavigate();

// //   // 获取发票数据
// //   const fetchInvoices = async () => {
// //     setLoading(true);
// //     try {
// //       const data = await invoiceService.getInvoices();
// //       setInvoices(data);
// //     } catch (error) {
// //       message.error('获取发票数据失败: ' + (error as Error).message);
// //     } finally {
// //       setLoading(false);
// //     }
// //   };



// //   useEffect(() => {
// //     fetchInvoices();
// //   }, []);

// //   const handleDelete = async (id: number) => {
// //     try {
// //       await invoiceService.deleteInvoice(id);
// //       message.success('发票删除成功');
// //       fetchInvoices(); // 重新加载数据
// //     } catch (error) {
// //       message.error('删除发票失败: ' + (error as Error).message);
// //     }
// //   };

// //   const handleCreate = () => {
// //     setDetailMode('create');
// //     setCurrentInvoiceId(undefined);
// //     setDrawerVisible(true);
// //   };

// //   const handleEdit = (id: number) => {
// //     setDetailMode('edit');
// //     setCurrentInvoiceId(id);
// //     setDrawerVisible(true);
// //   };

// //   const handleView = (id: number) => {
// //     setDetailMode('view');
// //     setCurrentInvoiceId(id);
// //     setDrawerVisible(true);
// //   };

// //   const handleImportSuccess = () => {
// //     setImportModalVisible(false);
// //     fetchInvoices(); // 重新加载数据
// //     message.success('发票导入成功');
// //   };

// //   const getStatusTag = (status: string) => {
// //     switch (status) {
// //       case 'draft':
// //         return <Tag color="default">草稿</Tag>;
// //       case 'issued':
// //         return <Tag color="blue">已开具</Tag>;
// //       case 'paid':
// //         return <Tag color="green">已支付</Tag>;
// //       case 'overdue':
// //         return <Tag color="orange">已逾期</Tag>;
// //       case 'cancelled':
// //         return <Tag color="red">已作废</Tag>;
// //       default:
// //         return <Tag color="default">未知</Tag>;
// //     }
// //   };

// //   const getTypeTag = (type: string) => {
// //     switch (type) {
// //       case 'vat':
// //         return <Tag color="blue">增值税发票</Tag>;
// //       case 'electronic':
// //         return <Tag color="purple">电子发票</Tag>;
// //       case 'normal':
// //       default:
// //         return <Tag color="green">普通发票</Tag>;
// //     }
// //   };



// //   const columns = [
// //     {
// //       title: '发票编号',
// //       dataIndex: 'invoice',
// //       key: 'invoice',
// //       render: (invoice: Invoice) => invoice?.invoiceNumber || '未指定发票编号',
// //     },
// //     {
// //       title: '客户',
// //       dataIndex: 'customer',
// //       key: 'customer',
// //       render: (customer: any) => customer?.customerName || '未指定',
// //     },
// //     {
// //       title: '合同',
// //       dataIndex: 'contract',
// //       key: 'contract',
// //       render: (contract: any) => contract?.contractName || '未指定',
// //     },
// //     {
// //       title: '发票类型',
// //       dataIndex: 'invoiceType',
// //       key: 'invoiceType',
// //       render: (invoiceType: string) => getTypeTag(invoiceType),
// //     },
// //     {
// //       title: '金额',
// //       dataIndex: 'amount',
// //       key: 'amount',
// //       render: (amount: number) => `¥${amount?.toLocaleString()}`,
// //     },
// //     {
// //       title: '状态',
// //       dataIndex: 'status',
// //       key: 'status',
// //       render: (status: string) => getStatusTag(status),
// //     },
// //     {
// //       title: '开票日期',
// //       dataIndex: 'issueDate',
// //       key: 'issueDate',
// //       render: (issueDate: string) => issueDate ? new Date(issueDate).toLocaleDateString('zh-CN') : '未设置',
// //     },
// //     {
// //       title: '到期日期',
// //       dataIndex: 'dueDate',
// //       key: 'dueDate',
// //       render: (dueDate: string) => dueDate ? new Date(dueDate).toLocaleDateString('zh-CN') : '未设置',
// //     },
// //     {
// //       title: '负责人',
// //       dataIndex: 'owner',
// //       key: 'owner',
// //       render: (owner: any) => owner?.username || '未指定',
// //     },
// //     {
// //       title: '操作',
// //       key: 'action',
// //       render: (_: any, record: Invoice) => (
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
// //       <Title level={2}>发票管理</Title>
// //       <Card 
// //         title="发票列表"
// //         extra={
// //           <Space>
// //             <Button 
// //               type="primary" 
// //               icon={<UploadOutlined />} 
// //               onClick={() => setImportModalVisible(true)}
// //             >
// //               批量导入
// //             </Button>
// //             <Button 
// //               type="primary" 
// //               icon={<PlusOutlined />} 
// //               onClick={handleCreate}
// //             >
// //               创建发票
// //             </Button>
// //           </Space>
// //         }
// //       >
// //         <Table 
// //           dataSource={invoices} 
// //           columns={columns} 
// //           loading={loading}
// //           rowKey="id"
// //           pagination={{
// //             pageSize: 10,
// //           }}
// //         />
// //       </Card>

// //       {/* 使用 Drawer 显示发票详情 */}
// //       <Drawer
// //         title={detailMode === 'create' ? "创建发票" : detailMode === 'edit' ? "编辑发票" : "发票详情"}
// //         width={800}
// //         onClose={() => setDrawerVisible(false)}
// //         open={drawerVisible}
// //         bodyStyle={{ padding: 0 }}
// //       >
// //         <InvoiceDetail 
// //           invoiceId={currentInvoiceId} 
// //           mode={detailMode}
// //           onClose={() => setDrawerVisible(false)}
// //           onSuccess={() => {
// //             setDrawerVisible(false);
// //             fetchInvoices();
// //           }}
// //         />
// //       </Drawer>
      
// //       {/* 批量导入模态框 */}
// //       <BatchImportModal
// //         visible={importModalVisible}
// //         onCancel={() => setImportModalVisible(false)}
// //         onSuccess={handleImportSuccess}
// //         entityType="invoice"
// //         title="发票批量导入"
// //       />
// //     </div>
// //   );
// // };

// // export default InvoiceList;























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
// // import InvoiceDetail from './InvoiceDetail';
// // import { invoiceService } from '@/services';
// // import { Invoice } from '@/types';

// // const { Title } = Typography;

// // const InvoiceList: React.FC = () => {
// //   const [invoices, setInvoices] = useState<Invoice[]>([]);
// //   const [loading, setLoading] = useState(false);
// //   const [drawerVisible, setDrawerVisible] = useState(false);
// //   const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
// //   const [currentInvoiceId, setCurrentInvoiceId] = useState<number | undefined>(undefined);
// //   // const navigate = useNavigate();

// //   // 获取发票数据
// //   const fetchInvoices = async () => {
// //     setLoading(true);
// //     try {
// //       const data = await invoiceService.getInvoices();
// //       setInvoices(data);
// //     } catch (error) {
// //       message.error('获取发票数据失败');
// //     } finally {
// //       setLoading(false);
// //     }
// //   };

// //   useEffect(() => {
// //     fetchInvoices();
// //   }, []);

// //   const handleDelete = async (id: number) => {
// //     try {
// //       await invoiceService.deleteInvoice(id);
// //       message.success('发票删除成功');
// //       fetchInvoices(); // 重新加载数据
// //     } catch (error) {
// //       message.error('删除发票失败');
// //     }
// //   };

// //   const handleCreate = () => {
// //     setDetailMode('create');
// //     setCurrentInvoiceId(undefined);
// //     setDrawerVisible(true);
// //   };

// //   const handleEdit = (id: number) => {
// //     setDetailMode('edit');
// //     setCurrentInvoiceId(id);
// //     setDrawerVisible(true);
// //   };

// //   const handleView = (id: number) => {
// //     setDetailMode('view');
// //     setCurrentInvoiceId(id);
// //     setDrawerVisible(true);
// //   };

// //   const getStatusTag = (status: string) => {
// //     switch (status) {
// //       case 'draft':
// //         return <Tag color="default">草稿</Tag>;
// //       case 'issued':
// //         return <Tag color="blue">已开具</Tag>;
// //       case 'paid':
// //         return <Tag color="green">已支付</Tag>;
// //       case 'overdue':
// //         return <Tag color="orange">已逾期</Tag>;
// //       case 'cancelled':
// //         return <Tag color="red">已作废</Tag>;
// //       default:
// //         return <Tag>{status}</Tag>;
// //     }
// //   };

// //   const columns = [
// //     {
// //       title: '发票编号',
// //       dataIndex: 'invoiceNumber',
// //       key: 'invoiceNumber',
// //     },
// //     {
// //       title: '客户',
// //       dataIndex: 'customerName',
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
// //       title: '开票日期',
// //       dataIndex: 'issueDate',
// //       key: 'issueDate',
// //     },
// //     {
// //       title: '到期日期',
// //       dataIndex: 'dueDate',
// //       key: 'dueDate',
// //     },
// //     {
// //       title: '负责人',
// //       dataIndex: 'assignedTo',
// //       key: 'assignedTo',
// //     },
// //     {
// //       title: '操作',
// //       key: 'action',
// //       render: (_: any, record: Invoice) => (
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
// //       <Title level={2}>发票管理</Title>
// //       <Card 
// //         title="发票列表"
// //         extra={
// //           <Button 
// //             type="primary" 
// //             icon={<PlusOutlined />} 
// //             onClick={handleCreate}
// //           >
// //             创建发票
// //           </Button>
// //         }
// //       >
// //         <Table 
// //           dataSource={invoices} 
// //           columns={columns} 
// //           loading={loading}
// //           rowKey="id"
// //           pagination={{
// //             pageSize: 10,
// //           }}
// //         />
// //       </Card>

// //       {/* 使用 Drawer 显示发票详情 */}
// //       <Drawer
// //         title={detailMode === 'create' ? "创建发票" : detailMode === 'edit' ? "编辑发票" : "发票详情"}
// //         width={800}
// //         onClose={() => setDrawerVisible(false)}
// //         open={drawerVisible}
// //         bodyStyle={{ padding: 0 }}
// //       >
// //         <InvoiceDetail 
// //           invoiceId={currentInvoiceId} 
// //           mode={detailMode}
// //           onClose={() => {
// //             setDrawerVisible(false);
// //             fetchInvoices(); // 关闭抽屉时刷新数据
// //           }}
// //         />
// //       </Drawer>
// //     </div>
// //   );
// // };

// // export default InvoiceList;
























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
// // import InvoiceDetail from './InvoiceDetail';

// // const { Title } = Typography;

// // // 发票数据类型
// // interface Invoice {
// //   id: number;
// //   invoice_number: string;
// //   customer_name: string;
// //   amount: number;
// //   status: 'draft' | 'issued' | 'paid' | 'overdue' | 'cancelled';
// //   invoice_date: string;
// //   due_date: string;
// //   owner: string;
// // }

// // const InvoiceList: React.FC = () => {
// //   const [invoices, setInvoices] = useState<Invoice[]>([]);
// //   const [loading, setLoading] = useState(false);
// //   const [drawerVisible, setDrawerVisible] = useState(false);
// //   const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
// //   const [currentInvoiceId, setCurrentInvoiceId] = useState<number | undefined>(undefined);
// //   // const navigate = useNavigate();

// //   // 获取发票数据
// //   const fetchInvoices = async () => {
// //     setLoading(true);
// //     try {
// //       // 模拟API调用
// //       const mockData: Invoice[] = [
// //         {
// //           id: 1,
// //           invoice_number: 'INV-2023001',
// //           customer_name: 'ABC公司',
// //           amount: 50000,
// //           status: 'issued',
// //           invoice_date: '2023-06-15',
// //           due_date: '2023-07-15',
// //           owner: '张三'
// //         },
// //         {
// //           id: 2,
// //           invoice_number: 'INV-2023002',
// //           customer_name: 'XYZ公司',
// //           amount: 75000,
// //           status: 'paid',
// //           invoice_date: '2023-06-18',
// //           due_date: '2023-07-18',
// //           owner: '李四'
// //         },
// //         {
// //           id: 3,
// //           invoice_number: 'INV-2023003',
// //           customer_name: 'DEF公司',
// //           amount: 30000,
// //           status: 'draft',
// //           invoice_date: '2023-06-20',
// //           due_date: '2023-07-20',
// //           owner: '王五'
// //         }
// //       ];
// //       setInvoices(mockData);
// //     } catch (error) {
// //       message.error('获取发票数据失败');
// //     } finally {
// //       setLoading(false);
// //     }
// //   };

// //   useEffect(() => {
// //     fetchInvoices();
// //   }, []);

// //   const handleDelete = (id: number) => {
// //     setInvoices(invoices.filter(invoice => invoice.id !== id));
// //     message.success('发票删除成功');
// //   };

// //   const handleCreate = () => {
// //     setDetailMode('create');
// //     setCurrentInvoiceId(undefined);
// //     setDrawerVisible(true);
// //   };

// //   const handleEdit = (id: number) => {
// //     setDetailMode('edit');
// //     setCurrentInvoiceId(id);
// //     setDrawerVisible(true);
// //   };

// //   const handleView = (id: number) => {
// //     setDetailMode('view');
// //     setCurrentInvoiceId(id);
// //     setDrawerVisible(true);
// //   };

// //   const getStatusTag = (status: string) => {
// //     switch (status) {
// //       case 'draft':
// //         return <Tag color="default">草稿</Tag>;
// //       case 'issued':
// //         return <Tag color="blue">已开具</Tag>;
// //       case 'paid':
// //         return <Tag color="green">已支付</Tag>;
// //       case 'overdue':
// //         return <Tag color="orange">已逾期</Tag>;
// //       case 'cancelled':
// //         return <Tag color="red">已作废</Tag>;
// //       default:
// //         return <Tag>{status}</Tag>;
// //     }
// //   };

// //   const columns = [
// //     {
// //       title: '发票编号',
// //       dataIndex: 'invoice_number',
// //       key: 'invoice_number',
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
// //       title: '开票日期',
// //       dataIndex: 'invoice_date',
// //       key: 'invoice_date',
// //     },
// //     {
// //       title: '到期日期',
// //       dataIndex: 'due_date',
// //       key: 'due_date',
// //     },
// //     {
// //       title: '负责人',
// //       dataIndex: 'owner',
// //       key: 'owner',
// //     },
// //     {
// //       title: '操作',
// //       key: 'action',
// //       render: (_: any, record: Invoice) => (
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
// //       <Title level={2}>发票管理</Title>
// //       <Card 
// //         title="发票列表"
// //         extra={
// //           <Button 
// //             type="primary" 
// //             icon={<PlusOutlined />} 
// //             onClick={handleCreate}
// //           >
// //             创建发票
// //           </Button>
// //         }
// //       >
// //         <Table 
// //           dataSource={invoices} 
// //           columns={columns} 
// //           loading={loading}
// //           rowKey="id"
// //           pagination={{
// //             pageSize: 10,
// //           }}
// //         />
// //       </Card>

// //       {/* 使用 Drawer 显示发票详情 */}
// //       <Drawer
// //         title={detailMode === 'create' ? "创建发票" : detailMode === 'edit' ? "编辑发票" : "发票详情"}
// //         width={800}
// //         onClose={() => setDrawerVisible(false)}
// //         open={drawerVisible}
// //         bodyStyle={{ padding: 0 }}
// //       >
// //         <InvoiceDetail 
// //           invoiceId={currentInvoiceId} 
// //           mode={detailMode}
// //           onClose={() => setDrawerVisible(false)}
// //         />
// //       </Drawer>
// //     </div>
// //   );
// // };

// // export default InvoiceList;
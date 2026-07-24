import React, { useEffect, useState } from 'react';
import {
  Table,
  Button,
  Space,
  Card,
  Typography,
  Tag,
  Drawer,
  message,
  Popconfirm,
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
import OpportunityDetail from './OpportunityDetail';
// 引入聚合接口服务和统一数据模型
import { opportunityService,customerService,userService } from '@/services';
import { Opportunity,Customer, User} from '@/types';
import OpportunityCreateModal from './OpportunityCreateModal'; // 导入新的创建模态框
import BatchImportModal from '@/components/common/BatchImportModal';
import BatchOperations from '@/components/common/BatchOperations';
import UnifiedSearch from '@/components/common/UnifiedSearch';
import { useOwnerField } from '@/hooks/useOwnerField';
import { useAppSelector } from '@/hooks/redux';
import apiClient from '@/services/api';


const { Title } = Typography;

// 扩展机会模型以兼容表格显示
interface OpportunityListItem extends Opportunity {
  customerName?: string;
  owner?: string;
  projectCategory?: string; // 新增：商机类型字段
}

const OpportunityList: React.FC = () => {
    const [opportunities, setOpportunities] = useState<OpportunityListItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [drawerVisible, setDrawerVisible] = useState(false);
    const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
    const [currentOpportunityId, setCurrentOpportunityId] = useState<number | undefined>(undefined);
    const [importModalVisible, setImportModalVisible] = useState(false);
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [users, setUsers] = useState<User[]>([]);
    // 添加批量操作状态
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [createDrawerVisible, setCreateDrawerVisible] = useState(false);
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

    // 获取客户数据
    // const fetchCustomers = async () => {
    //   try {
    //     const data = await customerService.getCustomers();
    //     setCustomers(data);
    //   } catch (error) {
    //     message.error('获取客户数据失败');
    //   }
    // };

    // 获取用户数据
    // const fetchUsers = async () => {
    //   try {
    //     const data = await userService.getUsers(0, 100);
    //     setUsers(data);
    //   } catch (error) {
    //     message.error('获取用户数据失败');
    //   }
    // };

    // 批量删除处理
    const handleBatchDelete = async (ids: React.Key[]) => {
      for (const id of ids) {
        await opportunityService.deleteOpportunity(Number(id));
      }
      setSelectedRowKeys([]); // 清空选择
      fetchOpportunities(); // 重新加载数据
    };

    // 获取商机数据 - 使用聚合接口服务
    const fetchOpportunities = async (searchParams?: any) => {
      setLoading(true);
      try {
        // 使用聚合接口服务获取数据（会自动根据环境决定使用真实数据还是演示数据）
        const opportunitiesData = await opportunityService.getOpportunities(searchParams);
        const total = (apiClient as any).getLastTotalCount();
        
        // 获取关联的客户和用户数据
        const [customersData, usersData] = await Promise.all([
          customerService.getCustomers(), 
          userService.getUsers(0, 100)
        ]);
        
        // 更新状态
        setCustomers(customersData);
        setUsers(usersData);
        
        // 将商机数据与客户、用户数据合并
        const enrichedData = opportunitiesData.map(opportunity => {
          const customer = customersData.find(c => c.id === opportunity.customerId);
          const user = usersData.find(u => u.id === opportunity.assignedTo);
          
          return {
            ...opportunity,
            customerName: customer ? customer.customerName : '未知客户',
            owner: user ? user.username : '未知负责人'
          };
        });
        
        setOpportunities(enrichedData);
        
        // 更新分页信息，使用后端返回的总数
        setPagination(prev => ({
          ...prev,
          total: total
        }));
      } catch (error) {
        message.error('获取商机数据失败: ' + (error as Error).message);
      } finally {
        setLoading(false);
      }
    };


    // 3个数据并行处理逻辑
    // 获取商机数据 - 使用聚合接口服务
    // const fetchOpportunities = async () => {
    //   setLoading(true);
    //   try {
    //     // 并行获取所有需要的数据
    //     const [opportunitiesData, customersData, usersData] = await Promise.all([
    //       opportunityService.getOpportunities(),
    //       customerService.getCustomers(),
    //       userService.getUsers(0, 100)
    //     ]);
    
    //     // 更新状态
    //     setCustomers(customersData);
    //     setUsers(usersData);
    
    //     // 将商机数据与客户、用户数据合并
    //     const enrichedData = opportunitiesData.map(opportunity => {
    //       const customer = customersData.find(c => c.id === opportunity.customerId);
    //       const user = usersData.find(u => u.id === opportunity.assignedTo);
        
    //       return {
    //         ...opportunity,
    //         customerName: customer ? customer.customerName : '未知客户',
    //         owner: user ? user.username : '未知负责人'
    //       };
    //     });
    
    //     setOpportunities(enrichedData);
    //   } catch (error) {
    //     message.error('获取商机数据失败: ' + (error as Error).message);
    //   } finally {
    //     setLoading(false);
    //   }
    // };


    useEffect(() => {
      fetchOpportunities();
    }, []);

  const handleDelete = async (id: number) => {
    try {
      await opportunityService.deleteOpportunity(id);
      setOpportunities(opportunities.filter(opportunity => opportunity.id !== id));
      message.success('商机删除成功');
    } catch (error) {
      console.error('删除商机失败:', error);
      message.error('删除商机失败');
    }
  };

  const handleCreate = () => {
    // 使用新的创建模态框
    setCreateDrawerVisible(true);
  };
  
  const handleCreateDrawerCancel = () => {
    setCreateDrawerVisible(false);
  };

  const handleCreateDrawerSuccess = () => {
    setCreateDrawerVisible(false);
    fetchOpportunities(); // 重新加载数据
  };

  const handleEdit = (id: number) => {
    setDetailMode('edit');
    setCurrentOpportunityId(id);
    setDrawerVisible(true);
  };

  const handleView = (id: number) => {
    setDetailMode('view');
    setCurrentOpportunityId(id);
    setDrawerVisible(true);
  };

  const handleImportSuccess = () => {
    setImportModalVisible(false);
    fetchOpportunities(); // 重新加载数据
    message.success('商机导入成功');
  };


  const handleSearch = (params: any) => {
  setLoading(true);
  // 调用带搜索参数的API查询方法
  fetchOpportunities(params)
    .finally(() => {
      setLoading(false);
    });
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
      let url = '/crm/bulk-export/opportunities';
      
      if (ids.length > 0) {
        url += `?ids=${ids.join(',')}`;
      }
      
      const response = await apiClient.get(url, { responseType: 'blob' });
      
      // 创建下载链接
      const urlBlob = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = urlBlob;
      link.setAttribute('download', `opportunities_${new Date().getTime()}.xlsx`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      message.success('导出成功');
    } catch (error) {
      message.error('导出失败');
    }
  };
  const getStageTag = (stage: string) => {
    switch (stage) {
      case 'lead':
        return <Tag color="default">线索</Tag>;
      case 'qualified':
        return <Tag color="blue">已确认</Tag>;
      case 'proposal':
        return <Tag color="orange">方案</Tag>;
      case 'negotiation':
        return <Tag color="gold">谈判</Tag>;
      case 'won':
        return <Tag color="green">成功</Tag>;
      case 'lost':
        return <Tag color="red">失败</Tag>;
      default:
        return <Tag color="default">未知</Tag>;
    }
  };

  const columns = [
    {
      title: '商机名称',
      dataIndex: 'opportunityName',
      key: 'opportunityName',
    },
    {
      title: '项目类型',
      dataIndex: 'projectCategory',
      key: 'projectCategory',
      render: (projectCategory: string) => projectCategory || '-',
    },
    {
      title: '客户',
      dataIndex: 'customerName',
      key: 'customerName',
    },
    {
      title: '金额',
      dataIndex: 'amount',
      key: 'amount',
      render: (amount: number, _record: OpportunityListItem) => `¥${amount?.toLocaleString()}`,
    },
    {
      title: '阶段',
      dataIndex: 'opportunityStage',
      key: 'opportunityStage',
      render: (opportunityStage: string) => getStageTag(opportunityStage),
    },
    {
      title: '成交概率',
      dataIndex: 'probability',
      key: 'probability',
      render: (probability: number) => `${(probability * 100).toFixed(2)}%`,
    },
    {
      title: '预计成交日期',
      dataIndex: 'expectedCloseDate',
      key: 'expectedCloseDate',
    },
    ...(canSeeOwner() ? [{
      title: '负责人',
      dataIndex: 'owner',
      key: 'owner',
    }] : []),
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: OpportunityListItem) => (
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
          <Popconfirm
            title="确定要删除这个商机吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button icon={<DeleteOutlined />} size="small" danger>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Title level={2}>商机管理</Title>
      <UnifiedSearch 
      moduleName="Opportunity"
      onSearch={handleSearch}
      loading={loading}
      globalSearchConfig={{
        showKeywordSearch: true,
        showDateRangeSearch: true,
        keywordLabel: "商机名称、客户",
        dateRangeLabel: "创建时间"
      }}
    />
      <Card 
        title="商机列表"
        extra={
          <Space>
            <BatchOperations
              selectedRowKeys={selectedRowKeys}
              onBatchDelete={handleBatchDelete}
              entityType="opportunity"
              entityName="商机"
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
              创建商机
            </Button>
          </Space>
        }
      >
        <Table 
          dataSource={opportunities} 
          columns={columns} 
          loading={loading}
          rowKey="id"
          rowSelection={rowSelection}
          pagination={false} // 禁用Table自带的分页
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

      {/* 使用 Drawer 显示商机详情 */}
      <Drawer
        title={ detailMode === 'edit' ? "编辑商机" : "商机详情"}
        width={800}
        onClose={() => setDrawerVisible(false)}
        open={drawerVisible}
        bodyStyle={{ padding: 0 }}
      >
        <OpportunityDetail
          opportunityId={currentOpportunityId}
          mode={detailMode}
          onClose={() => setDrawerVisible(false)}
          onEdit={() => {
            setDetailMode('edit');
            setDrawerVisible(true);
          }}
          onSuccess={() => {
            setDrawerVisible(false);
            fetchOpportunities();
          }}
        />
      </Drawer>
      
      {/* 新增：创建商机抽屉 - 使用OpportunityCreateModal组件 */}
      <Drawer
        title="创建商机"
        width={800}
        onClose={handleCreateDrawerCancel}
        open={createDrawerVisible}
        bodyStyle={{ padding: 0 }}
        destroyOnClose={true} // 确保关闭时销毁内容以重置状态
      >
        <OpportunityCreateModal
          visible={createDrawerVisible}
          onCancel={handleCreateDrawerCancel}
          onSuccess={handleCreateDrawerSuccess}
        />
      </Drawer>

      {/* 批量导入模态框 */}
      <BatchImportModal
        visible={importModalVisible}
        onCancel={() => setImportModalVisible(false)}
        onSuccess={handleImportSuccess}
        entityType="opportunity"
        title="商机批量导入"
      />
    </div>
  );
};

export default OpportunityList;















// import React, { useEffect, useState } from 'react';
// import {
//   Table,
//   Button,
//   Space,
//   Card,
//   Typography,
//   Tag,
//   Drawer,
//   message,
//   Popconfirm
// } from 'antd';
// import {
//   PlusOutlined,
//   EditOutlined,
//   DeleteOutlined,
//   EyeOutlined,
//   UploadOutlined
// } from '@ant-design/icons';
// // import { useNavigate } from 'react-router-dom';
// import OpportunityDetail from './OpportunityDetail';
// // 引入聚合接口服务和统一数据模型
// import { opportunityService,customerService,userService } from '@/services';
// import { Opportunity,Customer, User} from '@/types';
// import BatchImportModal from '@/components/common/BatchImportModal';
// import UnifiedSearch from '@/components/common/UnifiedSearch';


// const { Title } = Typography;

// // 扩展机会模型以兼容表格显示
// interface OpportunityListItem extends Opportunity {
//   customerName?: string;
//   owner?: string;
// }

// const OpportunityList: React.FC = () => {
//     const [opportunities, setOpportunities] = useState<OpportunityListItem[]>([]);
//     const [loading, setLoading] = useState(false);
//     const [drawerVisible, setDrawerVisible] = useState(false);
//     const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
//     const [currentOpportunityId, setCurrentOpportunityId] = useState<number | undefined>(undefined);
//     const [importModalVisible, setImportModalVisible] = useState(false);
//     const [customers, setCustomers] = useState<Customer[]>([]);
//     const [users, setUsers] = useState<User[]>([]);

//     // 获取客户数据
//     // const fetchCustomers = async () => {
//     //   try {
//     //     const data = await customerService.getCustomers();
//     //     setCustomers(data);
//     //   } catch (error) {
//     //     message.error('获取客户数据失败');
//     //   }
//     // };

//     // 获取用户数据
//     // const fetchUsers = async () => {
//     //   try {
//     //     const data = await userService.getUsers(0, 100);
//     //     setUsers(data);
//     //   } catch (error) {
//     //     message.error('获取用户数据失败');
//     //   }
//     // };

//     // 获取商机数据 - 使用聚合接口服务
//     const fetchOpportunities = async () => {
//       setLoading(true);
//       try {
//         // 使用聚合接口服务获取数据（会自动根据环境决定使用真实数据还是演示数据）
//         const opportunitiesData = await opportunityService.getOpportunities();
        
//         // 获取关联的客户和用户数据
//         const [customersData, usersData] = await Promise.all([
//           customerService.getCustomers(), 
//           userService.getUsers(0, 100)
//         ]);
        
//         // 更新状态
//         setCustomers(customersData);
//         setUsers(usersData);
        
//         // 将商机数据与客户、用户数据合并
//         const enrichedData = opportunitiesData.map(opportunity => {
//           const customer = customersData.find(c => c.id === opportunity.customerId);
//           const user = usersData.find(u => u.id === opportunity.assignedTo);
          
//           return {
//             ...opportunity,
//             customerName: customer ? customer.customerName : '未知客户',
//             owner: user ? (user.fullName || user.username) : '未知负责人'
//           };
//         });
        
//         setOpportunities(enrichedData);
//       } catch (error) {
//         message.error('获取商机数据失败: ' + (error as Error).message);
//       } finally {
//         setLoading(false);
//       }
//     };


//     // 3个数据并行处理逻辑
//     // 获取商机数据 - 使用聚合接口服务
//     // const fetchOpportunities = async () => {
//     //   setLoading(true);
//     //   try {
//     //     // 并行获取所有需要的数据
//     //     const [opportunitiesData, customersData, usersData] = await Promise.all([
//     //       opportunityService.getOpportunities(),
//     //       customerService.getCustomers(),
//     //       userService.getUsers(0, 100)
//     //     ]);
        
//     //     // 更新状态
//     //     setCustomers(customersData);
//     //     setUsers(usersData);
        
//     //     // 将商机数据与客户、用户数据合并
//     //     const enrichedData = opportunitiesData.map(opportunity => {
//     //       const customer = customersData.find(c => c.id === opportunity.customerId);
//     //       const user = usersData.find(u => u.id === opportunity.assignedTo);
          
//     //       return {
//     //         ...opportunity,
//     //         customerName: customer ? customer.customerName : '未知客户',
//     //         owner: user ? (user.fullName || user.username) : '未知负责人'
//     //       };
//     //     });
        
//     //     setOpportunities(enrichedData);
//     //   } catch (error) {
//     //     message.error('获取商机数据失败: ' + (error as Error).message);
//     //   } finally {
//     //     setLoading(false);
//     //   }
//     // };


//     useEffect(() => {
//       fetchOpportunities();
//     }, []);

//   const handleDelete = async (id: number) => {
//     try {
//       await opportunityService.deleteOpportunity(id);
//       setOpportunities(opportunities.filter(opportunity => opportunity.id !== id));
//       message.success('商机删除成功');
//     } catch (error) {
//       console.error('删除商机失败:', error);
//       message.error('删除商机失败');
//     }
//   };

//   const handleCreate = () => {
//     setDetailMode('create');
//     setCurrentOpportunityId(undefined);
//     setDrawerVisible(true);
//   };

//   const handleEdit = (id: number) => {
//     setDetailMode('edit');
//     setCurrentOpportunityId(id);
//     setDrawerVisible(true);
//   };

//   const handleView = (id: number) => {
//     setDetailMode('view');
//     setCurrentOpportunityId(id);
//     setDrawerVisible(true);
//   };

//   const handleImportSuccess = () => {
//     setImportModalVisible(false);
//     fetchOpportunities(); // 重新加载数据
//     message.success('商机导入成功');
//   };


//   const handleSearch = (_params: any) => {
//   setLoading(true);
//   // 这里应该调用带参数的API查询方法
//   // 由于现有代码没有展示带参数的查询方法，需要在对应service中添加
//   setTimeout(() => {
//     // 示例过滤逻辑，实际应通过API完成
//     const filteredData = opportunities.filter(_item => {
//       // 根据传入参数过滤数据
//       return true; // 示例直接返回全部数据
//     });
//     setOpportunities(filteredData);
//     setLoading(false);
//   }, 500);
// };
//   const getStageTag = (stage: string) => {
//     switch (stage) {
//       case 'lead':
//         return <Tag color="default">线索</Tag>;
//       case 'qualified':
//         return <Tag color="blue">已确认</Tag>;
//       case 'proposal':
//         return <Tag color="orange">方案</Tag>;
//       case 'negotiation':
//         return <Tag color="gold">谈判</Tag>;
//       case 'won':
//         return <Tag color="green">成功</Tag>;
//       case 'lost':
//         return <Tag color="red">失败</Tag>;
//       default:
//         return <Tag color="default">未知</Tag>;
//     }
//   };

//   const columns = [
//     {
//       title: '商机名称',
//       dataIndex: 'opportunityName',
//       key: 'opportunityName',
//     },
//     {
//       title: '客户',
//       dataIndex: 'customerName',
//       key: 'customerName',
//     },
//     {
//       title: '金额',
//       dataIndex: 'amount',
//       key: 'amount',
//       render: (amount: number, _record: OpportunityListItem) => `¥${amount?.toLocaleString()}`,
//     },
//     {
//       title: '阶段',
//       dataIndex: 'opportunityStage',
//       key: 'opportunityStage',
//       render: (opportunityStage: string) => getStageTag(opportunityStage),
//     },
//     {
//       title: '成交概率',
//       dataIndex: 'probability',
//       key: 'probability',
//       render: (probability: number) => `${Math.round(probability * 100)}%`,
//     },
//     {
//       title: '预计成交日期',
//       dataIndex: 'expectedCloseDate',
//       key: 'expectedCloseDate',
//     },
//     {
//       title: '负责人',
//       dataIndex: 'owner',
//       key: 'owner',
//     },
//     {
//       title: '创建时间',
//       dataIndex: 'createdAt',
//       key: 'createdAt',
//     },
//     {
//       title: '操作',
//       key: 'action',
//       render: (_: any, record: OpportunityListItem) => (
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
//           <Popconfirm
//             title="确定要删除这个商机吗？"
//             onConfirm={() => handleDelete(record.id)}
//             okText="确定"
//             cancelText="取消"
//           >
//             <Button icon={<DeleteOutlined />} size="small" danger>
//               删除
//             </Button>
//           </Popconfirm>
//         </Space>
//       ),
//     },
//   ];

//   return (
//     <div>
//       <Title level={2}>商机管理</Title>
//       <UnifiedSearch 
//       moduleName="Opportunity"
//       onSearch={handleSearch}
//       loading={loading}
//       globalSearchConfig={{
//         showKeywordSearch: true,
//         showDateRangeSearch: true,
//         keywordLabel: "商机名称、客户",
//         dateRangeLabel: "创建时间"
//       }}
//     />
//       <Card 
//         title="商机列表"
//         extra={
//           <Space>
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
//               创建商机
//             </Button>
//           </Space>
//         }
//       >
//         <Table 
//           dataSource={opportunities} 
//           columns={columns} 
//           loading={loading}
//           rowKey="id"
//           pagination={{
//             pageSize: 10,
//           }}
//         />
//       </Card>

//       {/* 使用 Drawer 显示商机详情 */}
//       <Drawer
//         title={detailMode === 'create' ? "创建商机" : detailMode === 'edit' ? "编辑商机" : "商机详情"}
//         width={800}
//         onClose={() => setDrawerVisible(false)}
//         open={drawerVisible}
//         bodyStyle={{ padding: 0 }}
//       >
//         <OpportunityDetail 
//           opportunityId={currentOpportunityId} 
//           mode={detailMode}
//           onClose={() => setDrawerVisible(false)}
//           onSuccess={() => {
//             setDrawerVisible(false);
//             fetchOpportunities();
//           }}
//         />
//       </Drawer>
      
//       {/* 批量导入模态框 */}
//       <BatchImportModal
//         visible={importModalVisible}
//         onCancel={() => setImportModalVisible(false)}
//         onSuccess={handleImportSuccess}
//         entityType="opportunity"
//         title="商机批量导入"
//       />
//     </div>
//   );
// };

// export default OpportunityList;













// import React, { useEffect, useState } from 'react';
// import {
//   Table,
//   Button,
//   Space,
//   Card,
//   Typography,
//   Tag,
//   Drawer,
//   message,
//   Popconfirm
// } from 'antd';
// import {
//   PlusOutlined,
//   EditOutlined,
//   DeleteOutlined,
//   EyeOutlined
// } from '@ant-design/icons';
// // import { useNavigate } from 'react-router-dom';
// import OpportunityDetail from './OpportunityDetail';

// const { Title } = Typography;

// interface Opportunity {
//   id: number;
//   name: string;
//   customer_id: number;
//   customer_name: string;
//   value: number;
//   stage: 'lead' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost';
//   probability: number;
//   expected_close_date: string;
//   owner: string;
//   created_at: string;
// }

// const OpportunityList: React.FC = () => {
//   const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
//   const [loading, setLoading] = useState(false);
//   const [drawerVisible, setDrawerVisible] = useState(false);
//   const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
//   const [currentOpportunityId, setCurrentOpportunityId] = useState<number | undefined>(undefined);
//   // const navigate = useNavigate();

//   // 模拟获取商机数据
//   const fetchOpportunities = async () => {
//     setLoading(true);
//     try {
//       // 模拟API调用
//       const mockData: Opportunity[] = [
//         {
//           id: 1,
//           name: '企业级软件采购商机',
//           customer_id: 1,
//           customer_name: '阿里巴巴集团',
//           value: 500000,
//           stage: 'negotiation',
//           probability: 75,
//           expected_close_date: '2023-07-30',
//           owner: '张三',
//           created_at: '2023-05-01'
//         },
//         {
//           id: 2,
//           name: '云服务年度合同',
//           customer_id: 2,
//           customer_name: '腾讯科技',
//           value: 1200000,
//           stage: 'proposal',
//           probability: 50,
//           expected_close_date: '2023-08-15',
//           owner: '李四',
//           created_at: '2023-06-01'
//         }
//       ];
//       setOpportunities(mockData);
//     } catch (error) {
//       message.error('获取商机数据失败');
//     } finally {
//       setLoading(false);
//     }
//   };

//   useEffect(() => {
//     fetchOpportunities();
//   }, []);

//   const handleDelete = (id: number) => {
//     setOpportunities(opportunities.filter(opportunity => opportunity.id !== id));
//     message.success('商机删除成功');
//   };

//   const handleCreate = () => {
//     setDetailMode('create');
//     setCurrentOpportunityId(undefined);
//     setDrawerVisible(true);
//   };

//   const handleEdit = (id: number) => {
//     setDetailMode('edit');
//     setCurrentOpportunityId(id);
//     setDrawerVisible(true);
//   };

//   const handleView = (id: number) => {
//     setDetailMode('view');
//     setCurrentOpportunityId(id);
//     setDrawerVisible(true);
//   };

//   const getStageTag = (stage: string) => {
//     switch (stage) {
//       case 'lead':
//         return <Tag color="default">线索</Tag>;
//       case 'qualified':
//         return <Tag color="blue">已确认</Tag>;
//       case 'proposal':
//         return <Tag color="orange">方案</Tag>;
//       case 'negotiation':
//         return <Tag color="gold">谈判</Tag>;
//       case 'won':
//         return <Tag color="green">成功</Tag>;
//       case 'lost':
//         return <Tag color="red">失败</Tag>;
//       default:
//         return <Tag color="default">未知</Tag>;
//     }
//   };

//   const columns = [
//     {
//       title: '商机名称',
//       dataIndex: 'name',
//       key: 'name',
//     },
//     {
//       title: '客户',
//       dataIndex: 'customer_name',
//       key: 'customer_name',
//     },
//     {
//       title: '金额',
//       dataIndex: 'value',
//       key: 'value',
//       render: (value: number) => `¥${value.toLocaleString()}`,
//     },
//     {
//       title: '阶段',
//       dataIndex: 'stage',
//       key: 'stage',
//       render: (stage: string) => getStageTag(stage),
//     },
//     {
//       title: '成交概率',
//       dataIndex: 'probability',
//       key: 'probability',
//       render: (probability: number) => `${probability}%`,
//     },
//     {
//       title: '预计成交日期',
//       dataIndex: 'expected_close_date',
//       key: 'expected_close_date',
//     },
//     {
//       title: '负责人',
//       dataIndex: 'owner',
//       key: 'owner',
//     },
//     {
//       title: '创建时间',
//       dataIndex: 'created_at',
//       key: 'created_at',
//     },
//     {
//       title: '操作',
//       key: 'action',
//       render: (_: any, record: Opportunity) => (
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
//           <Popconfirm
//             title="确定要删除这个商机吗？"
//             onConfirm={() => handleDelete(record.id)}
//             okText="确定"
//             cancelText="取消"
//           >
//             <Button icon={<DeleteOutlined />} size="small" danger>
//               删除
//             </Button>
//           </Popconfirm>
//         </Space>
//       ),
//     },
//   ];

//   return (
//     <div>
//       <Title level={2}>商机管理</Title>
//       <Card 
//         title="商机列表"
//         extra={
//           <Button 
//             type="primary" 
//             icon={<PlusOutlined />} 
//             onClick={handleCreate}
//           >
//             创建商机
//           </Button>
//         }
//       >
//         <Table 
//           dataSource={opportunities} 
//           columns={columns} 
//           loading={loading}
//           rowKey="id"
//           pagination={{
//             pageSize: 10,
//           }}
//         />
//       </Card>

//       {/* 使用 Drawer 显示商机详情 */}
//       <Drawer
//         title={detailMode === 'create' ? "创建商机" : detailMode === 'edit' ? "编辑商机" : "商机详情"}
//         width={800}
//         onClose={() => setDrawerVisible(false)}
//         visible={drawerVisible}
//         bodyStyle={{ padding: 0 }}
//       >
//         <OpportunityDetail 
//           opportunityId={currentOpportunityId} 
//           mode={detailMode}
//           onClose={() => setDrawerVisible(false)}
//         />
//       </Drawer>
//     </div>
//   );
// };

// export default OpportunityList;
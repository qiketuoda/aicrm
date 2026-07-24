import React, { useEffect, useState } from 'react';
import {
  Table,
  Button,
  Space,
  Card,
  Typography,
  Tag,
  message,
  Popconfirm,
  Drawer,
  Pagination
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
  UploadOutlined,
  WechatOutlined,
  ReloadOutlined,
  DownloadOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import FollowupDetail from './FollowupDetail';
import { followUpService, customerService, contactService,userService } from '@/services';
import { FollowUp,Customer,Contact,User } from '@/types';
import BatchImportModal from '@/components/common/BatchImportModal';
import BatchOperations from '@/components/common/BatchOperations';
import UnifiedSearch from '@/components/common/UnifiedSearch';
import { useOwnerField } from '@/hooks/useOwnerField';
import { useAppSelector } from '@/hooks/redux';
import apiClient from '@/services/api';


const { Title } = Typography;

const FollowupList: React.FC = () => {
  const [followups, setFollowups] = useState<FollowUp[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]); // 添加客户数据状态
  const [contacts, setContacts] = useState<Contact[]>([]); // 添加联系人数据状态
  const [users, setUsers] = useState<User[]>([]); // 添加用户数据状态
  const [loading, setLoading] = useState(false);
  const [syncingIds, setSyncingIds] = useState<number[]>([]); // 正在同步的跟进记录ID
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
  const [currentFollowupId, setCurrentFollowupId] = useState<number | undefined>(undefined);
  const [importModalVisible, setImportModalVisible] = useState(false);
  // const navigate = useNavigate();
  // 添加批量操作状态
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const { canSeeOwner } = useOwnerField();
  const { user } = useAppSelector(state => state.auth);
  const isAdmin = user?.isAdmin || false;
  
  // 分页参数类型
  interface PaginationParams {
    page: number;
    pageSize: number;
    total: number;
  }
  
  // 分页状态，默认 pageSize=20
  const [pagination, setPagination] = useState<PaginationParams>({
    page: 1,
    pageSize: 20,
    total: 0
  });

  // 获取跟进记录数据
  const fetchFollowups = async (searchParams: any = {}, page: number = 1) => {
    setLoading(true);
    try {
      // 合并搜索参数和分页参数
      const params = {
        ...searchParams,
        skip: (page - 1) * pagination.pageSize,
        limit: pagination.pageSize
      };
      const data = await followUpService.getFollowUps(params);
      const total = (apiClient as any).getLastTotalCount();
      
      // 为每个跟进记录加载关联的联系人
      const followupsWithContacts = await Promise.all(
        data.map(async (followup) => {
          try {
            const contacts = await followUpService.getFollowupContacts(followup.id);
            return {
              ...followup,
              contacts
            };
          } catch (error) {
            console.error(`获取跟进记录 ${followup.id} 的联系人失败:`, error);
            return followup;
          }
        })
      );
      
      setFollowups(followupsWithContacts);
      
      // 更新分页信息，使用后端返回的总数
      setPagination(prev => ({
        ...prev,
        total: total
      }));
    } catch (error) {
      message.error('获取跟进记录数据失败: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };


  // 获取客户数据
  const fetchCustomers = async () => {
    try {
      const data = await customerService.getCustomers();
      setCustomers(data);
    } catch (error) {
      message.error('获取客户数据失败: ' + (error as Error).message);
    }
  };

  // 获取联系人数据
  const fetchContacts = async () => {
    try {
      const data = await contactService.getContacts();
      setContacts(data);
    } catch (error) {
      message.error('获取联系人数据失败: ' + (error as Error).message);
    }
  };

  // 获取用户数据
  const fetchUsers = async () => {
    try {
      const data = await userService.getUsers(0, 1000);
      setUsers(data);
    } catch (error) {
      message.error('获取用户数据失败: ' + (error as Error).message);
    }
  };

  useEffect(() => {
    fetchFollowups();
    fetchCustomers(); // 同时获取客户数据
    fetchContacts(); // 同时获取联系人数据
    fetchUsers();
  }, []);

  // 监听分页状态变化，自动加载数据
  useEffect(() => {
    fetchFollowups({}, pagination.page);
  }, [pagination.page, pagination.pageSize]);

  const handleDelete = async (id: number) => {
    try {
      await followUpService.deleteFollowUp(id);
      message.success('跟进记录删除成功');
      fetchFollowups(); // 重新加载数据
    } catch (error) {
      message.error('删除跟进记录失败: ' + (error as Error).message);
    }
  };

  // 手动同步到企微
  const handleSyncToWechat = async (id: number) => {
    try {
      setSyncingIds(prev => [...prev, id]);
      // TODO: 调用后端同步接口
      // await followUpService.syncFollowupToWechat(id);
      message.success('同步到企微成功');
      fetchFollowups(); // 重新加载数据
    } catch (error) {
      message.error('同步到企微失败: ' + (error as Error).message);
    } finally {
      setSyncingIds(prev => prev.filter(item => item !== id));
    }
  };

  // 批量删除处理
  const handleBatchDelete = async (ids: React.Key[]) => {
    for (const id of ids) {
      await followUpService.deleteFollowUp(Number(id));
    }
    setSelectedRowKeys([]); // 清空选择
    fetchFollowups(); // 重新加载数据
  };

  const handleCreate = () => {
    setDetailMode('create');
    setCurrentFollowupId(undefined);
    setDrawerVisible(true);
  };

  const handleEdit = (id: number) => {
    setDetailMode('edit');
    setCurrentFollowupId(id);
    setDrawerVisible(true);
  };

  const handleView = (id: number) => {
    setDetailMode('view');
    setCurrentFollowupId(id);
    setDrawerVisible(true);
  };

  const handleSearch = (params: any) => {
    setPagination(prev => ({ ...prev, page: 1 }));
    fetchFollowups(params, 1);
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
      let url = '/crm/bulk-export/follow-ups';
      
      if (ids.length > 0) {
        url += `?ids=${ids.join(',')}`;
      }
      
      const response = await apiClient.get(url, { responseType: 'blob' });
      
      // 创建下载链接
      const urlBlob = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = urlBlob;
      link.setAttribute('download', `follow_ups_${new Date().getTime()}.xlsx`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      message.success('导出成功');
    } catch (error) {
      message.error('导出失败');
    }
  };

  const handleImportSuccess = () => {
    setImportModalVisible(false);
    fetchFollowups(); // 重新加载数据
    message.success('跟进记录导入成功');
  };

  // // 手动同步到企微
  // const handleSyncToWechat = async (id: number) => {
  //   try {
  //     setSyncingIds(prev => [...prev, id]);
  //     await followUpService.syncFollowupToWechat(id);
  //     message.success('同步到企微成功');
  //     fetchFollowups(); // 重新加载数据
  //   } catch (error) {
  //     message.error('同步到企微失败: ' + (error as Error).message);
  //   } finally {
  //     setSyncingIds(prev => prev.filter(item => item !== id));
  //   }
  // };

  const getTypeTag = (type: string) => {
    switch (type) {
      case 'call':
        return <Tag color="blue">电话</Tag>;
      case 'visit':
        return <Tag color="green">拜访</Tag>;
      case 'email':
        return <Tag color="orange">邮件</Tag>;
      default:
        return <Tag color="default">其他</Tag>;
    }
  };

  const columns = [
    {
      title: '主题',
      dataIndex: 'subject',
      key: 'subject',
      render: (subject: string) => subject || '-'
    },
    {
      title: '客户',
      dataIndex: 'customerId',
      key: 'customerId',
      render: (customerId: number, record: FollowUp) => {
        // 优先使用关联对象中的客户名称，如果不存在则使用customerId查找
        if (record.customerId) {
          const customer = customers.find(c => c.id === customerId);
          return customer ? customer.customerName : customerId;
        } else {
          // 后备方案：在客户数据中查找对应的客户名称
          const customer = customers.find(c => c.id === customerId);
          return customer ? customer.customerName : customerId;
        }
      }
    },
    {
      title: '联系人',
      dataIndex: 'contacts',
      key: 'contacts',
      render: (_: any, record: any) => {
        if (record.contacts && record.contacts.length > 0) {
          // 只显示前2个联系人
          const displayContacts = record.contacts.slice(0, 2);
          return (
            <div>
              {displayContacts.map((contact: any) => (
                <div key={contact.id}>{contact.name}</div>
              ))}
            </div>
          );
        }
        return '-';
      }
    },
    {
      title: '跟进方式',
      dataIndex: 'followUpType',
      key: 'tyfollowUpTypee',
      render: (type: string) => getTypeTag(type),
    },
    {
      title: '跟进内容',
      dataIndex: 'content',
      key: 'content',
    },
    {
      title: '企微同步',
      dataIndex: 'syncToWechatWork',
      key: 'syncToWechatWork',
      render: (syncToWechatWork: boolean, record: FollowUp) => {
        if (!syncToWechatWork) {
          return <Tag color="default">未开启</Tag>;
        }
        
        const statusMap: Record<string, { color: string; text: string }> = {
          success: { color: 'green', text: '已同步' },
          failed: { color: 'red', text: '同步失败' },
          syncing: { color: 'blue', text: '同步中' },
          pending: { color: 'orange', text: '待同步' }
        };
        
        const status = record.syncStatus || 'pending';
        const statusInfo = statusMap[status] || statusMap.pending;
        
        return <Tag color={statusInfo.color}>{statusInfo.text}</Tag>;
      }
    },
    // 只有管理员可以看到跟进人列
    ...(canSeeOwner() ? [{
      title: '跟进人',
      dataIndex: 'assignedTo',
      key: 'assignedTo',
      render: (assignedTo: number) => {
        // 在用户数据中查找对应的用户名称
        const user = users.find(u => u.id === assignedTo);
        return user ? user.username : `用户${assignedTo}`;
      }
    }] : []),
    {
      title: '跟进时间',
      dataIndex: 'scheduledTime',
      key: 'scheduledTime',
      render: (followUpTime: string) => {
        if (!followUpTime) return '-';
        // 格式化日期时间显示
        try {
          const date = new Date(followUpTime);
          return isNaN(date.getTime()) ? followUpTime : date.toLocaleString('zh-CN');
        } catch (e) {
          return followUpTime;
        }
      }
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
       render: (createdAt: string) => {
        if (!createdAt) return '-';
        // 格式化日期时间显示
        try {
          const date = new Date(createdAt);
          return isNaN(date.getTime()) ? createdAt : date.toLocaleString('zh-CN');
        } catch (e) {
          return createdAt;
        }
      }
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: FollowUp) => (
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
          {/* 企微同步按钮 - 只有开启了同步的记录才显示 */}
          {record.syncToWechatWork && (
            <Button
              icon={<WechatOutlined />}
              size="small"
              loading={syncingIds.includes(record.id)}
              onClick={() => handleSyncToWechat(record.id)}
              disabled={record.syncStatus === 'syncing'}
            >
              {record.syncStatus === 'success' ? '重新同步' : '同步企微'}
            </Button>
          )}
          <Popconfirm
            title="确定要删除这条跟进记录吗？"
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

  // 表格行选择配置
  const rowSelection = {
    selectedRowKeys,
    onChange: (newSelectedRowKeys: React.Key[]) => {
      setSelectedRowKeys(newSelectedRowKeys);
    },
  };

  // 重新渲染详情组件的函数
  const renderDetailComponent = () => {
    if (!drawerVisible) return null;
    
    return (
      <FollowupDetail
          followupId={currentFollowupId}
          mode={detailMode}
          onClose={() => setDrawerVisible(false)}
          onEdit={() => {
            setDetailMode('edit');
            setDrawerVisible(true);
          }}
          onSuccess={() => {
            setDrawerVisible(false);
            fetchFollowups();
          }}
        />
    );
  };

  return (
    <div>
      <Title level={2}>跟进记录管理</Title>
      <UnifiedSearch 
          onSearch={handleSearch} 
          loading={loading}
          moduleName="FollowUp"
          globalSearchConfig={{
            keywordLabel: "主题/内容",
            showDateRangeSearch: true,
            dateRangeLabel: "创建时间"
          }}
        />
      <Card
        title="跟进记录列表"
        extra={
    <Space>
      <BatchOperations
        selectedRowKeys={selectedRowKeys}
        onBatchDelete={handleBatchDelete}
        entityType="followup"
        entityName="跟进记录"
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
      <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
        创建跟进记录
      </Button>
    </Space>
    }
    >
        <Table 
          dataSource={followups} 
          columns={columns} 
          loading={loading}
          rowKey="id"
          rowSelection={rowSelection} // 添加行选择功能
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

      <Drawer
        title={detailMode === 'create' ? "创建跟进记录" : detailMode === 'edit' ? "编辑跟进记录" : "跟进记录详情"}
        width={720}
        onClose={() => setDrawerVisible(false)}
        open={drawerVisible}
        destroyOnHidden
      >
        {renderDetailComponent()}
      </Drawer>
      
      {/* 批量导入模态框 */}
      <BatchImportModal
        visible={importModalVisible}
        onCancel={() => setImportModalVisible(false)}
        onSuccess={handleImportSuccess}
        entityType="followup"
        title="跟进记录批量导入"
      />
    </div>
  );
};

export default FollowupList;













// import React, { useEffect, useState } from 'react';
// import {
//   Table,
//   Button,
//   Space,
//   Card,
//   Typography,
//   Tag,
//   message,
//   Popconfirm,
//   Drawer
// } from 'antd';
// import {
//   PlusOutlined,
//   EditOutlined,
//   DeleteOutlined,
//   EyeOutlined
// } from '@ant-design/icons';
// // import { useNavigate } from 'react-router-dom';
// import FollowupDetail from './FollowupDetail';
// import { followUpService } from '@/services';
// import { FollowUp } from '@/types';

// const { Title } = Typography;

// const FollowupList: React.FC = () => {
//   const [followups, setFollowups] = useState<FollowUp[]>([]);
//   const [loading, setLoading] = useState(false);
//   const [drawerVisible, setDrawerVisible] = useState(false);
//   const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
//   const [currentFollowupId, setCurrentFollowupId] = useState<number | undefined>(undefined);
//   // const navigate = useNavigate();

//   // 获取跟进记录数据
//   const fetchFollowups = async () => {
//     setLoading(true);
//     try {
//       const data = await followUpService.getFollowUps();
//       setFollowups(data);
//     } catch (error) {
//       message.error('获取跟进记录数据失败: ' + (error as Error).message);
//     } finally {
//       setLoading(false);
//     }
//   };

//   useEffect(() => {
//     fetchFollowups();
//   }, []);

//   const handleDelete = async (id: number) => {
//     try {
//       await followUpService.deleteFollowUp(id);
//       setFollowups(followups.filter(followup => followup.id !== id));
//       message.success('跟进记录删除成功');
//     } catch (error) {
//       message.error('删除跟进记录失败: ' + (error as Error).message);
//     }
//   };

//   const handleCreate = () => {
//     setDetailMode('create');
//     setCurrentFollowupId(undefined);
//     setDrawerVisible(true);
//   };

//   const handleEdit = (id: number) => {
//     setCurrentFollowupId(id);
//     setDetailMode('edit');
//     setDrawerVisible(true);
//   };

//   const handleView = (id: number) => {
//     setCurrentFollowupId(id);
//     setDetailMode('view');
//     setDrawerVisible(true);
//   };

//   const getStatusTag = (status: string) => {
//     switch (status) {
//       case 'planned':
//         return <Tag color="blue">计划中</Tag>;
//       case 'completed':
//         return <Tag color="green">已完成</Tag>;
//       case 'cancelled':
//         return <Tag color="red">已取消</Tag>;
//       default:
//         return <Tag>{status}</Tag>;
//     }
//   };

//   const getTypeTag = (type: string) => {
//     switch (type) {
//       case 'call':
//         return <Tag>电话</Tag>;
//       case 'visit':
//         return <Tag>拜访</Tag>;
//       case 'email':
//         return <Tag>邮件</Tag>;
//       case 'meeting':
//         return <Tag>会议</Tag>;
//       case 'other':
//         return <Tag>其他</Tag>;
//       default:
//         return <Tag>{type}</Tag>;
//     }
//   };

//   const columns = [
//     {
//       title: '客户',
//       dataIndex: 'customerId',
//       key: 'customerId',
//       render: (_: any, record: FollowUp) => record.customerId || 'N/A'
//     },
//     {
//       title: '联系人',
//       dataIndex: 'contactId',
//       key: 'contactId',
//       render: (_: any, record: FollowUp) => record.contactId || 'N/A'
//     },
//     {
//       title: '主题',
//       dataIndex: 'subject',
//       key: 'subject',
//     },
//     {
//       title: '类型',
//       dataIndex: 'followUpType',
//       key: 'followUpType',
//       render: (text: string) => getTypeTag(text)
//     },
//     {
//       title: '状态',
//       dataIndex: 'followUpStatus',
//       key: 'followUpStatus',
//       render: (text: string) => getStatusTag(text)
//     },
//     {
//       title: '计划时间',
//       dataIndex: 'scheduledTime',
//       key: 'scheduledTime',
//     },
//     {
//       title: '创建时间',
//       dataIndex: 'createdAt',
//       key: 'createdAt',
//     },
//     {
//       title: '操作',
//       key: 'action',
//       render: (_: any, record: FollowUp) => (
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
//             title="确定要删除这条跟进记录吗？"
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

//   // 重新渲染详情组件的函数
//   const renderDetailComponent = () => {
//     if (!drawerVisible) return null;
    
//     return (
//       <FollowupDetail 
//         followupId={currentFollowupId}
//         mode={detailMode}
//         onClose={() => setDrawerVisible(false)}
//         onSuccess={() => {
//           setDrawerVisible(false);
//           fetchFollowups();
//         }}
//       />
//     );
//   };

//   return (
//     <div>
//       <Card>
//         <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
//           <Title level={4} style={{ margin: 0 }}>跟进记录管理</Title>
//           <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
//             创建跟进记录
//           </Button>
//         </div>
//         <Table 
//           dataSource={followups} 
//           columns={columns} 
//           loading={loading}
//           rowKey="id"
//           pagination={{ pageSize: 10 }}
//         />
//       </Card>

//       <Drawer
//         title={detailMode === 'create' ? "创建跟进记录" : detailMode === 'edit' ? "编辑跟进记录" : "跟进记录详情"}
//         width={720}
//         onClose={() => setDrawerVisible(false)}
//         open={drawerVisible}
//         destroyOnHidden={true}
//       >
//         {renderDetailComponent()}
//       </Drawer>
//     </div>
//   );
// };

// export default FollowupList;











// import React, { useEffect, useState } from 'react';
// import {
//   Table,
//   Button,
//   Space,
//   Card,
//   Typography,
//   Tag,
//   message,
//   Popconfirm,
//   Drawer
// } from 'antd';
// import {
//   PlusOutlined,
//   EditOutlined,
//   DeleteOutlined,
//   EyeOutlined
// } from '@ant-design/icons';
// // import { useNavigate } from 'react-router-dom';
// import FollowupDetail from './FollowupDetail';

// const { Title } = Typography;

// // 跟进记录数据类型
// interface Followup {
//   id: number;
//   customer_name: string;
//   contact_name: string;
//   title: string;
//   type: string;
//   status: 'planned' | 'completed' | 'cancelled';
//   scheduled_at: string;
//   creator: string;
//   created_at: string;
// }

// const FollowupList: React.FC = () => {
//   const [followups, setFollowups] = useState<Followup[]>([]);
//   const [loading, setLoading] = useState(false);
//   const [drawerVisible, setDrawerVisible] = useState(false);
//   const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
//   const [currentFollowupId, setCurrentFollowupId] = useState<number | undefined>(undefined);
//   // const navigate = useNavigate();


//   // 模拟获取跟进记录数据
//   const fetchFollowups = async () => {
//     setLoading(true);
//     try {
//       // 模拟API调用
//       const mockData: Followup[] = [
//         {
//           id: 1,
//           customer_name: '阿里巴巴集团',
//           contact_name: '张三',
//           title: '电话沟通产品需求',
//           type: 'call',
//           status: 'completed',
//           scheduled_at: '2023-06-15 10:00',
//           creator: '销售经理',
//           created_at: '2023-06-15'
//         },
//         {
//           id: 2,
//           customer_name: '腾讯科技',
//           contact_name: '李四',
//           title: '现场拜访',
//           type: 'visit',
//           status: 'planned',
//           scheduled_at: '2023-06-20 14:00',
//           creator: '销售经理',
//           created_at: '2023-06-16'
//         },
//         {
//           id: 3,
//           customer_name: '字节跳动',
//           contact_name: '王五',
//           title: '合同条款确认',
//           type: 'meeting',
//           status: 'cancelled',
//           scheduled_at: '2023-06-18 09:30',
//           creator: '销售经理',
//           created_at: '2023-06-17'
//         }
//       ];
//       setFollowups(mockData);
//     } catch (error) {
//       message.error('获取跟进记录数据失败');
//     } finally {
//       setLoading(false);
//     }
//   };

//   useEffect(() => {
//     fetchFollowups();
//   }, []);

//   const handleDelete = (id: number) => {
//     setFollowups(followups.filter(followup => followup.id !== id));
//     message.success('跟进记录删除成功');
//   };

//   const handleCreate = () => {
//     setDetailMode('create');
//     setCurrentFollowupId(undefined);
//     setDrawerVisible(true);
//   };

//   const handleEdit = (id: number) => {
//     setCurrentFollowupId(id);
//     setDetailMode('edit');
//     setDrawerVisible(true);
//   };

//   const handleView = (id: number) => {
//     setCurrentFollowupId(id);
//     setDetailMode('view');
//     setDrawerVisible(true);
//   };

//   const getStatusTag = (status: string) => {
//     switch (status) {
//       case 'planned':
//         return <Tag color="blue">计划中</Tag>;
//       case 'completed':
//         return <Tag color="green">已完成</Tag>;
//       case 'cancelled':
//         return <Tag color="red">已取消</Tag>;
//       default:
//         return <Tag>{status}</Tag>;
//     }
//   };

//   const getTypeTag = (type: string) => {
//     switch (type) {
//       case 'call':
//         return <Tag>电话</Tag>;
//       case 'visit':
//         return <Tag>拜访</Tag>;
//       case 'email':
//         return <Tag>邮件</Tag>;
//       case 'meeting':
//         return <Tag>会议</Tag>;
//       case 'other':
//         return <Tag>其他</Tag>;
//       default:
//         return <Tag>{type}</Tag>;
//     }
//   };

//   const columns = [
//     {
//       title: '客户',
//       dataIndex: 'customer_name',
//       key: 'customer_name',
//     },
//     {
//       title: '联系人',
//       dataIndex: 'contact_name',
//       key: 'contact_name',
//     },
//     {
//       title: '主题',
//       dataIndex: 'title',
//       key: 'title',
//     },
//     {
//       title: '类型',
//       dataIndex: 'type',
//       key: 'type',
//       render: (text: string) => getTypeTag(text)
//     },
//     {
//       title: '状态',
//       dataIndex: 'status',
//       key: 'status',
//       render: (text: string) => getStatusTag(text)
//     },
//     {
//       title: '计划时间',
//       dataIndex: 'scheduled_at',
//       key: 'scheduled_at',
//     },
//     {
//       title: '创建人',
//       dataIndex: 'creator',
//       key: 'creator',
//     },
//     {
//       title: '创建时间',
//       dataIndex: 'created_at',
//       key: 'created_at',
//     },
//     {
//       title: '操作',
//       key: 'action',
//       render: (_: any, record: Followup) => (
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
//             title="确定要删除这条跟进记录吗？"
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

//   // 重新渲染详情组件的函数
//   const renderDetailComponent = () => {
//     if (!drawerVisible) return null;
    
//     return (
//       <FollowupDetail 
//         followupId={currentFollowupId}
//         mode={detailMode}
//         onClose={() => setDrawerVisible(false)}
//         onSuccess={() => {
//           setDrawerVisible(false);
//           fetchFollowups();
//         }}
//       />
//     );
//   };

//   return (
//     <div>
//       <Card>
//         <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
//           <Title level={4} style={{ margin: 0 }}>跟进记录管理</Title>
//           <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
//             创建跟进记录
//           </Button>
//         </div>
//         <Table 
//           dataSource={followups} 
//           columns={columns} 
//           loading={loading}
//           rowKey="id"
//           pagination={{ pageSize: 10 }}
//         />
//       </Card>

//       <Drawer
//         title={detailMode === 'create' ? "创建跟进记录" : detailMode === 'edit' ? "编辑跟进记录" : "跟进记录详情"}
//         width={720}
//         onClose={() => setDrawerVisible(false)}
//         open={drawerVisible}
//         destroyOnClose
//       >
//         {renderDetailComponent()}
//       </Drawer>
//     </div>
//   );
// };

// export default FollowupList;
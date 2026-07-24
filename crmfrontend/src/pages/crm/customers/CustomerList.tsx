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
  Row,
  Col,
  Dropdown,
  MenuProps,
  Pagination
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
  UploadOutlined,
  DownloadOutlined,
  MoreOutlined
} from '@ant-design/icons';
import { useLocation  } from 'react-router-dom';
// import CustomerModal from '../../../components/crm/customers/CustomerModal';
import CustomerDetail from './CustomerDetail'; // 引入 CustomerDetail 组件
import CustomerForm from './CustomerForm'; 
import { customerService } from '@/services/customerService';
import {Customer,User} from '@/types'
import { useAppSelector } from '@/hooks/redux';
import apiClient from '@/services/api';
import BatchImportModal from '@/components/common/BatchImportModal';
import UnifiedSearch from '@/components/common/UnifiedSearch';
import BatchOperations from '@/components/common/BatchOperations';
import ResponsiveButton from '../../../components/crm/customers/ResponsiveButton';
import { useOwnerField } from '@/hooks/useOwnerField';


const { Title } = Typography;




const CustomerList: React.FC = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(false);
  // const [modalVisible, setModalVisible] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false); // 控制 Drawer 的显示/隐藏
  const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view'); // 控制详情页模式
  // const [modalType, setModalType] = useState<'create' | 'edit'>('create');
  const [currentCustomerId, setCurrentCustomerId] = useState<number | undefined>(undefined);
  // const navigate = useNavigate();
  const [users, setUsers] = useState<User[]>([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const location = useLocation(); // 获取当前路由信息
  const [importModalVisible, setImportModalVisible] = useState(false);
  // 添加搜索相关状态
  const [searchParams, setSearchParams] = useState({
    keyword: '',
    startDate: '',
    endDate: '',
    customerType: '',
    relationshipStatus: ''
  });
  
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

  // 响应式状态
  const [screenSize, setScreenSize] = useState({
    width: window.innerWidth,
    isMobile: window.innerWidth < 768
  });
  const { canSeeOwner } = useOwnerField();
  const { user } = useAppSelector(state => state.auth);
  const isAdmin = user?.isAdmin || false;

  // 监听屏幕尺寸变化
  useEffect(() => {
    const handleResize = () => {
      setScreenSize({
        width: window.innerWidth,
        isMobile: window.innerWidth < 768
      });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // 从URL参数中获取客户类型
  const getUrlParams = () => {
    const searchParams = new URLSearchParams(location.search);
    return {
      type: searchParams.get('type') || ''
    };
  };
  const customerTypeText = (type: string) => {
  switch (type) {
    case 'company':
      return '企业客户';
    case 'individual':
      return '个人客户';
    default:
      return type;
  }
};
  // 在CustomerList组件中添加以下useEffect
useEffect(() => {
  fetchCustomers();
  fetchUsers();
}, [location.search]);// 添加 location.search 作为依赖项，当URL参数变化时重新获取数据

  // 监听分页状态变化，自动加载数据
  useEffect(() => {
    fetchCustomers(searchParams, pagination.page);
  }, [pagination.page, pagination.pageSize]);

// 修改fetchCustomers函数，确保返回的数据经过映射
const fetchCustomers = async (_params = searchParams, _page: number = 1) => {
  setLoading(true);
  try {

    const urlParams = getUrlParams();
    let url = '/crm/customers';
    
    // 添加时间戳参数防止缓存
    const timestamp = new Date().getTime();
    const queryParams = new URLSearchParams();
    queryParams.append('_t', timestamp.toString());
    
    // 添加分页参数
    queryParams.append('skip', ((_page - 1) * pagination.pageSize).toString());
    queryParams.append('limit', pagination.pageSize.toString());

    // 添加搜索参数
      if (_params.keyword) {
        queryParams.append('search', _params.keyword);
      }
      
      if (_params.startDate) {
        queryParams.append('start_date', _params.startDate);
      }
      
      if (_params.endDate) {
        queryParams.append('end_date', _params.endDate);
      }

    // 如果有类型参数，则添加到查询参数中
    const customerType = _params.customerType || urlParams.type;
      if (customerType) {
        queryParams.append('customer_type', customerType);
      }

    // 如果有客户状态参数，则添加到查询参数中
    if (_params.relationshipStatus) {
      queryParams.append('relationship_status', _params.relationshipStatus);
    }

    // 如果有客户状态参数，则添加到查询参数中
    if (_params.relationshipStatus) {
      queryParams.append('relationship_status', _params.relationshipStatus);
    }
    
    // 构造带查询参数的URL
    url += `?${queryParams.toString()}`;
    
    // 直接使用 apiClient 调用 API
    const response = await apiClient.get(url);
    const data = response.data;
    
    // 从响应头中获取总数
    const total = parseInt(response.headers['x-total-count']) || 0;
    
    // 对每个客户数据进行映射
    // const mappedData = data.map(customer => mapBackendToFrontendCustomer(customer));
    setCustomers(data);
    
    // 更新分页信息
    setPagination(prev => ({
      ...prev,
      page: _page,
      total: total
    }));
  } catch (error) {
    message.error('获取客户数据失败');
  } finally {
    setLoading(false);
  }
};

  // 添加处理搜索的函数
  const handleSearch = (params: any) => {
    // 如果是重置操作（params为空对象），则清空搜索参数
    if (Object.keys(params).length === 0) {
      setSearchParams({ keyword: '', startDate: '', endDate: '', customerType: '', relationshipStatus: '' });
      fetchCustomers({ keyword: '', startDate: '', endDate: '', customerType: '', relationshipStatus: '' }, 1);
    } else {
      setSearchParams(prev => ({ ...prev, ...params }));
      fetchCustomers({ ...searchParams, ...params }, 1);
    }
  };

  // 处理批量导出
  const handleBatchExport = async () => {
    try {
      const ids = selectedRowKeys.map(key => Number(key));
      let url = '/crm/bulk-export/customers';
      
      if (ids.length > 0) {
        url += `?ids=${ids.join(',')}`;
      }
      
      const response = await apiClient.get(url, { responseType: 'blob' });
      
      // 创建下载链接
      const urlBlob = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = urlBlob;
      link.setAttribute('download', `customers_${new Date().getTime()}.xlsx`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      message.success('导出成功');
    } catch (error) {
      message.error('导出失败');
    }
  };
  
  // 处理分页变化
  const handlePageChange = (page: number, pageSize?: number) => {
    if (pageSize && pageSize !== pagination.pageSize) {
      setPagination(prev => ({ ...prev, pageSize, page: 1 }));
    } else {
      setPagination(prev => ({ ...prev, page }));
    }
  };


  // 添加获取用户列表的函数
const fetchUsers = async () => {
  try {
    const response = await apiClient.get<User[]>('/crm/users');
    setUsers(response.data);
  } catch (error) {
    console.error('获取用户数据失败:', error);
  }
};

  const handleDelete = async (id: number) => {
    try {
      await customerService.deleteCustomer(id);
      setCustomers(customers.filter(customer => customer.id !== id));
      // 确保从服务器获取最新数据
      await fetchCustomers();
      message.success('客户删除成功');
    } catch (error) {
      console.error('删除客户失败:', error);
      message.error('删除客户失败: ' + (error as any).message || '未知错误');
    }
  };

  const handleCreate = () => {
    setDetailMode('create');
    setCurrentCustomerId(undefined);
    setDrawerVisible(true);
  };
 
  const handleEdit = (id: number) => {
    setDetailMode('edit');
    setCurrentCustomerId(id);
    setDrawerVisible(true);
  };

  const handleView = (id: number) => {
    setDetailMode('view');
    setCurrentCustomerId(id);
    setDrawerVisible(true); // 显示 Drawer
  };

  const handleBatchDelete = async (ids: React.Key[]) => {
    const deletePromises = ids.map(id => customerService.deleteCustomer(id as number));
    await Promise.all(deletePromises);
    fetchCustomers(); // 重新加载数据
    setSelectedRowKeys([]); // 清空选择
  };

  const rowSelection = {
    selectedRowKeys,
    onChange: (newSelectedRowKeys: React.Key[]) => {
      setSelectedRowKeys(newSelectedRowKeys);
    },
  };

  const getStatusTag = (isActive: boolean, isPublic: boolean) => {
  if (isPublic) {
    return <Tag color="blue">公海</Tag>;
  } else if (isActive) {
    return <Tag color="green">已分配</Tag>;
  } else {
    return <Tag color="red">无效</Tag>;
  }
};
  // 获取用户名的函数
const getUserNameById = (userId: number | undefined) => {
  if (!userId) return '-';
  
  const user = users.find(u => u.id === userId);
  return user ? user.username : `用户${userId}`;
};

//批量导入
const handleImportSuccess = () => {
    // 导入成功后的处理逻辑
    fetchCustomers(); // 重新加载客户列表
  };

// 公司规模转换函数
const getCompanySizeText = (size: string | number) => {
  if (typeof size === 'string') {
    // 如果已经是字符串，可能是格式化过的，直接返回
    return size;
  }
  
  // 数字规模转换为描述性文本
  const sizeNum = Number(size);
  if (sizeNum <= 10) return '1-10人';
  if (sizeNum <= 50) return '11-50人';
  if (sizeNum <= 200) return '51-200人';
  if (sizeNum <= 500) return '201-500人';
  if (sizeNum <= 1000) return '501-1000人';
  return '1000人以上';
};


  // 响应式操作列
  const actionColumn = (record: Customer) => {
    if (screenSize.isMobile) {
      // 移动端使用下拉菜单
      const mobileMenuItems: MenuProps['items'] = [
        {
          key: 'view',
          label: '查看',
          icon: <EyeOutlined />,
          onClick: () => handleView(record.id),
        },
        {
          key: 'edit',
          label: '编辑',
          icon: <EditOutlined />,
          onClick: () => handleEdit(record.id),
        },
        {
          key: 'delete',
          label: '删除',
          icon: <DeleteOutlined />,
          danger: true,
          onClick: () => handleDelete(record.id),
        },
      ];

      return (
        <Dropdown menu={{ items: mobileMenuItems }} trigger={['click']}>
          <ResponsiveButton responsiveSize={screenSize.isMobile ? 'small' : 'middle'}>
            <MoreOutlined />
          </ResponsiveButton>
        </Dropdown>
      );
    } else {
      // PC端显示按钮组
      return (
        <Space size="middle">
          <ResponsiveButton 
            type="primary" 
            icon={<EyeOutlined />} 
            size="small"
            responsiveSize={screenSize.isMobile ? 'small' : 'middle'}
            onClick={() => handleView(record.id)}
          >
            查看
          </ResponsiveButton>
          <ResponsiveButton 
            icon={<EditOutlined />} 
            size="small"
            responsiveSize={screenSize.isMobile ? 'small' : 'middle'}
            onClick={() => handleEdit(record.id)}
          >
            编辑
          </ResponsiveButton>
          <Popconfirm
            title="确定要删除这个客户吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <ResponsiveButton 
              icon={<DeleteOutlined />} 
              size="small" 
              danger
              responsiveSize={screenSize.isMobile ? 'small' : 'middle'}
            >
              删除
            </ResponsiveButton>
          </Popconfirm>
        </Space>
      );
    }
  };

  // 定义 Breakpoint 类型的辅助函数
  const getResponsive = (breakpoints: ('xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl')[]) => {
    return breakpoints;
  };

  // 根据屏幕尺寸调整列
  const columns: ColumnsType<Customer> = [
    {
      title: '客户名称',
      dataIndex: 'customerName',
      key: 'customerName',
      responsive: screenSize.isMobile ? getResponsive(['xs']) : undefined,
    },
    {
      title: '客户类型',
      dataIndex: 'customerType',
      render: (type: string) => customerTypeText(type),
      responsive: screenSize.isMobile ? getResponsive(['sm', 'md', 'lg', 'xl', 'xxl']) : undefined,
    },
    {
      title: '客户子类型',
      dataIndex: 'customerSubtype',
      key: 'customerSubtype',
      responsive: screenSize.isMobile ? getResponsive(['sm', 'md', 'lg', 'xl', 'xxl']) : undefined,
    },
    {
      title: '客情状态',
      dataIndex: 'relationshipStatus',
      key: 'relationshipStatus',
      render: (status: string) => {
        if (!status) return '-';
        const statusMap = {
          '优秀': <Tag color="green">{status}</Tag>,
          '良好': <Tag color="blue">{status}</Tag>,
          '一般': <Tag color="orange">{status}</Tag>,
          '未建联': <Tag color="default">{status}</Tag>,
        };
        return (statusMap as { [key: string]: JSX.Element })[status] || <Tag>{status}</Tag>;
      },
      responsive: screenSize.isMobile ? getResponsive(['sm', 'md', 'lg', 'xl', 'xxl']) : undefined,
    },
    {
      title: '行业',
      dataIndex: 'industry',
      key: 'industry',
      responsive: screenSize.isMobile ? getResponsive(['sm', 'md', 'lg', 'xl', 'xxl']) : undefined,
    },
    {
      title: '整体规模',
      dataIndex: 'totalSize',
      key: 'totalSize',
      width: 120,
      render: (size: any) => {
            if (!size) return '-';
            return `${size} 人`;
          },
      responsive: screenSize.isMobile ? getResponsive(['sm', 'md', 'lg', 'xl', 'xxl']) : undefined,
    },
    // {
    //   title: '联系人',
    //   dataIndex: 'contactName',
    //   key: 'contactName',
    // },
    // {
    //   title: '联系电话',
    //   dataIndex: 'phone',
    //   key: 'phone',
    // },
    {
     title: '状态',
     key: 'status',
     render: (_: any, record: Customer) => getStatusTag(record.isActive, record.isPublic),
    responsive: screenSize.isMobile ? getResponsive(['sm', 'md', 'lg', 'xl', 'xxl']) : undefined,
    },
    // 只有管理员可以看到负责人列
    ...(canSeeOwner() ? [{
      title: '负责人',
      dataIndex: 'assignedTo',
      key: 'assignedTo',
      render: (userId: number | undefined) => getUserNameById(userId),
      responsive: screenSize.isMobile ? getResponsive(['sm', 'md', 'lg', 'xl', 'xxl']) : undefined,
    }] : []),
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      responsive: screenSize.isMobile ? getResponsive(['sm', 'md', 'lg', 'xl', 'xxl']) : undefined,
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Customer) => (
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
            title="确定要删除这个客户吗？"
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
  ].filter(col => {
    // 在移动端隐藏部分列以提高可用性
    if (screenSize.isMobile) {
      return (col as any).responsive === undefined || (col as any).responsive?.includes('xs');
    }
    return true;
  });

  return (
    <div>
      <Title level={2}>客户管理</Title>
      {/* 使用统一搜索组件 */}
      <UnifiedSearch 
      onSearch={handleSearch} 
      loading={loading}
      moduleName="Customer"
      globalSearchConfig={{
        keywordLabel: "客户名称",
        dateRangeLabel: "创建时间"
        }}
      />
      
      <Card 
        title="客户列表"
        extra={
          <Space>
            <BatchOperations
              selectedRowKeys={selectedRowKeys}
              onBatchDelete={handleBatchDelete}
              entityType="customer"
              entityName="客户"
            />
            <ResponsiveButton  
              type="default" 
              icon={<UploadOutlined />} 
              onClick={() => setImportModalVisible(true)}
            >
              批量导入
            </ResponsiveButton>
            <ResponsiveButton  
              type="default" 
              icon={<DownloadOutlined />} 
              onClick={handleBatchExport}
            >
              批量导出
            </ResponsiveButton>
            <ResponsiveButton  
              type="primary" 
              icon={<PlusOutlined />} 
              onClick={handleCreate}
            >
              创建客户
            </ResponsiveButton>
          </Space>
        }
      >
        <Table 
          rowSelection={rowSelection}
          dataSource={customers} 
          columns={columns} 
          loading={loading}
          rowKey="id"
          pagination={false} // 禁用Table自带的分页
          scroll={screenSize.isMobile ? { x: 800 } : undefined}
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

      {/* <CustomerModal
        visible={modalVisible}
        onCancel={() => setModalVisible(false)}
        onOk={handleModalOk}
        type={detailMode}
        customerId={currentCustomerId}
        title={detailMode   === 'create' ? '创建客户' : '编辑客户'}
      /> */}

      {/* 使用 Drawer 显示客户详情 */}
      <Drawer
        title={detailMode === 'create' ? "创建客户" : detailMode === 'edit' ? "编辑客户" : "客户详情"}
        width={800}
        onClose={() => setDrawerVisible(false)}
        open={drawerVisible}
        bodyStyle={{ paddingBottom: 80 }}
        destroyOnHidden
      >
        {detailMode === 'create' ? (
          <CustomerForm 
            type={detailMode}
            onSuccess={() => {
              setDrawerVisible(false);
              fetchCustomers(); // 重新获取客户列表以显示新创建的客户
            }}
            onCancel={() => setDrawerVisible(false)}
          />
        ) : (
          <CustomerDetail 
            customerId={currentCustomerId} 
            mode={detailMode}
            onClose={() => setDrawerVisible(false)}
            onEdit={() => {
              setDetailMode('edit');
              setDrawerVisible(true);
            }}
            onSuccess={() => {
              setDrawerVisible(false);
              fetchCustomers();
            }}
          />
        )}
      </Drawer>
      
      {/* 批量导入模态框 */}
      <ResponsiveButton  
      responsiveSize={screenSize.isMobile ? 'small' : 'middle'}
      onClick={() => setImportModalVisible(true)}>
        批量导入客户
      </ResponsiveButton>
      
      <BatchImportModal
        visible={importModalVisible}
        onCancel={() => setImportModalVisible(false)}
        onSuccess={handleImportSuccess}
        entityType="customer"
        title="批量导入客户"
      />
    </div>
  );
};

export default CustomerList;
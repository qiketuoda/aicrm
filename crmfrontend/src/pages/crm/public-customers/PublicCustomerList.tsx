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
  Modal,
  List,
  Avatar,
  Skeleton,
  Pagination
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  EyeOutlined,
  UploadOutlined,
  UsergroupAddOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import PublicCustomerDetail from './PublicCustomerDetail';
import { publicCustomerService, userService } from '@/services';
import { PublicCustomer as PublicCustomerType, User } from '@/types';
import BatchImportModal from '@/components/common/BatchImportModal';
import BatchOperations from '@/components/common/BatchOperations';
import UnifiedSearch from '@/components/common/UnifiedSearch';
import { useOwnerField } from '@/hooks/useOwnerField';


const { Title } = Typography;
const { confirm } = Modal;

const PublicCustomerList: React.FC = () => {
  const [customers, setCustomers] = useState<PublicCustomerType[]>([]);
  const [loading, setLoading] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
  const [currentCustomerId, setCurrentCustomerId] = useState<number | undefined>(undefined);
  const [importModalVisible, setImportModalVisible] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [assignModalVisible, setAssignModalVisible] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [assignLoading, setAssignLoading] = useState(false);
  const [usersLoading, setUsersLoading] = useState(false);
  // 搜索参数
  const [searchParams, setSearchParams] = useState<any>({});
  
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
  // const navigate = useNavigate();
  // 添加批量操作状态
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const { canSeeOwner } = useOwnerField();

  // 表格行选择配置
  const rowSelection = {
    selectedRowKeys,
    onChange: (newSelectedRowKeys: React.Key[]) => {
      setSelectedRowKeys(newSelectedRowKeys);
    },
  };

  // 获取公海客户数据
  const fetchPublicCustomers = async (params?: any) => {
    setLoading(true);
    try {
      const data = await publicCustomerService.getPublicCustomers(params || searchParams);
      setCustomers(data);
      
      // 更新分页信息
      const isLastPage = data.length < pagination.pageSize;
      const calculatedTotal = isLastPage ? ((pagination.page - 1) * pagination.pageSize + data.length) : Math.min(data.length * 3, 100);
      
      setPagination(prev => ({
        ...prev,
        total: calculatedTotal
      }));
    } catch (error) {
      message.error('获取公海客户数据失败: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  // 获取用户列表
  const fetchUsers = async () => {
    try {
      const data = await userService.getUsers(0, 1000, 'crm');
      setUsers(data);
    } catch (error) {
      message.error('获取用户列表失败: ' + (error as Error).message);
    } finally {
      setUsersLoading(false);
    }
  };

  // 显示分配模态框时加载用户列表
  const showAssignModal = async (customerId: number) => {
    setSelectedCustomerId(customerId);
    setAssignModalVisible(true);
    
    // 如果用户列表为空，则加载用户列表
    if (users.length === 0) {
      setUsersLoading(true);
      try {
        await fetchUsers();
      } catch (error) {
        message.error('获取用户列表失败: ' + (error as Error).message);
      } finally {
        setUsersLoading(false);
      }
    }
  };

  useEffect(() => {
    fetchPublicCustomers();
    // 页面初始化时不主动加载用户列表，只在需要分配时加载
  }, [searchParams]);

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
    setDrawerVisible(true);
  };

  // 处理搜索
  const handleSearch = (params: any) => {
    setSearchParams(params);
  };
  
  // 处理重置
  const handleReset = () => {
    setSearchParams({});
  };
  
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
    fetchPublicCustomers(); // 重新加载数据
    message.success('公海客户导入成功');
  };

  const handleAssign = async (userId: number) => {
    if (!selectedCustomerId) return;
    
    setAssignLoading(true);
    try {
      // 调用后端分配接口
      await publicCustomerService.assignCustomer(selectedCustomerId, userId);
      message.success('客户分配成功');
      setAssignModalVisible(false);
      fetchPublicCustomers(); // 刷新列表
    } catch (error) {
      message.error('客户分配失败: ' + (error as Error).message);
    } finally {
      setAssignLoading(false);
    }
  };

  // 批量删除处理
  const handleBatchDelete = async (ids: React.Key[]) => {
    for (const id of ids) {
      await publicCustomerService.deletePublicCustomer(Number(id));
    }
    setSelectedRowKeys([]); // 清空选择
    fetchPublicCustomers(); // 重新加载数据
  };

  const getStatusTag = (status: string) => {
    switch (status) {
      case 'active':
        return <Tag color="green">活跃</Tag>;
      case 'inactive':
        return <Tag color="red">非活跃</Tag>;
      case 'public':
        return <Tag color="blue">公海</Tag>;
      default:
        return <Tag color="default">未知</Tag>;
    }
  };

  const getCustomerTypeTag = (type: string) => {
    switch (type) {
      case 'company':
        return <Tag color="blue">企业客户</Tag>;
      case 'individual':
        return <Tag color="green">个人客户</Tag>;
      default:
        return <Tag color="default">未知</Tag>;
    }
  };

  const columns = [
    {
      title: '客户名称',
      dataIndex: 'customerName',
      key: 'customerName',
    },
    {
      title: '客户类型',
      dataIndex: 'customerType',
      key: 'customerType',
      render: (type: string) => getCustomerTypeTag(type),
    },
    {
      title: '行业',
      dataIndex: 'industry',
      key: 'industry',
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => getStatusTag(status),
    },
    // 只有管理员可以看到负责人列
    ...(canSeeOwner() ? [{
      title: '负责人',
      dataIndex: 'assignedTo',
      key: 'assignedTo',
      render: (assignedTo: number) => assignedTo,
    }] : []),
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: PublicCustomerType) => (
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
            icon={<UsergroupAddOutlined />} 
            size="small"
            onClick={() => showAssignModal(record.id)}
          >
            分配
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Title level={2}>公海客户</Title>
      <UnifiedSearch 
          onSearch={handleSearch} 
          loading={loading}
          moduleName="PublicCustomer"
          globalSearchConfig={{
            keywordLabel: "客户名称/电话/邮箱",
            showDateRangeSearch: true,
            dateRangeLabel: "录入公海时间"
          }}
        />
      <Card 
        title="公海客户列表"
        extra={
          <Space>
            <BatchOperations
              selectedRowKeys={selectedRowKeys}
              onBatchDelete={handleBatchDelete}
              entityType="customer"
              entityName="公海客户"
            />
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
              创建公海客户
            </Button>
          </Space>
        }
      >
        <Table 
          dataSource={customers} 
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

      {/* 使用 Drawer 显示公海客户详情 */}
      <Drawer
        title={detailMode === 'create' ? "创建公海客户" : detailMode === 'edit' ? "编辑公海客户" : "公海客户详情"}
        width={800}
        onClose={() => setDrawerVisible(false)}
        open={drawerVisible}
        bodyStyle={{ padding: 0 }}
      >
        <PublicCustomerDetail 
          customerId={currentCustomerId} 
          mode={detailMode}
          onClose={() => setDrawerVisible(false)}
          onSuccess={() => {
            setDrawerVisible(false);
            fetchPublicCustomers();
          }}
        />
      </Drawer>

      {/* 批量导入模态框 */}
      <BatchImportModal
        visible={importModalVisible}
        onCancel={() => setImportModalVisible(false)}
        onSuccess={handleImportSuccess}
        entityType="customer"
        title="批量导入公海客户"
      />

      {/* 分配客户模态框 */}
      <Modal
        title="分配客户"
        open={assignModalVisible}
        onCancel={() => setAssignModalVisible(false)}
        footer={null}
        width={600}
      >
        <Skeleton loading={usersLoading} active>
          <List
            dataSource={users}
            renderItem={(user) => (
              <List.Item
                key={user.id}
                style={{
                  borderBottom: '1px solid #f0f0f0',
                  cursor: 'pointer'
                }}
                onClick={() => handleAssign(user.id)}
              >
                <List.Item.Meta
                  avatar={<Avatar>{user.username.charAt(0).toUpperCase()}</Avatar>}
                  title={user.fullName || user.username}
                  description={`${user.department || ''} - ${user.position || ''}`}
                />
              </List.Item>
            )}
          />
        </Skeleton>
      </Modal>
    </div>
  );
};

export default PublicCustomerList;
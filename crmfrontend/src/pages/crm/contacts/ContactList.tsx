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
  DownloadOutlined
} from '@ant-design/icons';
// import { useNavigate } from 'react-router-dom';
import ContactDetail from './ContactDetail';
import { contactService, customerService, opportunityService,userService } from '@/services';
import { Contact, Customer } from '@/types';
import BatchImportModal from '@/components/common/BatchImportModal';
import UnifiedSearch from '@/components/common/UnifiedSearch';
import { useContact } from '@/hooks/useContact'; // 使用新的状态管理
import BatchOperations from '@/components/common/BatchOperations'; // 新增批量操作组件
import { useOwnerField } from '@/hooks/useOwnerField';
import { useAppSelector } from '@/hooks/redux';
import apiClient from '@/services/api';


const { Title } = Typography;

const ContactList: React.FC = () => {
  const {
    contacts,
    total,
    loading: contactsLoading,
    error,
    loadContacts,
    deleteContact
  } = useContact(); // 使用新的状态管理
  const [customers, setCustomers] = useState<Customer[]>([]); // 添加客户数据状态
  const [users, setUsers] = useState<any[]>([]); // 添加用户数据状态
  const [loading, setLoading] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
  const [currentContactId, setCurrentContactId] = useState<number | undefined>(undefined);
  // const navigate = useNavigate();
  const [importModalVisible, setImportModalVisible] = useState(false);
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
  
  // 分页状态
  const [pagination, setPagination] = useState<PaginationParams>({
    page: 1,
    pageSize: 20,
    total: 0
  });

  // 搜索参数状态
  const [searchParams, setSearchParams] = useState<any>({});

  // 获取客户数据
  const fetchCustomers = async () => {
    try {
      const data = await customerService.getCustomers();
      setCustomers(data);
    } catch (error) {
      message.error('获取客户数据失败: ' + (error as Error).message);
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
    loadContacts(); // 使用新的状态管理
    fetchCustomers(); // 同时获取客户数据
    fetchUsers(); // 获取用户数据
  }, [loadContacts]);

  // 监听分页变化，重新加载数据
  useEffect(() => {
    loadContacts({
      ...searchParams,
      skip: (pagination.page - 1) * pagination.pageSize,
      limit: pagination.pageSize
    });
  }, [pagination.page, pagination.pageSize, searchParams, loadContacts]);

  // 监听total变化，更新分页信息
  useEffect(() => {
    if (total > 0) {
      setPagination(prev => ({
        ...prev,
        total
      }));
    }
  }, [total]);

  // 批量删除处理
  const handleBatchDelete = async (ids: React.Key[]) => {
    for (const id of ids) {
      await deleteContact(Number(id));
    }
    setSelectedRowKeys([]); // 清空选择
    loadContacts(); // 重新加载数据
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteContact(id); // 使用新的状态管理
      message.success('联系人删除成功');
    } catch (error) {
      message.error('删除联系人失败: ' + (error as Error).message);
    }
  };

  const handleCreate = () => {
    setDetailMode('create');
    setCurrentContactId(undefined);
    setDrawerVisible(true);
  };

  const handleEdit = (id: number) => {
    setDetailMode('edit');
    setCurrentContactId(id);
    setDrawerVisible(true);
  };

  const handleView = (id: number) => {
    setDetailMode('view');
    setCurrentContactId(id);
    setDrawerVisible(true);
  };

  const handleSearch = (params: any) => {
    // 搜索功能
    setLoading(true);
    // 更新搜索参数
    setSearchParams(params);
    // 调用搜索API
    loadContacts({
      ...params,
      skip: 0,
      limit: pagination.pageSize
    })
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
      let url = '/crm/bulk-export/contacts';
      
      if (ids.length > 0) {
        url += `?ids=${ids.join(',')}`;
      }
      
      const response = await apiClient.get(url, { responseType: 'blob' });
      
      // 创建下载链接
      const urlBlob = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = urlBlob;
      link.setAttribute('download', `contacts_${new Date().getTime()}.xlsx`);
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
    loadContacts(); // 使用新的状态管理重新加载数据
    message.success('联系人导入成功');
  };
  
  const getPrimaryTag = (isPrimary: boolean) => {
    return isPrimary ? <Tag color="blue">主要联系人</Tag> : null;
  };

  //批量导入
  // const handleImportSuccess = () => {
  //   // 导入成功后的处理逻辑
  //   fetchContacts(); // 重新加载客户列表
  // };

  const columns = [
    {
      title: '姓名',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record: Contact) => (
        <Space>
          {text}
          {getPrimaryTag(record.isPrimary)}
        </Space>
      )
    },
    {
      title: '客户',
      dataIndex: 'customerId',
      key: 'customerId',
      render: (customerId: number) => {
        // 在列表数据中查找对应的客户名称
        const customer = customers.find(c => c.id === customerId);
        return customer ? customer.customerName : customerId;
      }
    },
    {
      title: '职位',
      dataIndex: 'jobTitle',
      key: 'jobTitle',
    },
    {
      title: '部门',
      dataIndex: 'department',
      key: 'department',
    },
    {
      title: '电话',
      dataIndex: 'phone',
      key: 'phone',
    },
    {
      title: '邮箱',
      dataIndex: 'email',
      key: 'email',
    },
    // 只有管理员可以看到负责人列
    ...(canSeeOwner() ? [{
      title: '负责人',
      dataIndex: 'assignedTo',
      key: 'assignedTo',
      render: (assignedTo: number) => {
        // 根据用户ID查找用户名称
        const user = users.find(u => u.id === assignedTo);
        return user ? user.username : assignedTo;
      }
    }] : []),
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (text: string) => new Date(text).toLocaleDateString()
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Contact) => (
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
            title="确定要删除这个联系人吗？"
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

  return (
    <div>
      <Title level={2}>联系人管理</Title>
      <UnifiedSearch 
          onSearch={handleSearch} 
          loading={loading || contactsLoading}
          moduleName="Contact"
          globalSearchConfig={{
            keywordLabel: "姓名/邮箱/电话",
            showDateRangeSearch: true,
            dateRangeLabel: "创建时间"
          }}
        />
      <Card 
        title="联系人列表"
        extra={
          <Space>
            <BatchOperations
              selectedRowKeys={selectedRowKeys}
              onBatchDelete={handleBatchDelete}
              entityType="contact"
              entityName="联系人"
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
              创建联系人
            </Button>
          </Space>
        }
      >
        <Table 
          dataSource={contacts} 
          columns={columns} 
          loading={loading || contactsLoading}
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

      {/* 使用 Drawer 显示联系人详情/编辑/创建 */}
      <Drawer
        title={detailMode === 'create' ? "创建联系人" : detailMode === 'edit' ? "编辑联系人" : "联系人详情"}
        width={800}
        onClose={() => setDrawerVisible(false)}
        open={drawerVisible}
        bodyStyle={{ padding: 0 }}
      >
        <ContactDetail 
          contactId={currentContactId} 
          mode={detailMode}
          onClose={() => setDrawerVisible(false)}
          onEdit={() => {
            setDetailMode('edit');
            setDrawerVisible(true);
          }}
          onSuccess={() => {
            setDrawerVisible(false);
            loadContacts(); // 使用新的状态管理重新加载数据
          }}
        />
      </Drawer>

      {/* 批量导入模态框 */}
      {/* <BatchImportModal
        visible={importModalVisible}
        onCancel={() => setImportModalVisible(false)}
        onSuccess={() => {
          fetchContacts();
        }}
        entityType="contact"
        title="批量导入联系人"
      /> */}
      <Button onClick={() => setImportModalVisible(true)}>
        批量导入联系人
      </Button>
      
      <BatchImportModal
        visible={importModalVisible}
        onCancel={() => setImportModalVisible(false)}
        onSuccess={handleImportSuccess}
        entityType="contact"
        title="批量导入联系人"
      />
    </div>
  );
};

export default ContactList;












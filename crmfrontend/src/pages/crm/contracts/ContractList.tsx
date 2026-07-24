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
  Pagination,
  Tooltip
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
  UploadOutlined,
  SafetyOutlined,
  EyeOutlined as ViewApprovalOutlined,
  DownloadOutlined
} from '@ant-design/icons';
import ContractDetail from './ContractDetail';
import { CreateContractModal } from './CreateContractModal';
import { contractService, customerService, opportunityService, userService } from '@/services';
import { Contract, User } from '@/types';
import BatchImportModal from '@/components/common/BatchImportModal';
import BatchOperations from '@/components/common/BatchOperations';
import UnifiedSearch from '@/components/common/UnifiedSearch';
import { useOwnerField } from '@/hooks/useOwnerField';
import { useWechatSdk } from '@/hooks/useWechatSdk';
import { useAppSelector } from '@/hooks/redux';
import apiClient from '@/services/api';
import { initiateContractApproval, viewContractApproval } from '@/utils/wechatApproval';

const { Title } = Typography;

interface ContractListItem extends Contract {
  customerName?: string;
  opportunityName?: string;
}

// 分页参数类型
interface PaginationParams {
  page: number;
  pageSize: number;
  total: number;
}

const ContractList: React.FC = () => {
  const [contracts, setContracts] = useState<ContractListItem[]>([]);
  const [customers, setCustomers] = useState<any[]>([]); // 客户数据
  const [opportunities, setOpportunities] = useState<any[]>([]); // 商机数据
  const [users, setUsers] = useState<User[]>([]); // 用户数据
  const [loading, setLoading] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [createDrawerVisible, setCreateDrawerVisible] = useState(false); // 修改创建弹窗状态为Drawer状态
  const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
  const [currentContractId, setCurrentContractId] = useState<number | undefined>(undefined);
  const [importModalVisible, setImportModalVisible] = useState(false);
  const [pagination, setPagination] = useState<PaginationParams>({
    page: 1,
    pageSize: 20, // 使用后端默认的pageSize
    total: 0
  });
  const [searchParams, setSearchParams] = useState<any>({}); // 添加搜索参数状态
  // 添加批量操作状态
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const { canSeeOwner } = useOwnerField();
  const { sdkReady, isInWechatWorkEnv } = useWechatSdk();
  const { user } = useAppSelector(state => state.auth);
  const isAdmin = user?.isAdmin || false;

  // 表格行选择配置
  const rowSelection = {
    selectedRowKeys,
    onChange: (newSelectedRowKeys: React.Key[]) => {
      setSelectedRowKeys(newSelectedRowKeys);
    },
  };

  // 获取合同数据
  const fetchContracts = async (_page: number = 1, _params: any = {}) => {
    setLoading(true);
    try {
      // 计算skip值用于分页
      const skip = (_page - 1) * pagination.pageSize;
      
      // 使用聚合服务接口获取数据
      const results = await Promise.allSettled([
        contractService.getContracts(skip, pagination.pageSize, _params),
        customerService.getCustomers(),
        opportunityService.getOpportunities(),
        userService.getUsers()
      ]);

      // 检查每个请求的结果
      const [contractsResult, customersResult, opportunitiesResult, usersResult] = results;
      
      if (contractsResult.status === 'rejected') {
        throw new Error(`获取合同数据失败: ${contractsResult.reason}`);
      }
      
      if (customersResult.status === 'rejected') {
        throw new Error(`获取客户数据失败: ${customersResult.reason}`);
      }
      
      if (opportunitiesResult.status === 'rejected') {
        throw new Error(`获取商机数据失败: ${opportunitiesResult.reason}`);
      }

      if (usersResult.status === 'rejected') {
        throw new Error(`获取用户数据失败: ${usersResult.reason}`);
      }

      const contractsData = contractsResult.value;
      const contractsTotal = (apiClient as any).getLastTotalCount();
      const customersData = customersResult.value;
      const opportunitiesData = opportunitiesResult.value;
      const usersData = usersResult.value;

      console.log('Contracts Data:', contractsData); // 添加调试日志
      
      // 将客户和商机信息合并到合同数据中
      const enrichedContracts = contractsData.map(contract => {
        const customer = customersData.find(c => c.id === contract.customerId);
        const opportunity = opportunitiesData.find(o => o.id === contract.opportunityId);
        
        return {
          ...contract,
          customerName: customer ? customer.customerName : '未知客户',
          opportunityName: opportunity ? opportunity.opportunityName : '无商机'
        };
      });

      setContracts(enrichedContracts);
      setCustomers(customersData); // 保存客户数据供创建合同使用
      setOpportunities(opportunitiesData); // 保存商机数据供创建合同使用
      setUsers(usersData); // 保存用户数据供显示负责人使用
      
      // 更新分页信息，使用后端返回的总数
      setPagination(prev => ({
        ...prev,
        page: _page,
        total: contractsTotal
      }));
    } catch (error) {
      console.error('获取合同数据失败的详细信息:', error); // 更详细的错误日志
      message.error('获取合同数据失败: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContracts();
  }, []);

  // 处理分页变化
  const handlePageChange = (page: number, pageSize?: number) => {
    if (pageSize && pageSize !== pagination.pageSize) {
      setPagination(prev => ({ ...prev, pageSize }));
      fetchContracts(1, searchParams); // 当每页数量变化时，从第一页开始
    } else {
      fetchContracts(page);
    }
  };

  // 处理搜索
  const handleSearch = (params: any) => {
    setSearchParams(params);
    fetchContracts(1, params); // 从第一页开始搜索
  };

  // 批量删除处理
  const handleBatchDelete = async (ids: React.Key[]) => {
    for (const id of ids) {
      await contractService.deleteContract(Number(id));
    }
    setSelectedRowKeys([]); // 清空选择
    fetchContracts(pagination.page); // 重新加载数据
  };

  const handleDelete = async (id: number) => {
    try {
      await contractService.deleteContract(id);
      message.success('合同删除成功');
      fetchContracts(pagination.page); // 重新加载当前页数据
    } catch (error) {
      message.error('删除合同失败: ' + (error as Error).message);
    }
  };

  const handleCreate = () => {
    // 打开新的创建合同弹窗而不是使用Drawer
    setCreateDrawerVisible(true);
  };

  const handleEdit = (id: number) => {
    setDetailMode('edit');
    setCurrentContractId(id);
    setDrawerVisible(true);
  };

  const handleView = (id: number) => {
    setDetailMode('view');
    setCurrentContractId(id);
    setDrawerVisible(true);
  };

  const handleImportSuccess = () => {
    setImportModalVisible(false);
    fetchContracts(); // 重新加载数据
    message.success('合同导入成功');
  };

  const getStatusTag = (status: string) => {
    switch (status) {
      // 英文状态值转换为中文
      case 'draft':
      case '草稿':
        return <Tag color="default">草稿</Tag>;
      case 'pending':
      case 'pending_approval':
      case '待审批':
        return <Tag color="orange">待审批</Tag>;
      case 'approved':
      case '已审批':
        return <Tag color="blue">已审批</Tag>;
      case 'signed':
      case '已签署':
        return <Tag color="green">已签署</Tag>;
      case 'active':
      case '执行中':
        return <Tag color="cyan">执行中</Tag>;
      case 'completed':
      case '已完成':
        return <Tag color="purple">已完成</Tag>;
      case 'terminated':
      case 'cancelled':
      case 'expired':
      case '已终止':
        return <Tag color="red">已终止</Tag>;
      default:
        return <Tag color="default">{status}</Tag>;
    }
  };

  const getApprovalStatusTag = (contract: ContractListItem) => {
    if (!contract.approvalThirdNo) {
      return <Tag color="default">未发起</Tag>;
    }
    switch (contract.status) {
      case 'pending':
      case 'pending_approval':
      case '待审批':
        return <Tag color="orange">审批中</Tag>;
      case 'approved':
      case '已审批':
        return <Tag color="green">已通过</Tag>;
      case 'rejected':
      case '已拒绝':
        return <Tag color="red">已拒绝</Tag>;
      default:
        return <Tag color="blue">已发起</Tag>;
    }
  };

  const handleInitiateApproval = async (contract: ContractListItem) => {
    if (!isInWechatWorkEnv) {
      message.warning('请在企业微信中打开以使用审批功能');
      return;
    }

    // 这里根据实际 useWechatSdk 钩子的实现来调整，如果钩子没有提供 init 方法，
    // 可能需要修改钩子或这里的逻辑，假设我们有一个初始化方法
    // 注意：原代码中没有 initSdk，这里需要根据实际情况调整
    // 暂时保持原样，或者根据实际 useWechatSdk 的实现来修改
    if (!sdkReady) {
      message.error('企微SDK未准备就绪');
      return;
    }

    try {
      await initiateContractApproval(
        contract.id,
        {
          contractNumber: contract.contractNumber,
          contractName: contract.contractName,
          amount: contract.amount,
          customerName: contract.customerName || '',
          signingDate: contract.signingDate || ''
        },
        (success, msg) => {
          if (success) {
            message.success('审批发起成功');
            fetchContracts(pagination.page);
          } else {
            message.error(msg || '审批发起失败');
          }
        }
      );
    } catch (error) {
      message.error('发起审批失败');
    }
  };

  const handleViewApproval = async (contract: ContractListItem) => {
    if (!isInWechatWorkEnv) {
      message.warning('请在企业微信中打开以使用审批功能');
      return;
    }

    if (!sdkReady) {
      message.error('企微SDK未准备就绪');
      return;
    }

    try {
      await viewContractApproval(contract.approvalThirdNo!);
    } catch (error) {
      message.error('查看审批失败');
    }
  };

  const columns = [
    {
      title: '合同编号',
      dataIndex: 'contractNumber',
      key: 'contractNumber',
    },
    {
      title: '合同名称',
      dataIndex: 'contractName',
      key: 'contractName',
    },
    {
      title: '客户',
      dataIndex: 'customerName',
      key: 'customerName',
    },
    {
      title: '商机',
      dataIndex: 'opportunityName',
      key: 'opportunityName',
    },
    {
      title: '合同金额',
      dataIndex: 'amount',
      key: 'amount',
      render: (amount: number) => `¥${amount?.toLocaleString()}`,
    },
    // 只有管理员可以看到负责人列
    ...(canSeeOwner() ? [{
      title: '负责人',
      dataIndex: 'assignedTo',
      key: 'assignedTo',
      render: (assignedTo: number) => {
        const user = users.find(u => u.id === assignedTo);
        return user ? user.username : `用户${assignedTo}`;
      }
    }] : []),
    {
      title: '合同状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => getStatusTag(status),
    },
    {
      title: '审批状态',
      key: 'approvalStatus',
      render: (_: any, record: ContractListItem) => getApprovalStatusTag(record),
    },
    {
      title: '签约日期',
      dataIndex: 'signingDate',
      key: 'signingDate',
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: ContractListItem) => (
        <Space size="small">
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
          {isInWechatWorkEnv && !record.approvalThirdNo && (
            <Tooltip title="发起审批">
              <Button
                type="primary"
                ghost
                icon={<SafetyOutlined />}
                size="small"
                onClick={() => handleInitiateApproval(record)}
              >
                发起审批
              </Button>
            </Tooltip>
          )}
          {isInWechatWorkEnv && record.approvalThirdNo && (
            <Tooltip title="查看审批">
              <Button
                icon={<ViewApprovalOutlined />}
                size="small"
                onClick={() => handleViewApproval(record)}
              >
                查看审批
              </Button>
            </Tooltip>
          )}
          <Popconfirm
            title="确定要删除这个合同吗？"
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


  // 处理合同创建成功后的回调
  const handleContractCreated = () => {
    setCreateDrawerVisible(false);
    fetchContracts(pagination.page); // 重新加载当前页数据
    message.success('合同创建成功');
  };

  // 处理批量导出
  const handleBatchExport = async () => {
    try {
      const ids = selectedRowKeys.map(key => Number(key));
      let url = '/crm/bulk-export/contracts';
      
      if (ids.length > 0) {
        url += `?ids=${ids.join(',')}`;
      }
      
      const response = await apiClient.get(url, { responseType: 'blob' });
      
      // 创建下载链接
      const urlBlob = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = urlBlob;
      link.setAttribute('download', `contracts_${new Date().getTime()}.xlsx`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      message.success('导出成功');
    } catch (error) {
      message.error('导出失败');
    }
  };

  return (
    <div>
      <Title level={2}>合同管理</Title>
      <UnifiedSearch 
        moduleName="Contract"
        onSearch={handleSearch}
        loading={loading}
        globalSearchConfig={{
          showKeywordSearch: true,
          showDateRangeSearch: true,
          keywordLabel: "合同名称、编号",
          dateRangeLabel: "创建时间"
        }}
      />
      <Card 
        title="合同列表"
        extra={
          <Space>
            <BatchOperations
              selectedRowKeys={selectedRowKeys}
              onBatchDelete={handleBatchDelete}
              entityType="contract"
              entityName="合同"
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
              创建合同
            </Button>
          </Space>
        }
      >
        <Table 
          dataSource={contracts} 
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
        {/* 编辑和查看详情仍然使用 Drawer */}
      <Drawer
        title={detailMode === 'edit' ? "编辑合同" : "合同详情"}
        width={800}
        onClose={() => setDrawerVisible(false)}
        open={drawerVisible}
        bodyStyle={{ padding: 0 }}
      >
        <ContractDetail
          contractId={currentContractId}
          mode={detailMode}
          onClose={() => setDrawerVisible(false)}
          onSuccess={() => {
            setDrawerVisible(false);
            fetchContracts();
          }}
          onEdit={() => {
            setDetailMode('edit');
            setDrawerVisible(true);
          }}
        />
      </Drawer>

      {/* 使用新的创建合同Drawer */}
      <CreateContractModal
        visible={createDrawerVisible}
        onCancel={() => setCreateDrawerVisible(false)}
        onCreated={handleContractCreated}
        customers={customers}
        opportunities={opportunities}
      />

      <BatchImportModal
        visible={importModalVisible}
        onCancel={() => setImportModalVisible(false)}
        onSuccess={handleImportSuccess}
        entityType="contract"
        title="合同批量导入"
      />
    </div>
  );
};

export default ContractList;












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
// import { useNavigate } from 'react-router-dom';
// import ContractDetail from './ContractDetail';
// // 引入聚合服务接口
// import { contractService } from '@/services';
// // 引入统一数据模型
// import { Contract } from '@/types';

// const { Title } = Typography;

// const ContractList: React.FC = () => {
//   const [contracts, setContracts] = useState<Contract[]>([]);
//   const [loading, setLoading] = useState(false);
//   const [drawerVisible, setDrawerVisible] = useState(false);
//   const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
//   const [currentContractId, setCurrentContractId] = useState<number | undefined>(undefined);
//   const navigate = useNavigate();

//   // 获取合同数据
//   const fetchContracts = async () => {
//     setLoading(true);
//     try {
//       // 使用聚合服务接口获取数据
//       const data = await contractService.getContracts();
//       setContracts(data);
//     } catch (error) {
//       message.error('获取合同数据失败');
//     } finally {
//       setLoading(false);
//     }
//   };

//   useEffect(() => {
//     fetchContracts();
//   }, []);

//   const handleDelete = async (id: number) => {
//     try {
//       await contractService.deleteContract(id);
//       setContracts(contracts.filter(contract => contract.id !== id));
//       message.success('合同删除成功');
//     } catch (error) {
//       message.error('合同删除失败');
//     }
//   };

//   const handleCreate = () => {
//     setDetailMode('create');
//     setCurrentContractId(undefined);
//     setDrawerVisible(true);
//   };

//   const handleEdit = (id: number) => {
//     setDetailMode('edit');
//     setCurrentContractId(id);
//     setDrawerVisible(true);
//   };

//   const handleView = (id: number) => {
//     setDetailMode('view');
//     setCurrentContractId(id);
//     setDrawerVisible(true);
//   };

//   const getStatusTag = (status: string) => {
//     switch (status) {
//       case 'draft':
//         return <Tag color="default">草稿</Tag>;
//       case 'pending_approval':
//         return <Tag color="orange">待审批</Tag>;
//       case 'approved':
//         return <Tag color="blue">已审批</Tag>;
//       case 'signed':
//         return <Tag color="purple">已签署</Tag>;
//       case 'active':
//         return <Tag color="green">执行中</Tag>;
//       case 'completed':
//         return <Tag color="cyan">已完成</Tag>;
//       case 'terminated':
//         return <Tag color="red">已终止</Tag>;
//       default:
//         return <Tag color="default">未知</Tag>;
//     }
//   };

//   const columns = [
//     {
//       title: '合同编号',
//       dataIndex: 'contractNumber',
//       key: 'contractNumber',
//     },
//     {
//       title: '合同名称',
//       dataIndex: 'name',
//       key: 'name',
//     },
//     {
//       title: '金额',
//       dataIndex: 'amount',
//       key: 'amount',
//       render: (amount: number, record: Contract) => `${record.currency === 'CNY' ? '¥' : record.currency}${amount.toLocaleString()}`,
//     },
//     {
//       title: '状态',
//       dataIndex: 'status',
//       key: 'status',
//       render: (status: string) => getStatusTag(status),
//     },
//     {
//       title: '签署日期',
//       dataIndex: 'signingDate',
//       key: 'signingDate',
//     },
//     {
//       title: '生效日期',
//       dataIndex: 'effectiveDate',
//       key: 'effectiveDate',
//     },
//     {
//       title: '截止日期',
//       dataIndex: 'expirationDate',
//       key: 'expirationDate',
//     },
//     {
//       title: '创建时间',
//       dataIndex: 'createdAt',
//       key: 'createdAt',
//     },
//     {
//       title: '操作',
//       key: 'action',
//       render: (_: any, record: Contract) => (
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
//             title="确定要删除这个合同吗？"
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
//       <Title level={2}>合同管理</Title>
//       <Card 
//         title="合同列表"
//         extra={
//           <Button 
//             type="primary" 
//             icon={<PlusOutlined />} 
//             onClick={handleCreate}
//           >
//             创建合同
//           </Button>
//         }
//       >
//         <Table 
//           dataSource={contracts} 
//           columns={columns} 
//           loading={loading}
//           rowKey="id"
//           pagination={{
//             pageSize: 10,
//           }}
//         />
//       </Card>

//       {/* 使用 Drawer 显示合同详情 */}
//       <Drawer
//         title={detailMode === 'create' ? "创建合同" : detailMode === 'edit' ? "编辑合同" : "合同详情"}
//         width={800}
//         onClose={() => setDrawerVisible(false)}
//         open={drawerVisible}
//         bodyStyle={{ padding: 0 }}
//       >
//         <ContractDetail 
//           contractId={currentContractId} 
//           mode={detailMode}
//           onClose={() => {
//             setDrawerVisible(false);
//             fetchContracts(); // 关闭抽屉时刷新列表
//           }}
//         />
//       </Drawer>
//     </div>
//   );
// };

// export default ContractList;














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
// import { useNavigate } from 'react-router-dom';
// import ContractDetail from './ContractDetail';

// const { Title } = Typography;

// interface Contract {
//   id: number;
//   contract_number: string;
//   name: string;
//   customer_id: number;
//   customer_name: string;
//   amount: number;
//   currency: string;
//   status: 'draft' | 'pending_approval' | 'approved' | 'signed' | 'active' | 'completed' | 'terminated';
//   signing_date: string;
//   effective_date: string;
//   expiration_date: string;
//   assigned_to: string;
//   created_at: string;
// }

// const ContractList: React.FC = () => {
//   const [contracts, setContracts] = useState<Contract[]>([]);
//   const [loading, setLoading] = useState(false);
//   const [drawerVisible, setDrawerVisible] = useState(false);
//   const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
//   const [currentContractId, setCurrentContractId] = useState<number | undefined>(undefined);
//   const navigate = useNavigate();

//   // 模拟获取合同数据
//   const fetchContracts = async () => {
//     setLoading(true);
//     try {
//       // 模拟API调用
//       const mockData: Contract[] = [
//         {
//           id: 1,
//           contract_number: 'HT2023001',
//           name: '企业级软件服务合同',
//           customer_id: 1,
//           customer_name: '阿里巴巴集团',
//           amount: 500000,
//           currency: 'CNY',
//           status: 'active',
//           signing_date: '2023-05-15',
//           effective_date: '2023-05-16',
//           expiration_date: '2024-05-15',
//           assigned_to: '张三',
//           created_at: '2023-05-01'
//         },
//         {
//           id: 2,
//           contract_number: 'HT2023002',
//           name: '云服务器租赁合同',
//           customer_id: 2,
//           customer_name: '腾讯科技',
//           amount: 1200000,
//           currency: 'CNY',
//           status: 'signed',
//           signing_date: '2023-06-01',
//           effective_date: '2023-06-02',
//           expiration_date: '2024-06-01',
//           assigned_to: '李四',
//           created_at: '2023-06-01'
//         }
//       ];
//       setContracts(mockData);
//     } catch (error) {
//       message.error('获取合同数据失败');
//     } finally {
//       setLoading(false);
//     }
//   };

//   useEffect(() => {
//     fetchContracts();
//   }, []);

//   const handleDelete = (id: number) => {
//     setContracts(contracts.filter(contract => contract.id !== id));
//     message.success('合同删除成功');
//   };

//   const handleCreate = () => {
//     setDetailMode('create');
//     setCurrentContractId(undefined);
//     setDrawerVisible(true);
//   };

//   const handleEdit = (id: number) => {
//     setDetailMode('edit');
//     setCurrentContractId(id);
//     setDrawerVisible(true);
//   };

//   const handleView = (id: number) => {
//     setDetailMode('view');
//     setCurrentContractId(id);
//     setDrawerVisible(true);
//   };

//   const getStatusTag = (status: string) => {
//     switch (status) {
//       case 'draft':
//         return <Tag color="default">草稿</Tag>;
//       case 'pending_approval':
//         return <Tag color="orange">待审批</Tag>;
//       case 'approved':
//         return <Tag color="blue">已审批</Tag>;
//       case 'signed':
//         return <Tag color="purple">已签署</Tag>;
//       case 'active':
//         return <Tag color="green">执行中</Tag>;
//       case 'completed':
//         return <Tag color="cyan">已完成</Tag>;
//       case 'terminated':
//         return <Tag color="red">已终止</Tag>;
//       default:
//         return <Tag color="default">未知</Tag>;
//     }
//   };

//   const columns = [
//     {
//       title: '合同编号',
//       dataIndex: 'contract_number',
//       key: 'contract_number',
//     },
//     {
//       title: '合同名称',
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
//       dataIndex: 'amount',
//       key: 'amount',
//       render: (amount: number, record: Contract) => `${record.currency === 'CNY' ? '¥' : record.currency}${amount.toLocaleString()}`,
//     },
//     {
//       title: '状态',
//       dataIndex: 'status',
//       key: 'status',
//       render: (status: string) => getStatusTag(status),
//     },
//     {
//       title: '签署日期',
//       dataIndex: 'signing_date',
//       key: 'signing_date',
//     },
//     {
//       title: '生效日期',
//       dataIndex: 'effective_date',
//       key: 'effective_date',
//     },
//     {
//       title: '截止日期',
//       dataIndex: 'expiration_date',
//       key: 'expiration_date',
//     },
//     {
//       title: '负责人',
//       dataIndex: 'assigned_to',
//       key: 'assigned_to',
//     },
//     {
//       title: '创建时间',
//       dataIndex: 'created_at',
//       key: 'created_at',
//     },
//     {
//       title: '操作',
//       key: 'action',
//       render: (_: any, record: Contract) => (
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
//             title="确定要删除这个合同吗？"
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
//       <Title level={2}>合同管理</Title>
//       <Card 
//         title="合同列表"
//         extra={
//           <Button 
//             type="primary" 
//             icon={<PlusOutlined />} 
//             onClick={handleCreate}
//           >
//             创建合同
//           </Button>
//         }
//       >
//         <Table 
//           dataSource={contracts} 
//           columns={columns} 
//           loading={loading}
//           rowKey="id"
//           pagination={{
//             pageSize: 10,
//           }}
//         />
//       </Card>

//       {/* 使用 Drawer 显示合同详情 */}
//       <Drawer
//         title={detailMode === 'create' ? "创建合同" : detailMode === 'edit' ? "编辑合同" : "合同详情"}
//         width={800}
//         onClose={() => setDrawerVisible(false)}
//         open={drawerVisible}
//         bodyStyle={{ padding: 0 }}
//       >
//         <ContractDetail 
//           contractId={currentContractId} 
//           mode={detailMode}
//           onClose={() => setDrawerVisible(false)}
//         />
//       </Drawer>
//     </div>
//   );
// };

// export default ContractList;
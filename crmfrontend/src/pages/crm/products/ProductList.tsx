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
  Pagination
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
  UploadOutlined
} from '@ant-design/icons';
import ProductDetail from './ProductDetail';
import { useProduct } from '@/hooks/useProduct';
import { Product } from '@/types';
import BatchImportModal from '@/components/common/BatchImportModal';
import BatchOperations from '@/components/common/BatchOperations';
import UnifiedSearch from '@/components/common/UnifiedSearch';

const { Title } = Typography;

const ProductList: React.FC = () => {
  const { products, loading, deletingIds, loadProducts, deleteProduct } = useProduct();
  const [drawerVisible, setDrawerVisible] = useState(false);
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
  const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
  const [currentProductId, setCurrentProductId] = useState<number | undefined>(undefined);
  const [importModalVisible, setImportModalVisible] = useState(false);
  // 添加批量操作状态
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  // 表格行选择配置
  const rowSelection = {
    selectedRowKeys,
    onChange: (newSelectedRowKeys: React.Key[]) => {
      setSelectedRowKeys(newSelectedRowKeys);
    },
  };

  // 处理搜索
  const handleSearch = (params: any) => {
    setSearchParams(params);
  };
  
  // 处理重置
  const handleReset = () => {
    setSearchParams({});
  };

  useEffect(() => {
    loadProducts(searchParams);
  }, [loadProducts, searchParams]);
  
  // 处理分页变化
  const handlePageChange = (page: number, pageSize?: number) => {
    if (pageSize && pageSize !== pagination.pageSize) {
      setPagination(prev => ({ ...prev, pageSize, page: 1 }));
    } else {
      setPagination(prev => ({ ...prev, page }));
    }
  };

  // 批量删除处理
  const handleBatchDelete = async (ids: React.Key[]) => {
    for (const id of ids) {
      await deleteProduct(Number(id));
    }
    setSelectedRowKeys([]); // 清空选择
    loadProducts(); // 重新加载数据
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteProduct(id);
    } catch (error) {
      // 错误处理已在 hook 中完成
    }
  };

  const handleCreate = () => {
    setDetailMode('create');
    setCurrentProductId(undefined);
    setDrawerVisible(true);
  };

  const handleEdit = (id: number) => {
    setDetailMode('edit');
    setCurrentProductId(id);
    setDrawerVisible(true);
  };

  const handleView = (id: number) => {
    setDetailMode('view');
    setCurrentProductId(id);
    setDrawerVisible(true);
  };

  const handleImportSuccess = () => {
    setImportModalVisible(false);
    loadProducts(); // 重新加载数据
    message.success('产品导入成功');
  };

  const getStatusTag = (status: string) => {
  // 处理后端返回的中文状态值
  switch (status) {
    case 'active':
    case '活跃':
      return <Tag color="green">在售</Tag>;
    case 'inactive':
    case '非活跃':
      return <Tag color="red">停售</Tag>;
    case 'draft':
      return <Tag color="default">草稿</Tag>;
    default:
      return <Tag color="default">未知</Tag>;
  }
};

  const getCategoryTag = (category: string) => {
  // 处理后端返回的中文分类值
  switch (category) {
    case 'software':
    case '软件':
      return <Tag color="blue">软件</Tag>;
    case 'hardware':
    case '硬件':
      return <Tag color="green">硬件</Tag>;
    case 'service':
    case '服务':
      return <Tag color="purple">服务</Tag>;
    default:
      return <Tag color="default">其他</Tag>;
  }
};

  const columns = [
    {
      title: '产品名称',
      dataIndex: 'productName',
      key: 'productName',
      render: (text: string, record: Product) => (
        <span className={deletingIds.includes(record.id) ? 'deleting-item' : ''}>
          {deletingIds.includes(record.id) && (
            <span className="deleting-indicator">[删除中...] </span>
          )}
          {text}
        </span>
      ),
    },
    {
      title: '产品编码',
      dataIndex: 'productCode',
      key: 'productCode',
      render: (text: string, record: Product) => (
        <span className={deletingIds.includes(record.id) ? 'deleting-item' : ''}>
          {text}
        </span>
      ),
    },
    {
      title: '分类',
      dataIndex: 'category',
      key: 'category',
      render: (category: string, record: Product) => (
        <span className={deletingIds.includes(record.id) ? 'deleting-item' : ''}>
          {getCategoryTag(category)}
        </span>
      ),
    },
    {
      title: '单价',
      dataIndex: 'unitPrice',
      key: 'unitPrice',
      render: (price: number, record: Product) => (
        <span className={deletingIds.includes(record.id) ? 'deleting-item' : ''}>
          {`¥${price?.toLocaleString()}`}
        </span>
      ),
    },
    {
      title: '货币种类',
      dataIndex: 'currency',
      key: 'currency',
      render: (text: string, record: Product) => (
        <span className={deletingIds.includes(record.id) ? 'deleting-item' : ''}>
          {text}
        </span>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string, record: Product) => (
        <span className={deletingIds.includes(record.id) ? 'deleting-item' : ''}>
          {getStatusTag(status)}
        </span>
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (text: string, record: Product) => (
        <span className={deletingIds.includes(record.id) ? 'deleting-item' : ''}>
          {text}
        </span>
      ),
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Product) => (
        <Space size="middle">
          <Button 
            type="primary" 
            icon={<EyeOutlined />} 
            size="small"
            disabled={deletingIds.includes(record.id)}
            onClick={() => handleView(record.id)}
          >
            查看
          </Button>
          <Button 
            icon={<EditOutlined />} 
            size="small"
            disabled={deletingIds.includes(record.id)}
            onClick={() => handleEdit(record.id)}
          >
            编辑
          </Button>
          <Button 
            icon={<DeleteOutlined />} 
            size="small" 
            danger
            loading={deletingIds.includes(record.id)}
            disabled={deletingIds.includes(record.id)}
            onClick={() => handleDelete(record.id)}
          >
            {deletingIds.includes(record.id) ? '删除中...' : '删除'}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Title level={2}>产品与服务管理</Title>
      <UnifiedSearch 
          onSearch={handleSearch} 
          loading={loading}
          moduleName="Product"
          globalSearchConfig={{
            keywordLabel: "产品名称/编码",
            showDateRangeSearch: true,
            dateRangeLabel: "创建时间"
          }}
        />
      <Card 
        title="产品与服务列表"
        extra={
          <Space>
            <BatchOperations
              selectedRowKeys={selectedRowKeys}
              onBatchDelete={handleBatchDelete}
              entityType="product"
              entityName="产品与服务"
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
              创建产品与服务
            </Button>
          </Space>
        }
      >
        <Table 
          dataSource={products} 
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

      {/* 使用 Drawer 显示产品详情 */}
      <Drawer
        title={detailMode === 'create' ? "创建产品与服务" : detailMode === 'edit' ? "编辑产品与服务" : "产品与服务详情"}
        width={800}
        onClose={() => setDrawerVisible(false)}
        open={drawerVisible}
        bodyStyle={{ padding: 0 }}
      >
        <ProductDetail 
          productId={currentProductId} 
          mode={detailMode}
          onClose={() => setDrawerVisible(false)}
          onSuccess={() => {
            setDrawerVisible(false);
            // loadProducts();
          }}
        />
      </Drawer>
      
      {/* 批量导入模态框 */}
      <BatchImportModal
        visible={importModalVisible}
        onCancel={() => setImportModalVisible(false)}
        onSuccess={handleImportSuccess}
        entityType="product"
        title="产品与服务批量导入"
      />
    </div>
  );
};

// 添加CSS样式
const style = document.createElement('style');
style.innerHTML = `
  .deleting-item {
    opacity: 0.5;
    position: relative;
  }
  
  .deleting-indicator {
    color: #ff4d4f;
    font-size: 12px;
    margin-right: 4px;
  }
  
  .ant-table-tbody > tr.ant-table-row-selected td {
    background-color: #ffcdd2; /* 浅红色背景表示选中 */
  }
`;
document.head.appendChild(style);

export default ProductList;

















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
//   EyeOutlined
// } from '@ant-design/icons';
// import ProductDetail from './ProductDetail';
// import { productService } from '@/services';
// import { Product } from '@/types';

// const { Title } = Typography;

// const ProductList: React.FC = () => {
//   const [products, setProducts] = useState<Product[]>([]);
//   const [loading, setLoading] = useState(false);
//   const [drawerVisible, setDrawerVisible] = useState(false);
//   const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
//   const [currentProductId, setCurrentProductId] = useState<number | undefined>(undefined);

//   // 获取产品数据
//   const fetchProducts = async () => {
//     setLoading(true);
//     try {
//       // 使用真实的服务获取产品数据
//       const data = await productService.getProducts();
//       setProducts(data);
//     } catch (error) {
//       message.error('获取产品数据失败: ' + (error as Error).message);
//     } finally {
//       setLoading(false);
//     }
//   };

//   useEffect(() => {
//     fetchProducts();
//   }, []);

//   const handleDelete = async (id: number) => {
//     try {
//       await productService.deleteProduct(id);
//       setProducts(products.filter(product => product.id !== id));
//       message.success('产品删除成功');
//     } catch (error) {
//       message.error('删除产品失败: ' + (error as Error).message);
//     }
//   };

//   const handleCreate = () => {
//     setDetailMode('create');
//     setCurrentProductId(undefined);
//     setDrawerVisible(true);
//   };

//   const handleEdit = (id: number) => {
//     setDetailMode('edit');
//     setCurrentProductId(id);
//     setDrawerVisible(true);
//   };

//   const handleView = (id: number) => {
//     setDetailMode('view');
//     setCurrentProductId(id);
//     setDrawerVisible(true);
//   };

//   const getStatusTag = (status: string) => {
//     switch (status) {
//       case 'active':
//         return <Tag color="green">启用</Tag>;
//       case 'inactive':
//         return <Tag color="red">停用</Tag>;
//       default:
//         return <Tag>{status}</Tag>;
//     }
//   };

//   const columns = [
//     {
//       title: '产品和服务名称',
//       dataIndex: 'name',
//       key: 'name',
//     },
//     {
//       title: '分类',
//       dataIndex: 'category',
//       key: 'category',
//       render: (category: string) => category || '-',
//     },
//     {
//       title: '价格',
//       dataIndex: 'unitPrice',
//       key: 'unitPrice',
//       render: (price: number, record: Product) => `${record.currency === 'CNY' ? '¥' : record.currency}${price.toLocaleString()}`,
//     },
//     {
//       title: '状态',
//       dataIndex: 'status',
//       key: 'status',
//       render: (status: string) => getStatusTag(status),
//     },
//     {
//       title: '创建时间',
//       dataIndex: 'createdAt',
//       key: 'createdAt',
//       render: (createdAt: string) => createdAt.split('T')[0],
//     },
//     {
//       title: '操作',
//       key: 'action',
//       render: (_: any, record: Product) => (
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
//       <Title level={2}>产品与服务管理</Title>
//       <Card 
//         title="产品与服务列表"
//         extra={
//           <Button 
//             type="primary" 
//             icon={<PlusOutlined />} 
//             onClick={handleCreate}
//           >
//             创建产品与服务
//           </Button>
//         }
//       >
//         <Table 
//           dataSource={products} 
//           columns={columns} 
//           loading={loading}
//           rowKey="id"
//           pagination={{
//             pageSize: 10,
//           }}
//         />
//       </Card>

//       {/* 使用 Drawer 显示产品详情 */}
//       <Drawer
//         title={detailMode === 'create' ? "创建产品与服务" : detailMode === 'edit' ? "编辑产品与服务" : "产品与服务详情"}
//         width={800}
//         onClose={() => setDrawerVisible(false)}
//         open={drawerVisible}
//         bodyStyle={{ padding: 0 }}
//       >
//         <ProductDetail 
//           productId={currentProductId} 
//           mode={detailMode}
//           onClose={() => {
//             setDrawerVisible(false);
//             fetchProducts(); // 刷新列表数据
//           }}
//         />
//       </Drawer>
//     </div>
//   );
// };

// export default ProductList;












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
//   EyeOutlined
// } from '@ant-design/icons';
// // import { useNavigate } from 'react-router-dom';
// import ProductDetail from './ProductDetail';


// const { Title } = Typography;

// // 产品数据类型
// interface Product {
//   id: number;
//   name: string;
//   category: string;
//   price: number;
//   status: 'active' | 'inactive';
//   created_at: string;
//   updated_at: string;
//   owner: string;
//   customer_name?: string; // 关联客户
// }

// const ProductList: React.FC = () => {
//   const [products, setProducts] = useState<Product[]>([]);
//   const [loading, setLoading] = useState(false);
//   const [drawerVisible, setDrawerVisible] = useState(false);
//   const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'create'>('view');
//   const [currentProductId, setCurrentProductId] = useState<number | undefined>(undefined);
//   // const navigate = useNavigate();

//   // 获取产品数据
//   const fetchProducts = async () => {
//     setLoading(true);
//     try {
//       // 模拟API调用
//       const mockData: Product[] = [
//         {
//           id: 1,
//           name: '企业级软件许可证',
//           category: '软件',
//           price: 50000,
//           status: 'active',
//           created_at: '2023-06-15',
//           updated_at: '2023-06-15',
//           owner: '张三',
//           customer_name: 'ABC公司'
//         },
//         {
//           id: 2,
//           name: '云服务器租赁',
//           category: '服务',
//           price: 75000,
//           status: 'active',
//           created_at: '2023-06-18',
//           updated_at: '2023-06-18',
//           owner: '李四'
//         },
//         {
//           id: 3,
//           name: '技术支持服务',
//           category: '服务',
//           price: 30000,
//           status: 'inactive',
//           created_at: '2023-06-20',
//           updated_at: '2023-06-20',
//           owner: '王五',
//           customer_name: 'XYZ公司'
//         }
//       ];
//       setProducts(mockData);
//     } catch (error) {
//       message.error('获取产品数据失败');
//     } finally {
//       setLoading(false);
//     }
//   };

//   useEffect(() => {
//     fetchProducts();
//   }, []);

//   const handleDelete = (id: number) => {
//     setProducts(products.filter(product => product.id !== id));
//     message.success('产品删除成功');
//   };

//   const handleCreate = () => {
//     setDetailMode('create');
//     setCurrentProductId(undefined);
//     setDrawerVisible(true);
//   };

//   const handleEdit = (id: number) => {
//     setDetailMode('edit');
//     setCurrentProductId(id);
//     setDrawerVisible(true);
//   };

//   const handleView = (id: number) => {
//     setDetailMode('view');
//     setCurrentProductId(id);
//     setDrawerVisible(true);
//   };

//   const getStatusTag = (status: string) => {
//     switch (status) {
//       case 'active':
//         return <Tag color="green">启用</Tag>;
//       case 'inactive':
//         return <Tag color="red">停用</Tag>;
//       default:
//         return <Tag>{status}</Tag>;
//     }
//   };

//   const columns = [
//     {
//       title: '产品名称',
//       dataIndex: 'name',
//       key: 'name',
//     },
//     {
//       title: '分类',
//       dataIndex: 'category',
//       key: 'category',
//     },
//     {
//       title: '价格',
//       dataIndex: 'price',
//       key: 'price',
//       render: (price: number) => `¥${price.toLocaleString()}`,
//     },
//     {
//       title: '状态',
//       dataIndex: 'status',
//       key: 'status',
//       render: (status: string) => getStatusTag(status),
//     },
//     {
//       title: '关联客户',
//       dataIndex: 'customer_name',
//       key: 'customer_name',
//       render: (customer_name: string) => customer_name || '-',
//     },
//     {
//       title: '创建时间',
//       dataIndex: 'created_at',
//       key: 'created_at',
//     },
//     {
//       title: '负责人',
//       dataIndex: 'owner',
//       key: 'owner',
//     },
//     {
//       title: '操作',
//       key: 'action',
//       render: (_: any, record: Product) => (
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
//       <Title level={2}>产品与服务管理</Title>
//       <Card 
//         title="产品与服务列表"
//         extra={
//           <Button 
//             type="primary" 
//             icon={<PlusOutlined />} 
//             onClick={handleCreate}
//           >
//             创建产品与服务
//           </Button>
//         }
//       >
//         <Table 
//           dataSource={products} 
//           columns={columns} 
//           loading={loading}
//           rowKey="id"
//           pagination={{
//             pageSize: 10,
//           }}
//         />
//       </Card>

//       {/* 使用 Drawer 显示产品详情 */}
//       <Drawer
//         title={detailMode === 'create' ? "创建产品与服务" : detailMode === 'edit' ? "编辑产品与服务" : "产品与服务详情"}
//         width={800}
//         onClose={() => setDrawerVisible(false)}
//         open={drawerVisible}
//         bodyStyle={{ padding: 0 }}
//       >
//         <ProductDetail 
//           productId={currentProductId} 
//           mode={detailMode}
//           onClose={() => setDrawerVisible(false)}
//         />
//       </Drawer>
//     </div>
//   );
// };

// export default ProductList;
import React, { useState, useEffect } from 'react';
import { 
  Button, 
  Card, 
  Descriptions, 
  Tag, 
  Space,
  Spin,
  message,
  Form,
  Input,
  InputNumber,
  Select,
  Row,
  Col,
  Divider
} from 'antd';
import { 
  EditOutlined, 
  ArrowLeftOutlined,
  SaveOutlined,
  CloseOutlined,
  DeleteOutlined
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import dayjs from 'dayjs';
import { useProduct } from '@/hooks/useProduct';
import { Product, ProductCreate, ProductUpdate } from '@/types';

const { Option } = Select;

interface ProductDetailProps {
  productId?: number;
  mode?: 'view' | 'edit' | 'create';
  onClose?: () => void;
  onSuccess: () => void;
}

const ProductDetail: React.FC<ProductDetailProps> = ({ productId, mode = 'view', onClose, onSuccess }) => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { products, loadProducts, createProduct, updateProduct, deleteProduct } = useProduct();
  const [loading, setLoading] = useState(true);
  const [form] = Form.useForm();

  // 从全局状态获取当前产品
  const currentProduct = products.find(p => p.id === (productId || (id ? parseInt(id) : undefined)));

  useEffect(() => {
    if (mode === 'create') {
      setLoading(false);
      form.resetFields();
    } else {
      // 在非创建模式下等待产品数据加载
      if (currentProduct) {
        form.setFieldsValue({
          ...currentProduct,
          createdAt: currentProduct.createdAt ? dayjs(currentProduct.createdAt) : null,
          updatedAt: currentProduct.updatedAt ? dayjs(currentProduct.updatedAt) : null
        });
        setLoading(false);
      }
    }
  }, [productId, id, mode, currentProduct, form]);

  const handleEdit = () => {
    navigate(`/crm/products/${productId || id}/edit`);
  };

  const handleBack = () => {
    if (onClose) {
      onClose();
    } else {
      navigate('/crm/products');
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      
      // 构造符合接口规范的数据对象
      const productData: Partial<ProductCreate> = {
        productName: values.productName,
        productCode: values.productCode,
        category: values.category,
        unitPrice: values.unitPrice,
        currency: values.currency || 'CNY',
        status: values.status,
        description: values.description,
        brand: values.brand,
        model: values.model,
        stockQuantity: values.stockQuantity,
        minStockLevel: values.minStockLevel
      };
      
      if (mode === 'create') {
        // 创建新产品
        await createProduct(productData as ProductCreate);
        message.success('产品创建成功');
      } else {
        // 更新现有产品
        const updateData: Partial<ProductUpdate> = {};
        Object.keys(productData).forEach(key => {
          if ((productData as any)[key] !== undefined) {
            (updateData as any)[key] = (productData as any)[key];
          }
        });
        await updateProduct(productId || parseInt(id!), updateData as ProductUpdate);
        message.success('产品信息更新成功');
      }
      
      if (onClose && onSuccess) {
        onSuccess();
      } else {
        navigate('/crm/products');
      }
    } catch (error) {
      message.error((mode === 'create' ? '创建' : '更新') + '产品失败: ' + (error as Error).message);
    }
  };

  const handleDelete = async () => {
    try {
      await deleteProduct(productId || parseInt(id!));
      message.success('产品删除成功');
      if (onClose && onSuccess) {
        onSuccess();
      } else {
        navigate('/crm/products');
      }
    } catch (error) {
      message.error('删除产品失败: ' + (error as Error).message);
    }
  };

  const getStatusTag = (status: string) => {
    switch (status) {
      case 'active':
        return <Tag color="green">启用</Tag>;
      case 'inactive':
        return <Tag color="red">停用</Tag>;
      default:
        return <Tag>{status}</Tag>;
    }
  };

  if (loading && mode !== 'create') {
    return (
      <div style={{ textAlign: 'center', padding: '50px' }}>
        <Spin size="large" />
      </div>
    );
  }

  // 表单模式 (创建或编辑)
  if (mode === 'create' || mode === 'edit') {
    return (
      <Card 
        title={mode === 'create' ? "创建产品与服务" : "编辑产品与服务"}
        extra={
          <Space>
            <Button icon={<CloseOutlined />} onClick={handleBack}>
              取消
            </Button>
            <Button type="primary" icon={<SaveOutlined />} onClick={handleSave}>
              保存
            </Button>
          </Space>
        }
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSave}
        >
          <Divider orientation="left">基本信息</Divider>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="productName"
                label="产品和服务名称"
                rules={[{ required: true, message: '请输入产品名称' }]}
              >
                <Input placeholder="请输入产品和服务名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="productCode"
                label="产品和服务编码"
                rules={[{ required: true, message: '请输入产品和服务编码' }]}
              >
                <Input placeholder="请输入产品和服务编码" />
              </Form.Item>
            </Col>
          </Row>
          
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="category"
                label="产品和服务分类"
                rules={[{ required: true, message: '请选择产品和服务分类' }]}
              >
                <Select placeholder="请选择产品和服务分类">
                  <Option value="软件">软件</Option>
                  <Option value="服务">服务</Option>
                  <Option value="硬件">硬件</Option>
                  <Option value="咨询">咨询</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="brand"
                label="品牌"
              >
                <Input placeholder="请输入品牌" />
              </Form.Item>
            </Col>
          </Row>
          
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="model"
                label="型号"
              >
                <Input placeholder="请输入型号" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="unitPrice"
                label="单价"
                rules={[{ required: true, message: '请输入单价' }]}
              >
                <InputNumber 
                  style={{ width: '100%' }} 
                  formatter={value => `¥ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                  parser={value => value ? parseFloat(value.replace(/¥\s?|(,*)/g, '')) : 0}
                  addonAfter="元"
                />
              </Form.Item>
            </Col>
          </Row>
          
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="currency"
                label="货币"
                initialValue="CNY"
              >
                <Select>
                  <Option value="CNY">人民币(CNY)</Option>
                  <Option value="USD">美元(USD)</Option>
                  <Option value="EUR">欧元(EUR)</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="status"
                label="状态"
                rules={[{ required: true, message: '请选择状态' }]}
              >
                <Select placeholder="请选择状态">
                  <Option value="active">启用</Option>
                  <Option value="inactive">停用</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
          
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="stockQuantity"
                label="库存数量"
              >
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="minStockLevel"
                label="最低库存"
              >
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          
          <Form.Item
            name="description"
            label="产品和服务描述"
          >
            <Input.TextArea rows={4} placeholder="请输入产品描述" />
          </Form.Item>
        </Form>
      </Card>
    );
  }

  // 查看模式
  if (mode === 'view' && !currentProduct) {
    return (
      <Card title="产品与服务详情">
        <div style={{ textAlign: 'center', padding: '50px' }}>
          未找到产品信息
        </div>
        <div style={{ textAlign: 'right', padding: '20px' }}>
          <Button onClick={handleBack} icon={<ArrowLeftOutlined />}>
            返回
          </Button>
        </div>
      </Card>
    );
  }
  
  return (
    <Card 
      title="产品与服务详情"
      extra={
        <Space>
          <Button onClick={handleBack} icon={<ArrowLeftOutlined />}>
            返回
          </Button>
          <Button onClick={handleEdit} icon={<EditOutlined />}>
            编辑
          </Button>
          <Button danger onClick={handleDelete} icon={<DeleteOutlined />}>
            删除
          </Button>
        </Space>
      }
    >
      <Descriptions column={1} bordered>
        <Descriptions.Item label="产品和服务名称">{currentProduct?.productName}</Descriptions.Item>
        <Descriptions.Item label="产品和服务编码">{currentProduct?.productCode}</Descriptions.Item>
        <Descriptions.Item label="产品和服务分类">{currentProduct?.category || '-'}</Descriptions.Item>
        <Descriptions.Item label="品牌">{currentProduct?.brand || '-'}</Descriptions.Item>
        <Descriptions.Item label="型号">{currentProduct?.model || '-'}</Descriptions.Item>
        <Descriptions.Item label="单价">{currentProduct?.currency === 'CNY' ? '¥' : currentProduct?.currency}{currentProduct?.unitPrice.toLocaleString()}</Descriptions.Item>
        <Descriptions.Item label="库存数量">{currentProduct?.stockQuantity}</Descriptions.Item>
        <Descriptions.Item label="最低库存">{currentProduct?.minStockLevel}</Descriptions.Item>
        <Descriptions.Item label="状态">{currentProduct && getStatusTag(currentProduct.status)}</Descriptions.Item>
        <Descriptions.Item label="创建时间">{currentProduct?.createdAt?.split('T')[0] || '-'}</Descriptions.Item>
        <Descriptions.Item label="更新时间">{currentProduct?.updatedAt?.split('T')[0] || '-'}</Descriptions.Item>
        <Descriptions.Item label="产品和服务描述">{currentProduct?.description || '-'}</Descriptions.Item>
      </Descriptions>
    </Card>
  );
};

export default ProductDetail;















// import React, { useState, useEffect } from 'react';
// import { 
//   Button, 
//   Card, 
//   Descriptions, 
//   Tag, 
//   Space,
//   Spin,
//   message,
//   Form,
//   Input,
//   InputNumber,
//   Select,
//   Row,
//   Col,
//   Divider
// } from 'antd';
// import { 
//   EditOutlined, 
//   ArrowLeftOutlined,
//   SaveOutlined,
//   CloseOutlined,
//   DeleteOutlined
// } from '@ant-design/icons';
// import { useNavigate, useParams } from 'react-router-dom';
// import dayjs from 'dayjs';

// const { Option } = Select;

// interface ProductDetailProps {
//   productId?: number;
//   mode?: 'view' | 'edit' | 'create';
//   onClose?: () => void;
// }

// interface Product {
//   id: number;
//   name: string;
//   category: string;
//   price: number;
//   status: 'active' | 'inactive';
//   created_at: string;
//   updated_at: string;
//   owner: string;
//   description?: string;
//   customer_name?: string; // 关联客户
// }

// const ProductDetail: React.FC<ProductDetailProps> = ({ productId, mode = 'view', onClose }) => {
//   const navigate = useNavigate();
//   const { id } = useParams<{ id: string }>();
//   const [product, setProduct] = useState<Product | null>(null);
//   const [loading, setLoading] = useState(true);
//   const [form] = Form.useForm();

//   // 获取产品详情
//   const fetchProductDetail = async () => {
//     setLoading(true);
//     try {
//       // 这里应该调用实际的API获取产品详情
//       const effectiveId = productId || (id ? parseInt(id) : 1);
//       const mockProduct: Product = {
//         id: effectiveId,
//         name: '企业级软件许可证',
//         category: '软件',
//         price: 50000,
//         status: 'active',
//         created_at: '2023-06-15',
//         updated_at: '2023-06-15',
//         owner: '张三',
//         description: '这是一款企业级软件许可证，包含完整功能',
//         customer_name: 'ABC公司'
//       };
//       setProduct(mockProduct);
      
//       // 设置表单值
//       if (mode !== 'create') {
//         form.setFieldsValue({
//           ...mockProduct,
//           created_at: mockProduct.created_at ? dayjs(mockProduct.created_at) : null,
//           updated_at: mockProduct.updated_at ? dayjs(mockProduct.updated_at) : null
//         });
//       }
//     } catch (error) {
//       message.error('获取产品详情失败');
//     } finally {
//       setLoading(false);
//     }
//   };

//   useEffect(() => {
//     if (mode === 'create') {
//       setLoading(false);
//       form.resetFields();
//     } else {
//       fetchProductDetail();
//     }
//   }, [productId, id, mode]);

//   const handleEdit = () => {
//     navigate(`/crm/products/${productId || id}/edit`);
//   };

//   const handleBack = () => {
//     if (onClose) {
//       onClose();
//     } else {
//       navigate('/crm/products');
//     }
//   };

//   const handleSave = async () => {
//     try {
//       const values = await form.validateFields();
//       // 模拟保存操作
//       message.success(mode === 'create' ? '产品创建成功' : '产品信息更新成功');
//       if (mode === 'create') {
//         // 创建成功后跳转到列表页
//         if (onClose) {
//           onClose();
//         } else {
//           navigate('/crm/products');
//         }
//       } else {
//         // 编辑完成后刷新详情
//         if (mode === 'edit' && onClose) {
//           onClose();
//         } else {
//           // 重新加载数据以反映更改
//           fetchProductDetail();
//         }
//       }
//     } catch (error) {
//       message.error('请检查表单字段');
//     }
//   };

//   const handleDelete = () => {
//     // 模拟删除操作
//     message.success('产品删除成功');
//     if (onClose) {
//       onClose();
//     } else {
//       navigate('/crm/products');
//     }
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

//   if (loading && mode !== 'create') {
//     return (
//       <div style={{ textAlign: 'center', padding: '50px' }}>
//         <Spin size="large" />
//       </div>
//     );
//   }

//   // 表单模式 (创建或编辑)
//   if (mode === 'create' || mode === 'edit') {
//     return (
//       <Card 
//         title={mode === 'create' ? "创建产品与服务" : "编辑产品与服务"}
//         extra={
//           <Space>
//             <Button icon={<CloseOutlined />} onClick={handleBack}>
//               取消
//             </Button>
//             <Button type="primary" icon={<SaveOutlined />} onClick={handleSave}>
//               保存
//             </Button>
//           </Space>
//         }
//       >
//         <Form
//           form={form}
//           layout="vertical"
//           onFinish={handleSave}
//         >
//           <Divider orientation="left">基本信息</Divider>
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="name"
//                 label="产品名称"
//                 rules={[{ required: true, message: '请输入产品名称' }]}
//               >
//                 <Input placeholder="请输入产品名称" />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="category"
//                 label="产品分类"
//                 rules={[{ required: true, message: '请选择产品分类' }]}
//               >
//                 <Select placeholder="请选择产品分类">
//                   <Option value="软件">软件</Option>
//                   <Option value="服务">服务</Option>
//                   <Option value="硬件">硬件</Option>
//                   <Option value="咨询">咨询</Option>
//                 </Select>
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="price"
//                 label="价格"
//                 rules={[{ required: true, message: '请输入价格' }]}
//               >
//                 <InputNumber 
//                   style={{ width: '100%' }} 
//                   formatter={value => `¥ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
//                   parser={value => value ? parseFloat(value.replace(/¥\s?|(,*)/g, '')) : 0}
//                   addonAfter="元"
//                 />
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="status"
//                 label="状态"
//                 rules={[{ required: true, message: '请选择状态' }]}
//               >
//                 <Select placeholder="请选择状态">
//                   <Option value="active">启用</Option>
//                   <Option value="inactive">停用</Option>
//                 </Select>
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Row gutter={16}>
//             <Col span={12}>
//               <Form.Item
//                 name="customer_name"
//                 label="关联客户"
//               >
//                 <Select 
//                   showSearch 
//                   placeholder="请选择关联客户"
//                   optionFilterProp="children"
//                 >
//                   <Option value="ABC公司">ABC公司</Option>
//                   <Option value="XYZ公司">XYZ公司</Option>
//                   <Option value="DEF公司">DEF公司</Option>
//                 </Select>
//               </Form.Item>
//             </Col>
//             <Col span={12}>
//               <Form.Item
//                 name="owner"
//                 label="负责人"
//                 rules={[{ required: true, message: '请输入负责人' }]}
//               >
//                 <Input placeholder="请输入负责人" />
//               </Form.Item>
//             </Col>
//           </Row>
          
//           <Form.Item
//             name="description"
//             label="产品描述"
//           >
//             <Input.TextArea rows={4} placeholder="请输入产品描述" />
//           </Form.Item>
//         </Form>
//       </Card>
//     );
//   }

//   // 查看模式
//   if (!product) {
//     return (
//       <Card title="产品与服务详情">
//         <div style={{ textAlign: 'center', padding: '50px' }}>
//           未找到产品信息
//         </div>
//         <div style={{ textAlign: 'right', padding: '20px' }}>
//           <Button onClick={handleBack} icon={<ArrowLeftOutlined />}>
//             返回
//           </Button>
//         </div>
//       </Card>
//     );
//   }

//   return (
//     <Card 
//       title="产品与服务详情"
//       extra={
//         <Space>
//           <Button onClick={handleBack} icon={<ArrowLeftOutlined />}>
//             返回
//           </Button>
//           <Button onClick={handleEdit} icon={<EditOutlined />}>
//             编辑
//           </Button>
//           <Button danger onClick={handleDelete} icon={<DeleteOutlined />}>
//             删除
//           </Button>
//         </Space>
//       }
//     >
//       <Descriptions column={1} bordered>
//         <Descriptions.Item label="产品名称">{product.name}</Descriptions.Item>
//         <Descriptions.Item label="产品分类">{product.category}</Descriptions.Item>
//         <Descriptions.Item label="价格">¥{product.price.toLocaleString()}</Descriptions.Item>
//         <Descriptions.Item label="状态">{getStatusTag(product.status)}</Descriptions.Item>
//         <Descriptions.Item label="关联客户">{product.customer_name || '-'}</Descriptions.Item>
//         <Descriptions.Item label="负责人">{product.owner}</Descriptions.Item>
//         <Descriptions.Item label="创建时间">{product.created_at}</Descriptions.Item>
//         <Descriptions.Item label="更新时间">{product.updated_at}</Descriptions.Item>
//         <Descriptions.Item label="产品描述">{product.description || '-'}</Descriptions.Item>
//       </Descriptions>
//     </Card>
//   );
// };

// export default ProductDetail;
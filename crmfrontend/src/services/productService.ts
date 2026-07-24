import apiClient from './api';
import {Product,ProductCreate,ProductUpdate} from '@/types'



export const productService = {
  // 获取产品列表
  getProducts: async (params?: any): Promise<Product[]> => {
    const processedParams = { ...params };
    if (params?.keyword) {
      processedParams.search = params.keyword;
      delete processedParams.keyword;
    }
    // 处理时间范围参数
    if (params?.startDate) {
      processedParams.start_date = params.startDate;
      delete processedParams.startDate;
    }
    if (params?.endDate) {
      processedParams.end_date = params.endDate;
      delete processedParams.endDate;
    }
    const response = await apiClient.get('/crm/products', { params: processedParams });
    return response.data.map((product: any) => ({
      ...product,
      stockQuantity: product.stockQuantity ?? 0,
      minStockLevel: product.minStockLevel ?? 0,
    }));
  },

  // 获取产品详情
  getProduct: async (id: number): Promise<Product> => {
    const response = await apiClient.get(`/crm/products/${id}`);
    const product = response.data;
    return {
      ...product,
      stockQuantity: product.stockQuantity ?? 0,
      minStockLevel: product.minStockLevel ?? 0,
    };
  },

  // 创建产品
  createProduct: async (product: ProductCreate): Promise<Product> => {
    const response = await apiClient.post('/crm/products', product);
    const createdProduct = response.data;
    return {
      ...createdProduct,
      stockQuantity: createdProduct.stockQuantity ?? 0,
      minStockLevel: createdProduct.minStockLevel ?? 0,
    };
  },

  // 更新产品
  updateProduct: async (id: number, product: ProductUpdate): Promise<Product> => {
    const response = await apiClient.put(`/crm/products/${id}`, product);
    const updatedProduct = response.data;
    return {
      ...updatedProduct,
      stockQuantity: updatedProduct.stockQuantity ?? 0,
      minStockLevel: updatedProduct.minStockLevel ?? 0,
    };
  },

  // 删除产品
  deleteProduct: async (id: number): Promise<void> => {
    await apiClient.delete(`/crm/products/${id}`);
  }
};
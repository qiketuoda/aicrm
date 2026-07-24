import { useCallback, useState } from 'react';
import { 
  fetchProducts, 
  createProduct as createProductAction, 
  updateProduct as updateProductAction, 
  deleteProduct as deleteProductAction, 
  clearError,
  addProductOptimistic,
  updateProductOptimistic,
  deleteProductOptimistic,
  restoreDeletedProduct,
  restoreUpdatedProduct
} from '@/store/slices/productSlice';
import { Product, ProductCreate, ProductUpdate } from '@/types';
import { productService } from '@/services';
import { useAppDispatch, useAppSelector } from '@/hooks/redux';
import { message } from 'antd';

export const useProduct = () => {
  const dispatch = useAppDispatch();
  const { products, loading, error } = useAppSelector(state => state.products);
  const [deletingIds, setDeletingIds] = useState<number[]>([]);

  const loadProducts = useCallback(async (searchParams: any = {}) => {
    await dispatch(fetchProducts(searchParams));
  }, [dispatch]);

  const createProduct = useCallback(async (productData: ProductCreate) => {
    // 生成临时ID用于乐观更新
    const tempId = Date.now();
    const tempProduct: Product = {
      id: tempId,
      ...productData,
      stockQuantity: productData.stockQuantity ?? 0, // 确保提供默认值
      minStockLevel: productData.minStockLevel ?? 0, // 确保提供默认值
      status: productData.status ?? 'active', // 确保提供默认值
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    
    // 乐观更新：立即添加临时产品
    dispatch(addProductOptimistic(tempProduct));
    
    try {
      const result = await productService.createProduct(productData);
      // 创建成功后，用服务器返回的真实数据替换临时产品
      const updatedProduct = {
        ...result,
        stockQuantity: result.stockQuantity ?? 0, // 确保提供默认值
        minStockLevel: result.minStockLevel ?? 0, // 确保提供默认值
        status: result.status || 'active', // 确保提供默认值
        id: result.id, // 使用服务器返回的真实ID
        createdAt: result.createdAt || new Date().toISOString(),
        updatedAt: result.updatedAt || new Date().toISOString(),
      };
      dispatch(updateProductOptimistic(updatedProduct));
      return result;
    } catch (error) {
      // 如果失败，移除临时产品
      dispatch(deleteProductOptimistic(tempId));
      throw error;
    }
  }, [dispatch]);

  const updateProduct = useCallback(async (id: number, productData: ProductUpdate) => {
    // 查找当前产品用于回滚
    const currentProduct = products.find(p => p.id === id);
    
    // 乐观更新：立即更新UI状态
    const optimisticProduct: Product = {
      ...currentProduct,
      ...productData,
      stockQuantity: productData.stockQuantity ?? currentProduct?.stockQuantity ?? 0, // 确保提供默认值
      minStockLevel: productData.minStockLevel ?? currentProduct?.minStockLevel ?? 0, // 确保提供默认值
      status: productData.status ?? currentProduct?.status ?? 'active', // 确保提供默认值
      id,
      updatedAt: new Date().toISOString(),
    } as Product;
    
    dispatch(updateProductOptimistic(optimisticProduct));
    
    try {
      const result = await productService.updateProduct(id, productData);
      // 更新成功后，用服务器返回的数据更新状态
      const updatedProduct = {
        ...result,
        stockQuantity: result.stockQuantity ?? 0, // 确保提供默认值
        minStockLevel: result.minStockLevel ?? 0, // 确保提供默认值
        status: result.status || 'active', // 确保提供默认值
        id: result.id,
        createdAt: result.createdAt,
        updatedAt: result.updatedAt,
      };
      dispatch(updateProductOptimistic(updatedProduct));
      return result;
    } catch (error) {
      // 如果失败，恢复原始产品
      if (currentProduct) {
        dispatch(updateProductOptimistic(currentProduct));
      }
      throw error;
    }
  }, [dispatch, products]);

  const deleteProduct = useCallback(async (id: number) => {
    // 添加到删除中状态
    setDeletingIds(prev => [...prev, id]);
    
    try {
      await productService.deleteProduct(id);
      // 删除成功，从删除状态中移除
      setDeletingIds(prev => prev.filter(deletingId => deletingId !== id));
      message.success('产品删除成功');
    } catch (error) {
      // 删除失败，从删除状态中移除
      setDeletingIds(prev => prev.filter(deletingId => deletingId !== id));
      message.error('删除产品失败: ' + (error as Error).message);
      throw error;
    }
  }, [dispatch]);

  const clearProductError = useCallback(() => {
    dispatch(clearError());
  }, [dispatch]);

  return {
    products,
    loading,
    error,
    deletingIds, // 返回删除中的ID列表
    loadProducts,
    createProduct,
    updateProduct,
    deleteProduct,
    clearProductError
  };
};
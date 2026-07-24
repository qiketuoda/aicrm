// src/store/slices/productSlice.ts
import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { Product, ProductCreate, ProductUpdate } from '@/types';
import { productService } from '@/services';

// 获取产品列表
export const fetchProducts = createAsyncThunk(
  'products/fetchProducts',
  async (searchParams: any = {}, { rejectWithValue }) => {
    try {
      const response = await productService.getProducts(searchParams);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || '获取产品列表失败');
    }
  }
);

// 创建产品
export const createProduct = createAsyncThunk(
  'products/createProduct',
  async (productData: ProductCreate, { rejectWithValue }) => {
    try {
      const response = await productService.createProduct(productData);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || '创建产品失败');
    }
  }
);

// 更新产品
export const updateProduct = createAsyncThunk(
  'products/updateProduct',
  async ({ id, data }: { id: number; data: ProductUpdate }, { rejectWithValue }) => {
    try {
      const response = await productService.updateProduct(id, data);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || '更新产品失败');
    }
  }
);

// 删除产品
export const deleteProduct = createAsyncThunk(
  'products/deleteProduct',
  async (id: number, { rejectWithValue }) => {
    try {
      await productService.deleteProduct(id);
      return id;
    } catch (error: any) {
      return rejectWithValue(error.message || '删除产品失败');
    }
  }
);

// 定义产品状态类型
interface ProductsState {
  products: Product[];
  loading: boolean;
  error: string | null;
}

// 初始状态
const initialState: ProductsState = {
  products: [],
  loading: false,
  error: null,
};

// 创建产品 slice
const productSlice = createSlice({
  name: 'products',
  initialState,
  reducers: {
    // 清除错误信息
    clearError: (state) => {
      state.error = null;
    },
    // 乐观更新添加产品
    addProductOptimistic: (state, action: PayloadAction<Product>) => {
      state.products.push(action.payload);
    },
    // 乐观更新修改产品
    updateProductOptimistic: (state, action: PayloadAction<Product>) => {
      const index = state.products.findIndex(product => product.id === action.payload.id);
      if (index !== -1) {
        state.products[index] = action.payload;
      }
    },
    // 乐观更新删除产品
    deleteProductOptimistic: (state, action: PayloadAction<number>) => {
      state.products = state.products.filter(product => product.id !== action.payload);
    },
    // 恢复删除的产品（当删除失败时）
    restoreDeletedProduct: (state, action: PayloadAction<Product>) => {
      state.products.push(action.payload);
    },
    // 恢复更新的产品（当更新失败时）
    restoreUpdatedProduct: (state, action: PayloadAction<Product>) => {
      const index = state.products.findIndex(product => product.id === action.payload.id);
      if (index !== -1) {
        state.products[index] = action.payload;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // 获取产品列表
      .addCase(fetchProducts.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProducts.fulfilled, (state, action) => {
        state.loading = false;
        state.products = action.payload;
      })
      .addCase(fetchProducts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string || '获取产品列表失败';
      })
      // 创建产品
      .addCase(createProduct.fulfilled, (state, action) => {
        const index = state.products.findIndex(product => product.id === action.payload.id);
        if (index !== -1) {
          state.products[index] = action.payload; // 更新临时ID为真实ID
        } else {
          state.products.push(action.payload);
        }
      })
      .addCase(createProduct.rejected, (state, action) => {
        state.error = action.payload as string || '创建产品失败';
      })
      // 更新产品
      .addCase(updateProduct.fulfilled, (state, action) => {
        const index = state.products.findIndex(product => product.id === action.payload.id);
        if (index !== -1) {
          state.products[index] = action.payload;
        }
      })
      .addCase(updateProduct.rejected, (state, action) => {
        state.error = action.payload as string || '更新产品失败';
      })
      // 删除产品
      .addCase(deleteProduct.fulfilled, (state, action) => {
        state.products = state.products.filter(product => product.id !== action.payload);
      })
      .addCase(deleteProduct.rejected, (state, action) => {
        state.error = action.payload as string || '删除产品失败';
      });
  },
});

export const { 
  clearError, 
  addProductOptimistic, 
  updateProductOptimistic, 
  deleteProductOptimistic,
  restoreDeletedProduct,
  restoreUpdatedProduct
} = productSlice.actions;

export default productSlice.reducer;
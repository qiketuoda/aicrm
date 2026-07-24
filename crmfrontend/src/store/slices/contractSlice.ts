// src/store/slices/contractSlice.ts
import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { Contract, ContractCreate, ContractUpdate } from '@/types';
import { contractService } from '@/services';
import apiClient from '@/services/api';

// 获取合同列表
export const fetchContracts = createAsyncThunk(
  'contracts/fetchContracts',
  async (_, { rejectWithValue }) => {
    try {
      const data = await contractService.getContracts();
      return data;
    } catch (error: any) {
      return rejectWithValue(error.message || '获取合同列表失败');
    }
  }
);

// 获取合同详情
export const fetchContractById = createAsyncThunk(
  'contracts/fetchContractById',
  async (id: number, { rejectWithValue }) => {
    try {
      const response = await contractService.getContract(id);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || '获取合同详情失败');
    }
  }
);

// 创建合同
export const createContract = createAsyncThunk(
  'contracts/createContract',
  async (contractData: ContractCreate, { rejectWithValue }) => {
    try {
      const response = await contractService.createContract(contractData);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || '创建合同失败');
    }
  }
);

// 更新合同
export const updateContract = createAsyncThunk(
  'contracts/updateContract',
  async ({ id, data }: { id: number; data: ContractUpdate }, { rejectWithValue }) => {
    try {
      const response = await contractService.updateContract(id, data);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || '更新合同失败');
    }
  }
);

// 删除合同
export const deleteContract = createAsyncThunk(
  'contracts/deleteContract',
  async (id: number, { rejectWithValue }) => {
    try {
      await contractService.deleteContract(id);
      return id;
    } catch (error: any) {
      return rejectWithValue(error.message || '删除合同失败');
    }
  }
);

// 定义合同状态类型
interface ContractsState {
  contracts: Contract[];
  total: number;
  loading: boolean;
  error: string | null;
  currentContract: Contract | null;
}

// 初始状态
const initialState: ContractsState = {
  contracts: [],
  total: 0,
  loading: false,
  error: null,
  currentContract: null,
};

// 创建合同 slice
const contractSlice = createSlice({
  name: 'contracts',
  initialState,
  reducers: {
    // 清除错误信息
    clearError: (state) => {
      state.error = null;
    },
    // 设置当前合同
    setCurrentContract: (state, action: PayloadAction<Contract | null>) => {
      state.currentContract = action.payload;
    },
    // 乐观更新添加合同
    addContractOptimistic: (state, action: PayloadAction<Contract>) => {
      state.contracts.push(action.payload);
    },
    // 乐观更新修改合同
    updateContractOptimistic: (state, action: PayloadAction<Contract>) => {
      const index = state.contracts.findIndex(contract => contract.id === action.payload.id);
      if (index !== -1) {
        state.contracts[index] = action.payload;
      }
    },
    // 乐观更新删除合同
    deleteContractOptimistic: (state, action: PayloadAction<number>) => {
      state.contracts = state.contracts.filter(contract => contract.id !== action.payload);
    },
    // 恢复删除的合同（当删除失败时）
    restoreDeletedContract: (state, action: PayloadAction<Contract>) => {
      state.contracts.push(action.payload);
    },
    // 恢复更新的合同（当更新失败时）
    restoreUpdatedContract: (state, action: PayloadAction<Contract>) => {
      const index = state.contracts.findIndex(contract => contract.id === action.payload.id);
      if (index !== -1) {
        state.contracts[index] = action.payload;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // 获取合同列表
      .addCase(fetchContracts.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchContracts.fulfilled, (state, action) => {
        state.loading = false;
        state.contracts = action.payload;
        // 从apiClient获取总数
        state.total = (apiClient as any).getLastTotalCount ? (apiClient as any).getLastTotalCount() : 0;
      })
      .addCase(fetchContracts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string || '获取合同列表失败';
      })
      // 获取合同详情
      .addCase(fetchContractById.fulfilled, (state, action) => {
        state.currentContract = action.payload;
      })
      .addCase(fetchContractById.rejected, (state, action) => {
        state.error = action.payload as string || '获取合同详情失败';
      })
      // 创建合同
      .addCase(createContract.fulfilled, (state, action) => {
        const index = state.contracts.findIndex(contract => contract.id === action.payload.id);
        if (index !== -1) {
          state.contracts[index] = action.payload; // 更新临时ID为真实ID
        } else {
          state.contracts.push(action.payload);
        }
      })
      .addCase(createContract.rejected, (state, action) => {
        state.error = action.payload as string || '创建合同失败';
      })
      // 更新合同
      .addCase(updateContract.fulfilled, (state, action) => {
        const index = state.contracts.findIndex(contract => contract.id === action.payload.id);
        if (index !== -1) {
          state.contracts[index] = action.payload;
        }
        // 如果更新的是当前合同，也要更新currentContract
        if (state.currentContract && state.currentContract.id === action.payload.id) {
          state.currentContract = action.payload;
        }
      })
      .addCase(updateContract.rejected, (state, action) => {
        state.error = action.payload as string || '更新合同失败';
      })
      // 删除合同
      .addCase(deleteContract.fulfilled, (state, action) => {
        state.contracts = state.contracts.filter(contract => contract.id !== action.payload);
      })
      .addCase(deleteContract.rejected, (state, action) => {
        state.error = action.payload as string || '删除合同失败';
      });
  },
});

export const { 
  clearError, 
  setCurrentContract,
  addContractOptimistic, 
  updateContractOptimistic, 
  deleteContractOptimistic,
  restoreDeletedContract,
  restoreUpdatedContract
} = contractSlice.actions;

export default contractSlice.reducer;
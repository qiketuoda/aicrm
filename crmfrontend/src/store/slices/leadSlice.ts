// src/store/slices/leadSlice.ts
import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { Lead, LeadCreate, LeadUpdate } from '@/types';
import { leadService } from '@/services';

export const fetchLeads = createAsyncThunk(
  'leads/fetchLeads',
  async (_, { rejectWithValue }) => {
    try {
      const response = await leadService.getLeads();
      return response.data; 
    } catch (error: any) {
      return rejectWithValue(error.message || '');
    }
  }
);


export const createLead = createAsyncThunk(
  'leads/createLead',
  async (leadData: LeadCreate, { rejectWithValue }) => {
    try {
      const response = await leadService.createLead(leadData);
      return response.data; 
    } catch (error: any) {
      return rejectWithValue(error.message || '��������失败');
    }
  }
);

// ��������
export const updateLead = createAsyncThunk(
  'leads/updateLead',
  async ({ id, data }: { id: number; data: LeadUpdate }, { rejectWithValue }) => {
    try {
      const response = await leadService.updateLead(id, data);
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.message || '');
    }
  }
);

// ɾ������
export const deleteLead = createAsyncThunk(
  'leads/deleteLead',
  async (id: number, { rejectWithValue }) => {
    try {
      await leadService.deleteLead(id);
      return id;
    } catch (error: any) {
      return rejectWithValue(error.message || '');
    }
  }
);

// 定义线索状态类�?
interface LeadsState {
  leads: Lead[];
  loading: boolean;
  error: string | null;
}

// 初始状�?
const initialState: LeadsState = {
  leads: [],
  loading: false,
  error: null,
};

// �������� slice
const leadSlice = createSlice({
  name: 'leads',
  initialState,
  reducers: {
    // 清除错误信息
    clearError: (state) => {
      state.error = null;
    },
    // 乐观更新添加线索
    addLeadOptimistic: (state, action: PayloadAction<Lead>) => {
      state.leads.push(action.payload);
    },
    // 乐观更新修改线索
    updateLeadOptimistic: (state, action: PayloadAction<Lead>) => {
      const index = state.leads.findIndex(lead => lead.id === action.payload.id);
      if (index !== -1) {
        state.leads[index] = action.payload;
      }
    },
    // 乐观更新ɾ������
    deleteLeadOptimistic: (state, action: PayloadAction<number>) => {
      state.leads = state.leads.filter(lead => lead.id !== action.payload);
    },
    // 恢复删除的线索（当删除失败时�?
    restoreDeletedLead: (state, action: PayloadAction<Lead>) => {
      state.leads.push(action.payload);
    },
    // 恢复更新的线索（当更新失败时�?
    restoreUpdatedLead: (state, action: PayloadAction<Lead>) => {
      const index = state.leads.findIndex(lead => lead.id === action.payload.id);
      if (index !== -1) {
        state.leads[index] = action.payload;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // ��ȡ�����б�
      .addCase(fetchLeads.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchLeads.fulfilled, (state, action) => {
        state.loading = false;
        state.leads = action.payload;
      })
      .addCase(fetchLeads.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string || '';
      })
      // ��������
      .addCase(createLead.fulfilled, (state, action) => {
        const index = state.leads.findIndex(lead => lead.id === action.payload.id);
        if (index !== -1) {
          state.leads[index] = action.payload; // 更新临时ID为真实ID
        } else {
          state.leads.push(action.payload);
        }
      })
      .addCase(createLead.rejected, (state, action) => {
        state.error = action.payload as string || '';
      })
      // ��������
      .addCase(updateLead.fulfilled, (state, action) => {
        const index = state.leads.findIndex(lead => lead.id === action.payload.id);
        if (index !== -1) {
          state.leads[index] = action.payload;
        }
      })
      .addCase(updateLead.rejected, (state, action) => {
        state.error = action.payload as string || '';
      })
      // ɾ������
      .addCase(deleteLead.fulfilled, (_state, _action) => {
        // 实际上不需要任何操作，因为乐观更新已经删除了线�?
      })
      .addCase(deleteLead.rejected, (state, action) => {
        state.error = action.payload as string || '';
      });
  },
});

export const { 
  clearError, 
  addLeadOptimistic, 
  updateLeadOptimistic, 
  deleteLeadOptimistic,
  restoreDeletedLead,
  restoreUpdatedLead
} = leadSlice.actions;

export default leadSlice.reducer;

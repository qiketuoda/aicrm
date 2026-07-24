// src/store/slices/contactSlice.ts
import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { Contact, ContactCreate, ContactUpdate } from '@/types';
import { contactService } from '@/services';
import apiClient from '@/services/api';

// 获取联系人列表
export const fetchContacts = createAsyncThunk(
  'contacts/fetchContacts',
  async (params: any = {}, { rejectWithValue }) => {
    try {
      const data = await contactService.getContacts(params);
      return data;
    } catch (error: any) {
      return rejectWithValue(error.message || '获取联系人列表失败');
    }
  }
);

// 创建联系人
export const createContact = createAsyncThunk(
  'contacts/createContact',
  async (contactData: ContactCreate, { rejectWithValue }) => {
    try {
      const response = await contactService.createContact(contactData);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || '创建联系人失败');
    }
  }
);

// 更新联系人
export const updateContact = createAsyncThunk(
  'contacts/updateContact',
  async ({ id, data }: { id: number; data: ContactUpdate }, { rejectWithValue }) => {
    try {
      const response = await contactService.updateContact(id, data);
      return response;
    } catch (error: any) {
      return rejectWithValue(error.message || '更新联系人失败');
    }
  }
);

// 删除联系人
export const deleteContact = createAsyncThunk(
  'contacts/deleteContact',
  async (id: number, { rejectWithValue }) => {
    try {
      await contactService.deleteContact(id);
      return id;
    } catch (error: any) {
      return rejectWithValue(error.message || '删除联系人失败');
    }
  }
);

interface ContactsState {
  contacts: Contact[];
  total: number;
  loading: boolean;
  error: string | null;
}

// 初始状态
const initialState: ContactsState = {
  contacts: [],
  total: 0,
  loading: false,
  error: null,
};

// 创建联系人 slice
const contactSlice = createSlice({
  name: 'contacts',
  initialState,
  reducers: {
    // 清除错误信息
    clearError: (state) => {
      state.error = null;
    },
    // 乐观更新添加联系人
    addContactOptimistic: (state, action: PayloadAction<Contact>) => {
      const index = state.contacts.findIndex(contact => contact.id === action.payload.id);
      if (index !== -1) {
        // 如果存在则更新
        state.contacts[index] = action.payload;
      } else {
        // 如果不存在则添加
        state.contacts.push(action.payload);
      }
    },
    // 乐观更新修改联系人
    updateContactOptimistic: (state, action: PayloadAction<Contact>) => {
      const index = state.contacts.findIndex(contact => contact.id === action.payload.id);
      if (index !== -1) {
        state.contacts[index] = action.payload;
      }
    },
    // 乐观更新删除联系人
    deleteContactOptimistic: (state, action: PayloadAction<number>) => {
      state.contacts = state.contacts.filter(contact => contact.id !== action.payload);
    },
    // 恢复删除的联系人（当删除失败时）
    restoreDeletedContact: (state, action: PayloadAction<Contact>) => {
      state.contacts.push(action.payload);
    },
  },
  extraReducers: (builder) => {
    builder
      // 获取联系人列表
      .addCase(fetchContacts.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchContacts.fulfilled, (state, action) => {
        state.loading = false;
        state.contacts = action.payload;
        // 从apiClient获取总数
        state.total = (apiClient as any).getLastTotalCount ? (apiClient as any).getLastTotalCount() : 0;
      })
      .addCase(fetchContacts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string || '获取联系人列表失败';
      })
      // 创建联系人
      .addCase(createContact.fulfilled, (state, action) => {
        const index = state.contacts.findIndex(contact => contact.id === action.payload.id);
        if (index !== -1) {
          // 如果已存在（通过乐观更新），则更新它
          state.contacts[index] = action.payload;
        } else {
          // 如果不存在，则添加新联系人
          state.contacts.push(action.payload);
        }
      })
      .addCase(createContact.rejected, (state, action) => {
        state.error = action.payload as string || '创建联系人失败';
      })
      // 更新联系人
      .addCase(updateContact.fulfilled, (state, action) => {
        const index = state.contacts.findIndex(contact => contact.id === action.payload.id);
        if (index !== -1) {
          state.contacts[index] = action.payload;
        }
      })
      .addCase(updateContact.rejected, (state, action) => {
        state.error = action.payload as string || '更新联系人失败';
      })
      // 删除联系人
      .addCase(deleteContact.fulfilled, (state, action) => {
        state.contacts = state.contacts.filter(contact => contact.id !== action.payload);
      })
      .addCase(deleteContact.rejected, (state, action) => {
        state.error = action.payload as string || '删除联系人失败';
      });
  },
});

export const { clearError, addContactOptimistic, updateContactOptimistic, deleteContactOptimistic,restoreDeletedContact  } = contactSlice.actions;

export default contactSlice.reducer;
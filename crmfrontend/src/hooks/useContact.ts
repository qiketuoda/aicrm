import { useCallback } from 'react';
import { 
  fetchContacts, 
  createContact as createContactAction, 
  updateContact as updateContactAction, 
  deleteContact as deleteContactAction, 
  clearError,
  addContactOptimistic,
  updateContactOptimistic,
  deleteContactOptimistic,
  restoreDeletedContact
} from '@/store/slices/contactSlice';
import { Contact, ContactCreate, ContactUpdate } from '@/types';
import { contactService } from '@/services';
import { useAppDispatch, useAppSelector } from '@/hooks/redux';

export const useContact = () => {
  const dispatch = useAppDispatch();
  const { contacts, total, loading, error } = useAppSelector(state => state.contacts);

  const loadContacts = useCallback(async (params?: any) => {
    await dispatch(fetchContacts(params));
  }, [dispatch]);

  const createContact = useCallback(async (contactData: ContactCreate) => {
    // 乐观更新：立即添加临时联系人
    const tempId = Date.now();
    const tempContact: Contact = {
      ...contactData,
      id: tempId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    
    dispatch(addContactOptimistic(tempContact));
    
    try {
      const result = await contactService.createContact(contactData);
      // dispatch(createContactAction(contactData)); // 由 extraReducer 自动处理
      return result;
    } catch (error) {
      // 如果失败，移除临时联系人
      // 由于 Redux Toolkit 的异步处理，这里需要手动处理
      throw error;
    }
  }, [dispatch]);

  const updateContact = useCallback(async (id: number, contactData: ContactUpdate) => {
    // 乐观更新：立即更新UI状态
    const currentContact = contacts.find(c => c.id === id);
    if (!currentContact) {
      throw new Error('Contact not found');
    }
    
    const updatedContact: Contact = {
      ...currentContact,
      ...contactData,
      id,
    };
    
    dispatch(updateContactOptimistic(updatedContact));
    
    try {
      const result = await contactService.updateContact(id, contactData);
      // dispatch(updateContactAction({ id, data: contactData })); // 由 extraReducer 自动处理
      return result;
    } catch (error) {
      // 如果失败，恢复原始联系人
      dispatch(updateContactOptimistic(currentContact));
      throw error;
    }
  }, [dispatch, contacts]);

  const deleteContact = useCallback(async (id: number) => {
    // 乐观更新：立即从UI中删除
    const contactToDelete = contacts.find(c => c.id === id);
    dispatch(deleteContactOptimistic(id));
    
    try {
      const result = await contactService.deleteContact(id);
      // dispatch(deleteContactAction(id)); // 由 extraReducer 自动处理
      return result;
    } catch (error) {
      // 如果失败，恢复已删除的联系人
      if (contactToDelete) {
        dispatch(restoreDeletedContact(contactToDelete));
      }
      throw error;
    }
  }, [dispatch, contacts]);

  const clearContactError = useCallback(() => {
    dispatch(clearError());
  }, [dispatch]);

  return {
    contacts,
    total,
    loading,
    error,
    loadContacts,
    createContact,
    updateContact,
    deleteContact,
    clearContactError
  };
};
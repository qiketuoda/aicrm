import apiClient from './api';
import { Lead, LeadCreate, LeadUpdate } from '@/types';




export const leadService = {
    getLeads: () => apiClient.get<Lead[]>('/leads'),
    getLead: (id: number) => apiClient.get<Lead>(`/leads/${id}`),
    createLead: (data: LeadCreate) => apiClient.post<Lead>('/leads', data),
    updateLead: (id: number, data: LeadUpdate) => apiClient.put<Lead>(`/leads/${id}`, data),
    deleteLead: (id: number) => apiClient.delete<Lead>(`/leads/${id}`),
}
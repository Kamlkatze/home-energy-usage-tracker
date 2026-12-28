import apiClient from './client';
import type {
  AdvancePayment,
  AdvancePaymentCategory,
  AdvancePaymentCreateData,
  AdvancePaymentUpdateData,
  MessageResponse,
} from '../types';

export const advancePaymentsApi = {
  getAll: async (params?: {
    meter_id?: number;
    category?: AdvancePaymentCategory;
  }): Promise<AdvancePayment[]> => {
    const response = await apiClient.get<AdvancePayment[]>('/api/advance-payments/', { params });
    return response.data;
  },

  getById: async (id: number): Promise<AdvancePayment> => {
    const response = await apiClient.get<AdvancePayment>(`/api/advance-payments/${id}`);
    return response.data;
  },

  create: async (payload: AdvancePaymentCreateData): Promise<AdvancePayment> => {
    const response = await apiClient.post<AdvancePayment>('/api/advance-payments/', payload);
    return response.data;
  },

  update: async (id: number, payload: AdvancePaymentUpdateData): Promise<AdvancePayment> => {
    const response = await apiClient.put<AdvancePayment>(`/api/advance-payments/${id}`, payload);
    return response.data;
  },

  delete: async (id: number): Promise<MessageResponse> => {
    const response = await apiClient.delete<MessageResponse>(`/api/advance-payments/${id}`);
    return response.data;
  },
};
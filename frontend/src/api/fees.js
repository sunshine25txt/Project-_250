import api from './index';

export const listFeeInvoices = async (signal) => (await api.get('/fees', { signal })).data;
export const issueFeeInvoice = async (invoice) => (await api.post('/fees', invoice)).data;
export const submitFeeTransfer = async (id, reference) => (await api.post(`/fees/${id}/payment`, { reference })).data;
export const reviewFeeTransfer = async (id, payment, status, note = '') =>
  (await api.put(`/fees/${id}/review`, { payment_id: payment, status, note })).data;
export const listFeeSchedules = async (signal) => (await api.get('/fee-schedules', { signal })).data;
export const createFeeSchedule = async (schedule) => (await api.post('/fee-schedules', schedule)).data;
export const generateFeeInvoices = async (id) => (await api.post(`/fee-schedules/${id}/generate`)).data;

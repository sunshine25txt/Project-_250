import api from './client';

export const getStatsApi = async () => {
  const response = await api.get('/stats');
  return response.data;
};

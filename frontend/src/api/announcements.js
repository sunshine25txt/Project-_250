import api from './client';

export const getAnnouncementsApi = async (limit = 10) => {
  const response = await api.get('/announcements', { params: { limit } });
  return response.data;
};

export const createAnnouncementApi = async (data) => {
  const response = await api.post('/announcements', data);
  return response.data;
};

export const deleteAnnouncementApi = async (id) => {
  const response = await api.delete(`/announcements/${id}`);
  return response.data;
};

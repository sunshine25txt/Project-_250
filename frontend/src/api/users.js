import api from './client';

export const getUsersApi = async (role = '') => {
  const params = role ? { role } : {};
  const response = await api.get('/users', { params });
  return response.data;
};

export const getUserByIdApi = async (id) => {
  const response = await api.get(`/users/${id}`);
  return response.data;
};

export const createUserApi = async (userData) => {
  const response = await api.post('/users', userData);
  return response.data;
};

export const deleteUserApi = async (id) => {
  const response = await api.delete(`/users/${id}`);
  return response.data;
};

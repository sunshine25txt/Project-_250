import api from './client';

export const getGradesApi = async (params = {}) => {
  const response = await api.get('/grades', { params });
  return response.data;
};

export const recordGradeApi = async (gradeData) => {
  const response = await api.post('/grades', gradeData);
  return response.data;
};

export const deleteGradeApi = async (id) => {
  const response = await api.delete(`/grades/${id}`);
  return response.data;
};

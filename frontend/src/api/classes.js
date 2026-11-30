import api from './client';

export const getClassesApi = async (params = {}) => {
  const response = await api.get('/classes', { params });
  return response.data;
};

export const getClassDetailsApi = async (id) => {
  const response = await api.get(`/classes/${id}`);
  return response.data;
};

export const createClassApi = async (classData) => {
  const response = await api.post('/classes', classData);
  return response.data;
};

export const deleteClassApi = async (id) => {
  const response = await api.delete(`/classes/${id}`);
  return response.data;
};

export const enrollStudentApi = async (classId, studentId) => {
  const response = await api.post(`/classes/${classId}/enroll`, { student_id: studentId });
  return response.data;
};

export const removeStudentApi = async (classId, studentId) => {
  const response = await api.delete(`/classes/${classId}/students/${studentId}`);
  return response.data;
};

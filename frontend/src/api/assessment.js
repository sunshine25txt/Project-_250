import api from './index';

export const listExams = async (params = {}, signal) => (await api.get('/exams', { params, signal })).data;
export const getExam = async (id, signal) => (await api.get(`/exams/${id}`, { signal })).data;
export const createExam = async (exam) => (await api.post('/exams', exam)).data;
export const saveExamMarks = async (id, marks) => (await api.put(`/exams/${id}/marks`, { marks })).data;
export const changeExamWorkflow = async (id, action) => (await api.post(`/exams/${id}/workflow`, { action })).data;
export const listLegacyGrades = async (classID, signal) =>
  (await api.get('/grades', { signal, params: { class_id: classID || undefined, legacy_only: true } })).data;

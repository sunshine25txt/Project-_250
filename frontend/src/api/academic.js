import api from './index';

export const getAcademicYears = async (signal) => (await api.get('/academic/years', { signal })).data;
export const getAcademicPeriods = async (signal) => (await api.get('/academic/periods', { signal })).data;
export const createAcademicYear = async (data) => (await api.post('/academic/years', data)).data;
export const createAcademicPeriod = async (data) => (await api.post('/academic/periods', data)).data;
export const transitionAcademicPeriod = (id, status) => api.post(`/academic/periods/${id}/transition`, { status });
export const moveStudents = (data) => api.post('/academic/enrollments', data);
export const loadPromotionCandidates = async (id, signal) =>
  (await api.get(`/classes/${id}/promotion-candidates`, { signal })).data;
export const updateClass = (id, data) => api.put(`/classes/${id}`, data);
export const getClassSubjects = async (id, signal) => (await api.get(`/classes/${id}/subjects`, { signal })).data;
export const setClassSubjects = (id, ids) => api.put(`/classes/${id}/subjects`, { subject_ids: ids });
export const getStudentEnrollments = async (id, signal) => (await api.get(`/students/${id}/enrollments`, { signal })).data;
export const loadAttendanceRoster = async (id, date, signal) =>
  (await api.get('/attendance', { signal, params: { class_id: id, date } })).data;
export const getAuditEvents = async (beforeId) => (await api.get('/audit', { params: { before_id: beforeId } })).data;

export const academicGroups = ['General', 'Science', 'Business Studies', 'Humanities'];
export const localDate = (date = new Date()) => [
  date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0'),
].join('-');

export function requestError(error, fallback) {
  return error.response?.data?.error || fallback;
}

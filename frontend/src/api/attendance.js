import api from './client';

export const getClassAttendanceApi = async (classId, date) => {
  const params = { class_id: classId };
  if (date) params.date = date;
  const response = await api.get('/attendance', { params });
  return response.data;
};

export const saveAttendanceApi = async (classId, date, records) => {
  const response = await api.post('/attendance', {
    class_id: parseInt(classId, 10),
    date,
    records,
  });
  return response.data;
};

export const getMyAttendanceApi = async () => {
  const response = await api.get('/attendance/my');
  return response.data;
};

export const getStudentAttendanceApi = async (studentId) => {
  const response = await api.get('/attendance/student', {
    params: { student_id: studentId },
  });
  return response.data;
};

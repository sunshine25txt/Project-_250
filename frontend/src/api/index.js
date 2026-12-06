import axios from 'axios';

const settings = {
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
};

export const api = axios.create(settings);
const sessionApi = axios.create(settings);
const sessionRequest = { headers: { 'X-Session-Request': '1' } };
const sessionChanged = new Error('The account for this browser session has changed');
let accessToken;
let sessionUserID;
let refreshInFlight;

function saveSession(data) {
  accessToken = data?.token || null;
  sessionUserID = data?.user?.id || null;
  return data;
}

function serializeSession(action) {
  return navigator.locks?.request
    ? navigator.locks.request('school-session', action)
    : action();
}

export function refreshSession() {
  if (!refreshInFlight) {
    refreshInFlight = serializeSession(async () => {
      const { data } = await sessionApi.post('/auth/refresh', null, sessionRequest);
      if (sessionUserID && sessionUserID !== data.user.id) throw sessionChanged;
      return saveSession(data);
    }).finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
    config.sessionToken = accessToken;
    config.sessionUserID = sessionUserID;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    if (error.response?.status !== 401 || !config?.sessionToken || config.sessionRetried || !accessToken || config.sessionUserID !== sessionUserID) {
      throw error;
    }
    config.sessionRetried = true;
    try {
      if (config.sessionToken === accessToken) await refreshSession();
    } catch (refreshError) {
      if (refreshError.response?.status === 401 || refreshError === sessionChanged) {
        saveSession(null);
        window.dispatchEvent(new Event('school:session-ended'));
      }
      throw refreshError;
    }
    if (config.sessionUserID !== sessionUserID) throw sessionChanged;
    return api(config);
  }
);

async function submitSignIn(url, payload) {
  return serializeSession(async () => {
    const { data } = await sessionApi.post(url, payload);
    return data.token ? saveSession(data) : data;
  });
}

export const loginApi = (email, password) => submitSignIn('/auth/login', { email, password });
export const registerApi = (userData) => submitSignIn('/auth/register', userData);
export const googleLoginApi = (idToken, extra = {}) => submitSignIn('/auth/google', { id_token: idToken, ...extra });

export function logoutApi() {
  return serializeSession(async () => {
    await sessionApi.post('/auth/logout', null, sessionRequest);
    saveSession(null);
  });
}

export const getMeApi = async () => {
  const response = await api.get('/auth/me');
  return response.data;
};

export const updateProfileApi = async (name, avatarUrl) => {
  const response = await api.put('/auth/me', { name, avatar_url: avatarUrl || '' });
  return response.data;
};

export const forgotPasswordApi = async (email) => {
  const response = await sessionApi.post('/auth/forgot-password', { email });
  return response.data;
};

export const resetPasswordApi = async (email, otp, newPassword) => {
  const response = await sessionApi.post('/auth/reset-password', { email, otp, new_password: newPassword });
  return response.data;
};

// Users
export const getUsersApi = async (role = '', filters = {}) => {
  const params = role ? { ...filters, role } : filters;
  const response = await api.get('/users', { params });
  return response.data;
};

export const createUserApi = async (userData) => {
  const response = await api.post('/users', userData);
  return response.data;
};

export const updateUserApi = async (id, userData) => {
  const response = await api.put(`/users/${id}`, userData);
  return response.data;
};

export const deleteUserApi = async (id) => {
  const response = await api.delete(`/users/${id}`);
  return response.data;
};

// Classes & Enrollments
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

export const assignClassTeacherApi = async (classId, teacherId) => {
  const response = await api.put(`/classes/${classId}/teacher`, {
    teacher_id: teacherId ? Number(teacherId) : null,
  });
  return response.data;
};

export const removeStudentApi = async (classId, studentId) => {
  const response = await api.delete(`/classes/${classId}/students/${studentId}`);
  return response.data;
};

// Attendance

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

// Grades
export const getGradesApi = async (params = {}) => {
  const response = await api.get('/grades', { params });
  return response.data;
};

// Semester curriculum
export const getSemestersApi = async () => (await api.get('/semesters')).data;
export const getCurriculumCoursesApi = async (semesterId = 0) =>
  (await api.get('/courses', { params: semesterId ? { semester_id: semesterId } : {} })).data;
export const saveCurriculumCourseApi = async (course) =>
  (await api.request({ method: course.id ? 'put' : 'post', url: course.id ? `/courses/${course.id}` : '/courses', data: course })).data;
export const deleteCurriculumCourseApi = async (id) => (await api.delete(`/courses/${id}`)).data;
export const getMySemesterApi = async () => (await api.get('/my/semester')).data;

export default api;

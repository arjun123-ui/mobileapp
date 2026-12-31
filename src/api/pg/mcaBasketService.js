import apiClient, { API_ROOT_URL } from '../client';

const getPgMcaBaseUrl = () => {
  const defaultBase = String(apiClient?.defaults?.baseURL || API_ROOT_URL).replace(/\/+$/, '');
  const apiRoot = defaultBase.replace(/\/api\/v1$/, '');
  return `${apiRoot}/api/pg/mca`;
};

const withPgMcaBase = (config = {}) => ({
  ...config,
  baseURL: getPgMcaBaseUrl(),
});

export const mcaBasketService = {
  getSchemes: async (params = {}) => {
    const res = await apiClient.get('/schemes/', withPgMcaBase({ params }));
    return res.data;
  },

  saveScheme: async (payload) => {
    const res = await apiClient.post('/schemes/', payload, withPgMcaBase());
    return res.data;
  },

  getAllocations: async (params = {}) => {
    const res = await apiClient.get('/allocations/', withPgMcaBase({ params }));
    return res.data;
  },

  saveAllocations: async (payload) => {
    const res = await apiClient.post('/allocations/', payload, withPgMcaBase());
    return res.data;
  },

  getSubjectMarks: async (params = {}) => {
    const res = await apiClient.get('/marks/', withPgMcaBase({ params }));
    return res.data;
  },

  saveSubjectMarks: async (payload) => {
    const res = await apiClient.post('/marks/', payload, withPgMcaBase());
    return res.data;
  },

  getSemesterResults: async (studentId = null, semester = null, params = {}) => {
    if (studentId && semester) {
      const encodedId = encodeURIComponent(String(studentId));
      const encodedSem = encodeURIComponent(String(semester));
      const res = await apiClient.get(
        `/results/${encodedId}/${encodedSem}/`,
        withPgMcaBase({ params })
      );
      return res.data;
    }
    const query = { ...params };
    if (studentId) query.student_id = studentId;
    if (semester) query.semester = semester;
    const res = await apiClient.get('/results/', withPgMcaBase({ params: query }));
    return res.data;
  },

  getProgressStudents: async (params = {}) => {
    const res = await apiClient.get('/progress-students/', withPgMcaBase({ params }));
    return res.data;
  },

  getRegistrationOptions: async (params = {}) => {
    const res = await apiClient.get('/registration-options/', withPgMcaBase({ params }));
    return res.data;
  },

  registerCourses: async (payload) => {
    const res = await apiClient.post('/register/', payload, withPgMcaBase());
    return res.data;
  },

  getProgressReport: async (studentId = null, params = {}) => {
    const path = studentId
      ? `/progress-report/${encodeURIComponent(String(studentId))}/`
      : '/progress-report/';
    const res = await apiClient.get(path, withPgMcaBase({ params }));
    return res.data;
  },

  getSubjectRoster: async (params = {}) => {
    const res = await apiClient.get('/roster/', withPgMcaBase({ params }));
    return res.data;
  },

  getAssessments: async (params = {}) => {
    const res = await apiClient.get('/assessments/', withPgMcaBase({ params }));
    return res.data;
  },

  saveAssessments: async (payload = {}) => {
    const res = await apiClient.post('/assessments/', payload, withPgMcaBase());
    return res.data;
  },

  clearAssessments: async (params = {}) => {
    const res = await apiClient.delete('/assessments/', withPgMcaBase({ params }));
    return res.data;
  },

  getTimetable: async (params = {}) => {
    const res = await apiClient.get('/timetable/', withPgMcaBase({ params }));
    return res.data;
  },

  saveTimetableSlot: async (payload = {}) => {
    const res = await apiClient.post('/timetable/', payload, withPgMcaBase());
    return res.data;
  },

  deleteTimetableSlot: async (params = {}) => {
    const res = await apiClient.delete('/timetable/', withPgMcaBase({ params }));
    return res.data;
  },
};

export default mcaBasketService;

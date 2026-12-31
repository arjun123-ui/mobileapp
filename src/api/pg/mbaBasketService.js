import apiClient, { API_ROOT_URL } from '../client';

const getPgMbaBaseUrl = () => {
  const defaultBase = String(apiClient?.defaults?.baseURL || API_ROOT_URL).replace(/\/+$/, '');
  const apiRoot = defaultBase.replace(/\/api\/v1$/, '');
  return `${apiRoot}/api/pg/mba`;
};

const withPgMbaBase = (config = {}) => ({
  ...config,
  baseURL: getPgMbaBaseUrl(),
});

export const mbaBasketService = {
  getSchemes: async (params = {}) => {
    const res = await apiClient.get('/schemes/', withPgMbaBase({ params }));
    return res.data;
  },

  saveScheme: async (payload) => {
    const res = await apiClient.post('/schemes/', payload, withPgMbaBase());
    return res.data;
  },

  updateSchemeTracks: async (schemeId, payload) => {
    const res = await apiClient.put(`/schemes/${schemeId}/tracks/`, payload, withPgMbaBase());
    return res.data;
  },

  getSelectionOptions: async (params = {}) => {
    const res = await apiClient.get('/selection-options/', withPgMbaBase({ params }));
    return res.data;
  },

  submitSelection: async (payload) => {
    const res = await apiClient.post('/selection/', payload, withPgMbaBase());
    return res.data;
  },

  getAllocations: async (params = {}) => {
    const res = await apiClient.get('/allocations/', withPgMbaBase({ params }));
    return res.data;
  },

  saveAllocations: async (payload) => {
    const res = await apiClient.post('/allocations/', payload, withPgMbaBase());
    return res.data;
  },

  getTrackRoster: async (params = {}) => {
    const res = await apiClient.get('/track-roster/', withPgMbaBase({ params }));
    return res.data;
  },

  getSubjectMarks: async (params = {}) => {
    const res = await apiClient.get('/marks/', withPgMbaBase({ params }));
    return res.data;
  },

  saveSubjectMarks: async (payload) => {
    const res = await apiClient.post('/marks/', payload, withPgMbaBase());
    return res.data;
  },

  getS4ProjectClearance: async (params = {}) => {
    const res = await apiClient.get('/s4-project-clearance/', withPgMbaBase({ params }));
    return res.data;
  },

  clearS4Project: async (payload) => {
    const res = await apiClient.post('/s4-project-clearance/', payload, withPgMbaBase());
    return res.data;
  },

  getMarksSheet: async (params = {}) => {
    const res = await apiClient.get('/marks-sheet/', withPgMbaBase({ params }));
    return res.data;
  },

  getProgressStudents: async (params = {}) => {
    const res = await apiClient.get('/progress-students/', withPgMbaBase({ params }));
    return res.data;
  },

  getTeacherClasses: async (params = {}) => {
    const res = await apiClient.get('/teacher-classes/', withPgMbaBase({ params }));
    return res.data;
  },

  getTimetable: async (params = {}) => {
    const res = await apiClient.get('/timetable/', withPgMbaBase({ params }));
    return res.data;
  },

  saveTimetableSlot: async (payload = {}) => {
    const res = await apiClient.post('/timetable/', payload, withPgMbaBase());
    return res.data;
  },

  deleteTimetableSlot: async (params = {}) => {
    const res = await apiClient.delete('/timetable/', withPgMbaBase({ params }));
    return res.data;
  },
};

export default mbaBasketService;

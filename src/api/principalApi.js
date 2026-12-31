import principalService from './principalService';

export const principalApi = {
  getDashboardSummary: (params = {}) => principalService.getDashboardSummary(params),
  getPendingApprovals: (params = {}) => principalService.getPendingApprovals(params),
  reviewApproval: (id, action, payload = {}) =>
    principalService.reviewApproval(id, action, payload),
  getTodayTimetable: (params = {}) => principalService.getTodayTimetable(params),
  getNotices: (params = {}) => principalService.getNotices(params),
};

export default principalApi;

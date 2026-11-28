import { apiRequest } from './client.ts';
import type {
  ReportHourlyResponse,
  ReportKegLoss,
  ReportSummary,
  ReportTopItemsResponse,
  ReportVoidsResponse
} from '../types/index.ts';

export const reportsApi = {
  today: () => apiRequest<ReportSummary>('/reports/today'),
  kegLoss: (query: string) => apiRequest<ReportKegLoss>(`/reports/keg-loss${query}`),
  voids: (query: string) => apiRequest<ReportVoidsResponse>(`/reports/voids${query}`),
  topItems: (query: string) => apiRequest<ReportTopItemsResponse>(`/reports/top-items${query}`),
  hourly: (query: string) => apiRequest<ReportHourlyResponse>(`/reports/hourly${query}`)
};

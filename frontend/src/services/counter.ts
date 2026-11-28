import { apiRequest } from './client.ts';
import type { AvailableKeg, ShiftRecord, TapInfo } from '../types/index.ts';

export interface TapsResponse {
  taps: TapInfo[];
  inStockKegs: AvailableKeg[];
}

export interface ChangeKegResponse {
  tapId: number;
  emptiedKeg: { id: number; code: string; soldMl: number } | null;
  tappedKeg: { id: number; code: string; tappedAt: string };
}

export const counterApi = {
  getCurrentShift: () => apiRequest<ShiftRecord | null>('/shifts/current'),
  listShifts: () => apiRequest<ShiftRecord[]>('/shifts'),
  openShift: (openingCash: number) =>
    apiRequest<ShiftRecord>('/shifts/open', {
      method: 'POST',
      body: JSON.stringify({ openingCash })
    }),
  closeShift: (shiftId: number, countedCash: number) =>
    apiRequest<ShiftRecord>(`/shifts/${shiftId}/close`, {
      method: 'POST',
      body: JSON.stringify({ countedCash })
    }),
  getTaps: () => apiRequest<TapsResponse>('/taps'),
  changeTapKeg: (tapId: number, kegId: number, confirm = false) =>
    apiRequest<ChangeKegResponse>(`/taps/${tapId}/change-keg`, {
      method: 'POST',
      body: JSON.stringify({ kegId, ...(confirm ? { confirm: true } : {}) })
    })
};

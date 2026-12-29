import { apiFetch } from '@/lib/api/client';
import type { SiteWithWarehouses, WarehouseItem } from '@/types/api';

export function fetchSites() {
  return apiFetch<SiteWithWarehouses[]>('/sites');
}

export function fetchSiteWarehouses(siteId: string) {
  return apiFetch<WarehouseItem[]>(`/sites/${encodeURIComponent(siteId)}/warehouses`);
}

export function unblockWarehouseDispatch(warehouseId: string) {
  return apiFetch<WarehouseItem>(`/warehouses/${encodeURIComponent(warehouseId)}/unblock-dispatch`, {
    method: 'PATCH',
  });
}

import { apiFetch, buildQuery } from '@/lib/api/client';
import type {
  DashboardKpisResponse,
  ProcurementDrilldownResponse,
  SalesDrilldownResponse,
  ShrinkageDrilldownResponse,
} from '@/types/api';

export function fetchDashboardKpis(siteId?: string | null) {
  return apiFetch<DashboardKpisResponse>(
    `/dashboard/kpis${buildQuery({ site_id: siteId && siteId !== 'GLOBAL' ? siteId : undefined })}`,
  );
}

export function fetchSalesDrilldown(siteId?: string | null) {
  return apiFetch<SalesDrilldownResponse>(
    `/dashboard/drilldown/sales${buildQuery({ site_id: siteId && siteId !== 'GLOBAL' ? siteId : undefined })}`,
  );
}

export function fetchShrinkageDrilldown(siteId?: string | null) {
  return apiFetch<ShrinkageDrilldownResponse>(
    `/dashboard/drilldown/shrinkage${buildQuery({ site_id: siteId && siteId !== 'GLOBAL' ? siteId : undefined })}`,
  );
}

export function fetchProcurementDrilldown(siteId?: string | null) {
  return apiFetch<ProcurementDrilldownResponse>(
    `/dashboard/drilldown/procurement${buildQuery({ site_id: siteId && siteId !== 'GLOBAL' ? siteId : undefined })}`,
  );
}

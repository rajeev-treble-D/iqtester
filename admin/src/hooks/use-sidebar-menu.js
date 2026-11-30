import { useMemo } from 'react';
import { buildSidebarMenu } from '@/config/layout-1.config';
import { useGetOverviewQuery } from '@/features/content/contentApi';

/** The sidebar's entries, which the breadcrumbs and page titles read as well. */
export function useSidebarMenu() {
  const { data } = useGetOverviewQuery();
  return useMemo(() => buildSidebarMenu(data), [data]);
}

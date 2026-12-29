export const APP_CONFIG = {
  apiUrl: (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1').replace(/\/$/, ''),
  wsUrl: (process.env.NEXT_PUBLIC_WS_URL ?? 'http://localhost:4000').replace(/\/$/, ''),
  metabaseUrl: (process.env.NEXT_PUBLIC_METABASE_URL ?? 'http://localhost:3001').replace(/\/$/, ''),
  grafanaUrl: (process.env.NEXT_PUBLIC_GRAFANA_URL ?? 'http://localhost:3002').replace(/\/$/, ''),
  enableDemoSwitcher: process.env.NEXT_PUBLIC_ENABLE_DEMO_SWITCHER === 'true',
} as const;

export const MQTT_ROOT_PREFIX = 'aureakakao';

export const MQTT_QOS = {
  STATUS: 0,
  CLIMATE: 1,
  DOOR: 1,
  STOCK: 1,
  CMD: 1,
  BIOMETRIC: 2,
} as const;

export const SITE_TO_TOPIC_SLUG = {
  'SEDE-MCH': 'mch',
  'SEDE-GYE': 'gye',
  'SEDE-UIO': 'uio',
} as const;

export type SiteId = keyof typeof SITE_TO_TOPIC_SLUG;
export type SiteTopicSlug = (typeof SITE_TO_TOPIC_SLUG)[SiteId];
export type DeviceCategory = 'biometric' | 'climate' | 'door' | 'stock';
export type TopicChannel = 'telemetry' | 'event' | 'status' | 'cmd';

export const MQTT_TOPIC_PATTERNS = {
  ANY_STATUS: `${MQTT_ROOT_PREFIX}/+/+/+/status`,
  ANY_TELEMETRY: `${MQTT_ROOT_PREFIX}/+/+/+/telemetry`,
  ANY_EVENT: `${MQTT_ROOT_PREFIX}/+/+/+/event`,
  ANY_CMD: `${MQTT_ROOT_PREFIX}/+/+/+/cmd`,
  BIOMETRIC_EVENT_REGEX: /^aureakakao\/(mch|gye|uio)\/biometric\/([a-z0-9-]+)\/event$/,
  CLIMATE_TELEMETRY_REGEX: /^aureakakao\/(mch|gye|uio)\/climate\/([a-z0-9-]+)\/telemetry$/,
  DOOR_STOCK_EVENT_REGEX: /^aureakakao\/(mch|gye|uio)\/(door|stock)\/([a-z0-9-]+)\/event$/,
  STATUS_REGEX: /^aureakakao\/(mch|gye|uio)\/(biometric|climate|door|stock)\/([a-z0-9-]+)\/status$/,
  CMD_REGEX: /^aureakakao\/(mch|gye|uio)\/(biometric|climate|door|stock)\/([a-z0-9-]+)\/cmd$/,
} as const;

export function buildMqttTopic(
  siteSlug: SiteTopicSlug,
  category: DeviceCategory,
  deviceId: string,
  channel: TopicChannel,
): string {
  return `${MQTT_ROOT_PREFIX}/${siteSlug}/${category}/${deviceId}/${channel}`;
}

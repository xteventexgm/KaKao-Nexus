import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL_OVERRIDE_KEY = 'kakao.api_url_override';
const ACK_ALERTS_KEY = 'kakao.acknowledged_alerts';

export async function getApiUrlOverride(): Promise<string | null> {
  const val = await AsyncStorage.getItem(API_URL_OVERRIDE_KEY);
  return val && val.trim().length > 0 ? val.trim() : null;
}

export async function setApiUrlOverride(url: string | null): Promise<void> {
  if (!url || url.trim().length === 0) {
    await AsyncStorage.removeItem(API_URL_OVERRIDE_KEY);
    return;
  }
  await AsyncStorage.setItem(API_URL_OVERRIDE_KEY, url.trim().replace(/\/+$/, ''));
}

export async function getAcknowledgedAlertIds(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(ACK_ALERTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export async function saveAcknowledgedAlertIds(ids: string[]): Promise<void> {
  const unique = Array.from(new Set(ids)).slice(-300);
  await AsyncStorage.setItem(ACK_ALERTS_KEY, JSON.stringify(unique));
}

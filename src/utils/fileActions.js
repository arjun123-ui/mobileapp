import { Alert, Linking } from 'react-native';
import { API_ROOT_URL, BASE_URL } from '../api/client';

export function resolveFileUrl(url = '') {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;
  if (raw.startsWith('/api/')) return `${API_ROOT_URL}${raw}`;
  if (raw.startsWith('/')) return `${BASE_URL}${raw}`;
  return `${BASE_URL}/${raw}`;
}

export async function openExternalUrl(url, fallbackTitle = 'Document Link') {
  const resolved = resolveFileUrl(url);
  if (!resolved) {
    Alert.alert(fallbackTitle, 'No file URL available.');
    return false;
  }
  try {
    const supported = await Linking.canOpenURL(resolved);
    if (supported) {
      await Linking.openURL(resolved);
      return true;
    }
  } catch {
    // Fallback to informative alert
  }
  Alert.alert(fallbackTitle, resolved);
  return false;
}

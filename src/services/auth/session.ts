import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const SESSION_KEY = 'tiafrica_session';
const TOKEN_KEY = 'tiafrica_auth_token';

export type SessionUser = { email: string; name: string; role: 'Administrateur' | 'Manager IT' | 'Technicien' };

export function canManageLogisticsRequests(role: SessionUser['role'] | null | undefined) {
  return role === 'Administrateur' || role === 'Manager IT';
}

function getBrowserStorage() {
  if (typeof localStorage === 'undefined') {
    throw new Error('Le stockage local du navigateur est indisponible.');
  }
  return localStorage;
}

export async function saveSession(user: SessionUser) {
  const token = `tiafrica-local-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const serialized = JSON.stringify(user);
  if (Platform.OS === 'web') {
    getBrowserStorage().setItem(SESSION_KEY, serialized);
    getBrowserStorage().setItem(TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(SESSION_KEY, serialized);
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function loadDemoSession() {
  if (Platform.OS === 'web') {
    return getBrowserStorage().getItem(SESSION_KEY);
  }
  return SecureStore.getItemAsync(SESSION_KEY);
}

export async function loadSessionUser(): Promise<SessionUser | null> {
  const value = await loadDemoSession();
  if (!value) return null;
  try {
    return JSON.parse(value) as SessionUser;
  } catch {
    return { email: value, name: 'Utilisateur local', role: 'Technicien' };
  }
}

export async function clearDemoSession() {
  if (Platform.OS === 'web') {
    getBrowserStorage().removeItem(SESSION_KEY);
    getBrowserStorage().removeItem(TOKEN_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(SESSION_KEY);
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

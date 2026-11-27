// Wrapper pour les modules natifs avec fallback pour le web
import { Platform } from 'react-native';

// Interface pour les modules avec fallback
export interface NativeModuleWrapper<T> {
  native: T | null;
  webFallback: T | null;
  isAvailable: boolean;
}

// Fonction pour créer un wrapper de module
export function createModuleWrapper<T>(
  nativeModule: T | null,
  webFallback: T | null = null
): NativeModuleWrapper<T> {
  const isWeb = Platform.OS === 'web';
  
  return {
    native: nativeModule,
    webFallback,
    isAvailable: !isWeb || webFallback !== null,
  };
}

// Fonction pour obtenir le module approprié
export function getPlatformModule<T>(wrapper: NativeModuleWrapper<T>): T | null {
  if (Platform.OS === 'web') {
    return wrapper.webFallback;
  }
  return wrapper.native;
}

// Messages d'erreur par plateforme
export const platformErrors = {
  webUnavailable: 'Cette fonctionnalité n\'est pas disponible sur le web.',
  moduleNotLoaded: 'Le module n\'a pas pu être chargé.',
  permissionRequired: 'Autorisation requise pour cette fonctionnalité.',
};

// Fonction utilitaire pour gérer les erreurs de plateforme
export function handlePlatformError(moduleName: string, action: string): string {
  if (Platform.OS === 'web') {
    return `${action} n'est pas disponible sur le web.`;
  }
  return `Impossible d'accéder à ${moduleName} pour ${action}.`;
}
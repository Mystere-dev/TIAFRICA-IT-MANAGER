// Configuration par plateforme
import { Platform } from 'react-native';

export const isWeb = Platform.OS === 'web';
export const isIOS = Platform.OS === 'ios';
export const isAndroid = Platform.OS === 'android';

// Modules disponibles par plateforme
export const platformModules = {
  // Modules disponibles sur toutes les plateformes
  sqlite: true,
  secureStore: true,
  fileSystem: true,
  
  // Modules disponibles uniquement sur mobile
  contacts: !isWeb,
  camera: !isWeb,
  location: !isWeb,
  audio: !isWeb,
  notifications: !isWeb,
  network: !isWeb,
  device: !isWeb,
  
  // Modules spécifiques
  linking: true, // Disponible partout mais avec implémentations différentes
  sharing: !isWeb,
  print: !isWeb,
};

// Fonction pour vérifier si un module est disponible
export function isModuleAvailable(moduleName: keyof typeof platformModules): boolean {
  return platformModules[moduleName];
}

// Fonction pour obtenir une implémentation safe d'un module
export function getSafeModule<T>(moduleName: string, nativeModule: T, webFallback?: T): T {
  if (isWeb && webFallback !== undefined) {
    return webFallback;
  }
  return nativeModule;
}

// Messages d'erreur par plateforme
export const platformMessages = {
  webOnly: 'Cette fonctionnalité est disponible uniquement sur l\'application mobile.',
  mobileOnly: 'Cette fonctionnalité nécessite l\'application mobile.',
  notAvailable: 'Fonctionnalité non disponible sur cette plateforme.',
};
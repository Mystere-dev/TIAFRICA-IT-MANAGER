// Script de configuration pour le projet TIAFRICA
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🔧 Configuration du projet TIAFRICA...');

// Créer le répertoire public s'il n'existe pas
const publicDir = path.join(__dirname, '..', 'public');
if (!fs.existsSync(publicDir)) {
  console.log('📁 Création du répertoire public...');
  fs.mkdirSync(publicDir, { recursive: true });
}

// Copier le fichier WASM pour expo-sqlite
const wasmSource = path.join(__dirname, '..', 'node_modules', 'expo-sqlite', 'web', 'wa-sqlite', 'wa-sqlite.wasm');
const wasmDest = path.join(publicDir, 'wa-sqlite.wasm');

if (fs.existsSync(wasmSource)) {
  console.log('📄 Copie du fichier WASM...');
  fs.copyFileSync(wasmSource, wasmDest);
  console.log('✅ Fichier WASM copié avec succès');
} else {
  console.warn('⚠️  Fichier WASM source introuvable:', wasmSource);
}

// Vérifier les dépendances
console.log('📦 Vérification des dépendances...');
try {
  const packageJson = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
  
  // Vérifier les dépendances critiques
  const criticalDeps = ['expo', 'expo-router', 'expo-sqlite', 'react', 'react-native'];
  const missingDeps = criticalDeps.filter(dep => !packageJson.dependencies[dep]);
  
  if (missingDeps.length > 0) {
    console.warn(`⚠️  Dépendances manquantes: ${missingDeps.join(', ')}`);
  } else {
    console.log('✅ Toutes les dépendances critiques sont présentes');
  }
} catch (error) {
  console.error('❌ Erreur lors de la vérification des dépendances:', error.message);
}

console.log('\n🚀 Configuration terminée !');
console.log('\n📋 Pour démarrer l\'application:');
console.log('   npm start          # Démarre le serveur de développement');
console.log('   npm run android    # Pour Android');
console.log('   npm run ios        # Pour iOS');
console.log('   npm run web        # Pour le web');
console.log('\n🔧 Pour résoudre les problèmes:');
console.log('   npm run clean      # Nettoie et réinstalle les dépendances');
console.log('   npm run doctor     # Vérifie la santé du projet');
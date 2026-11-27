// Script pour corriger le problème WASM avec expo-sqlite
const fs = require('fs');
const path = require('path');

console.log('🔧 Correction du problème WASM pour expo-sqlite...');

const sourceDir = path.join(__dirname, 'node_modules', 'expo-sqlite');
const buildDir = path.join(sourceDir, 'build');
const webDir = path.join(sourceDir, 'web');

// Vérifier si le répertoire web existe
if (!fs.existsSync(webDir)) {
  console.log('📁 Création du répertoire web...');
  fs.mkdirSync(webDir, { recursive: true });
}

// Chercher le fichier WASM dans le répertoire racine
let wasmFiles = [];
if (fs.existsSync(sourceDir)) {
  wasmFiles = fs.readdirSync(sourceDir).filter(file => file.endsWith('.wasm'));
}

// Si pas trouvé, chercher dans build
if (wasmFiles.length === 0 && fs.existsSync(buildDir)) {
  console.log('🔍 Recherche dans le répertoire build...');
  wasmFiles = fs.readdirSync(buildDir).filter(file => file.endsWith('.wasm'));
}
if (wasmFiles.length === 0) {
  console.error('❌ Aucun fichier WASM trouvé dans expo-sqlite');
  process.exit(1);
}

// Copier chaque fichier WASM
wasmFiles.forEach(wasmFile => {
  const sourcePath = path.join(sourceDir, wasmFile);
  const destPath = path.join(webDir, wasmFile);
  
  console.log(`📄 Copie de ${wasmFile}...`);
  fs.copyFileSync(sourcePath, destPath);
  
  // Créer aussi un lien dans le répertoire parent
  const parentDestPath = path.join(sourceDir, 'wa-sqlite', wasmFile);
  const parentDir = path.dirname(parentDestPath);
  
  if (!fs.existsSync(parentDir)) {
    fs.mkdirSync(parentDir, { recursive: true });
  }
  
  fs.copyFileSync(sourcePath, parentDestPath);
});

console.log('✅ Correction WASM terminée !');
console.log('💡 Redémarrez l\'application avec: npm start');
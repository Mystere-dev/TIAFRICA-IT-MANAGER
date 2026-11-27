// Script pour copier le fichier WASM dans le répertoire public
const fs = require('fs');
const path = require('path');

console.log('📋 Copie du fichier WASM pour expo-sqlite...');

const sourcePath = path.join(__dirname, 'node_modules', 'expo-sqlite', 'web', 'wa-sqlite', 'wa-sqlite.wasm');
const destDir = path.join(__dirname, 'public');
const destPath = path.join(destDir, 'wa-sqlite.wasm');

// Créer le répertoire public s'il n'existe pas
if (!fs.existsSync(destDir)) {
  console.log('📁 Création du répertoire public...');
  fs.mkdirSync(destDir, { recursive: true });
}

// Copier le fichier WASM
if (fs.existsSync(sourcePath)) {
  console.log(`📄 Copie de ${sourcePath} vers ${destPath}...`);
  fs.copyFileSync(sourcePath, destPath);
  console.log('✅ Fichier WASM copié avec succès !');
} else {
  console.error('❌ Fichier WASM source introuvable:', sourcePath);
  process.exit(1);
}
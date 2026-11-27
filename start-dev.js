#!/usr/bin/env node

/**
 * Script de démarrage simplifié
 */

console.log('🚀 Démarrage du projet TIAFRICA...');

const { spawn } = require('child_process');

// Démarrer Expo simplement
const expo = spawn('npx', ['expo', 'start', '--clear'], {
  stdio: 'inherit',
  shell: true
});

expo.on('error', (err) => {
  console.error('❌ Erreur:', err.message);
});

expo.on('close', (code) => {
  console.log(`📱 Expo arrêté (code: ${code})`);
});
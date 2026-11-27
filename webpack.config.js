// Configuration Webpack pour résoudre les problèmes WASM avec expo-sqlite
const createExpoWebpackConfigAsync = require('@expo/webpack-config');

module.exports = async function (env, argv) {
  const config = await createExpoWebpackConfigAsync(env, argv);
  
  // Résoudre le problème WASM pour expo-sqlite
  config.module.rules.push({
    test: /\.wasm$/,
    type: 'asset/resource',
    generator: {
      filename: 'static/js/[name].[contenthash:8].wasm'
    }
  });
  
  // Configurer les fallbacks pour Node.js modules
  config.resolve.fallback = {
    ...config.resolve.fallback,
    crypto: require.resolve('crypto-browserify'),
    stream: require.resolve('stream-browserify'),
    path: require.resolve('path-browserify'),
    fs: false,
    net: false,
    tls: false
  };
  
  // Ajouter les extensions pour les fichiers WASM
  config.resolve.extensions = [
    ...config.resolve.extensions,
    '.wasm'
  ];
  
  return config;
};
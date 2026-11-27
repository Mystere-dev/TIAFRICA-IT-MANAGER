// Configuration Metro simplifiée
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const enhanceMiddleware = config.server.enhanceMiddleware;

// Configuration pour les assets
config.resolver = {
  ...config.resolver,
  assetExts: [
    ...config.resolver.assetExts,
    'wasm',
    'db',
    'sqlite',
    'sqlite3'
  ],
  sourceExts: [...config.resolver.sourceExts, 'sql'],
};

config.server.enhanceMiddleware = (middleware, server) => {
  const enhancedMiddleware = enhanceMiddleware
    ? enhanceMiddleware(middleware, server)
    : middleware;

  return (req, res, next) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
    return enhancedMiddleware(req, res, next);
  };
};

module.exports = config;
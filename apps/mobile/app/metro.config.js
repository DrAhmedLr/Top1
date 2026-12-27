const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const repoRoot = path.resolve(projectRoot, '../../..');

const config = getDefaultConfig(projectRoot);
config.watchFolders = [repoRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(repoRoot, 'node_modules'),
];
// Prefer CommonJS / React Native entries on web to avoid ESM import.meta syntax errors in classic script bundles
config.resolver.unstable_conditionNames = ['browser', 'require', 'react-native'];

module.exports = config;

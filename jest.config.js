const fs = require('node:fs');

// Windows terminals (VS Code's included) may report a lowercase drive letter,
// which makes Jest load React twice. Run everything from the canonical path.
const rootDir = fs.realpathSync.native(__dirname);
process.chdir(rootDir);

/** @type {import('jest').Config} */
module.exports = {
  rootDir,
  preset: 'jest-expo/ios',
  // The first screen test compiles the whole app, which can take a while cold.
  testTimeout: 30_000,
  setupFiles: ['<rootDir>/jest.setup.js'],
  testMatch: ['<rootDir>/__tests__/**/*.test.{ts,tsx}'],
  moduleNameMapper: {
    // Jest would otherwise pick the ESM build offered to React Native.
    '^lucide-react-native$':
      '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
    '^@/assets/(.*)$': '<rootDir>/assets/$1',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
};

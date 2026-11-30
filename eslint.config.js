// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/*'],
  },
  {
    files: ['__tests__/**', 'jest.setup.js', 'jest.config.js'],
    languageOptions: {
      globals: { jest: 'readonly', __dirname: 'readonly' },
    },
    rules: {
      // `jest.mock` factories can't use imports.
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
]);

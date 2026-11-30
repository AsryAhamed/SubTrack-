/* Native modules that need stand-ins when tests run on Node. */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-reanimated', () => require('./__tests__/helpers/reanimatedStub'));
// Expo Router's testing library re-mocks Reanimated through this path.
jest.mock('react-native-reanimated/mock', () => require('./__tests__/helpers/reanimatedStub'));

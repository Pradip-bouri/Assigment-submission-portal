export default {
  testEnvironment: 'node',
  transform: {},
  globalSetup: '<rootDir>/src/tests/globalSetup.js',
  globalTeardown: '<rootDir>/src/tests/globalTeardown.js',
  setupFilesAfterEnv: ['<rootDir>/src/tests/setup.js'],
  testMatch: ['**/src/tests/**/*.test.js'],
  collectCoverageFrom: ['src/**/*.js', '!src/tests/**', '!src/seeds/**', '!src/server.js'],
  coverageDirectory: 'coverage',
  testTimeout: 30000,
};

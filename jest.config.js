/** Jest config: pure-logic + database tests run in Node against sql.js (real SQLite). */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  transform: {
    '^.+\\.[jt]sx?$': 'babel-jest',
  },
  transformIgnorePatterns: ['node_modules/(?!(sql.js)/)'],
  testPathIgnorePatterns: ['/node_modules/', '/helpers/'],
};

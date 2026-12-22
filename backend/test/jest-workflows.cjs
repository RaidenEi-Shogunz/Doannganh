const base = require('../package.json').jest;
// Run the same HTTP workflows on TypeScript, so all tests use a single source map.
module.exports = {
  ...base,
  rootDir: '..',
  testRegex: '(/src/.*\\.spec\\.ts|/test/workflows\\.integration\\.js)$',
  moduleNameMapper: {
    '^\\.{1,2}/dist/(common|de-tai|users|analytics|tien-do|mon-hoc|config)/(.+)$': '<rootDir>/src/$1/$2',
    '^\\./dist/main$': '<rootDir>/src/main.ts',
  },
  collectCoverageFrom: ['src/**/*.(t|j)s'],
  coverageDirectory: 'coverage/integration',
  transform: { '^.+\\.ts$': 'ts-jest' },
  testTimeout: 120000,
};

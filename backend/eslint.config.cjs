const parser = require('@typescript-eslint/parser');
module.exports = [{
  files: ['src/**/*.ts', 'test/**/*.js', 'e2e_real_test.js'],
  languageOptions: { parser, ecmaVersion: 'latest' },
  rules: {
    'no-debugger':'error', 'no-dupe-keys':'error', 'no-duplicate-case':'error',
    'no-constant-binary-expression':'error', 'no-unreachable':'error',
    'no-unsafe-finally':'error', 'no-self-compare':'error', 'no-cond-assign':'error',
    'no-async-promise-executor':'error', 'no-promise-executor-return':'off',
    'no-eval':'error', 'no-implied-eval':'error', 'no-throw-literal':'error'
  }
}];

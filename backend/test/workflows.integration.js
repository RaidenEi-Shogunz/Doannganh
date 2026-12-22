const { runWorkflows } = require('../e2e_real_test');

// Separate opt-in suite because the PostgreSQL user needs CREATE DATABASE.
test('PostgreSQL · admission, studies, support, defense and graduation over HTTP', async () => {
  await runWorkflows();
});

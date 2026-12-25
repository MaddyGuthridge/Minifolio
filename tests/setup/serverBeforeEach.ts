import api from '#lib/endpoints/index.ts';
import path from 'node:path';
import { styleText } from 'node:util';
import { beforeEach, expect } from 'vitest';

// Before each test, clear the server data, then echo the test name
beforeEach(async () => {
  // https://stackoverflow.com/a/63625415/6335363
  const testName = expect.getState().currentTestName ?? 'Unknown test name';
  const testPath = expect.getState().testPath ?? 'Unknown test file';
  // Relative to tests directory
  const testFile = path.relative(path.join(process.cwd(), 'tests'), testPath);
  await api().debug.echo(
    `${styleText('yellow', '[Test case]')} ${styleText('grey', testFile)} ${styleText('cyan', testName)}`,
  );
  await api().debug.clear();
});

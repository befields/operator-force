// Shared Playwright test: every browser spec imports `test` from here (tests/base.ts), so an uncaught error on
// any page of the test (a thrown exception or an unhandled rejection) fails the test.
import { test as base, expect } from '@playwright/test';

export * from '@playwright/test';

export const test = base.extend<{ failOnPageErrors: void }>({
  failOnPageErrors: [async ({ context }, use) => {
    const errors: string[] = [];
    context.on('weberror', (e) => errors.push(String(e.error())));
    await use();
    expect(errors, 'uncaught errors on the page').toEqual([]);
  }, { auto: true }],
});

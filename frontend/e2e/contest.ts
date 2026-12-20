import { setTimeout as wait } from 'node:timers/promises';
import { test } from '@playwright/test';

/** The real server forbids starting during the last minute of the Kyiv calendar day. */
export async function waitForContestWindow() {
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Kyiv',
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const [hour, minute, second] = clock.format().split(':').map(Number);
  const remainingSeconds = 86_400 - (hour * 3600 + minute * 60 + second);
  if (remainingSeconds <= 90) {
    test.setTimeout(180_000);
    await wait((remainingSeconds + 1) * 1000);
  }
}

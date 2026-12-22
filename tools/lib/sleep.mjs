/* global setTimeout */
// Replaces Start-Sleep. Code that waits takes a `sleep` argument so tests can pass a fake.
export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

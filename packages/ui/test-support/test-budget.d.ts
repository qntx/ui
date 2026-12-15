declare module "../jest/test-budget.cjs" {
  export const TEST_TIMEOUT_MS: number;
  export const WAIT_TIMEOUT_MS: number;
  export function testWorkers(): number | undefined;
}

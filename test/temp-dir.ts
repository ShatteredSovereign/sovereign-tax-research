/**
 * Windows-safe temporary directory cleanup for tests that open corpus stores.
 */
import { rmSync } from 'node:fs';

const RM_RETRIES = 5;
const RM_RETRY_DELAY_MS = 50;

/** Delete a temp directory, retrying Windows EPERM while handles drain. */
export function removeTempDir(dir: string): void {
  rmSync(dir, {
    recursive: true,
    force: true,
    maxRetries: RM_RETRIES,
    retryDelay: RM_RETRY_DELAY_MS,
  });
}

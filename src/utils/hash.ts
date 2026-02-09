import { createHash } from 'crypto';

/**
 * Compute SHA256 hash of input string
 * @param input - String to hash
 * @returns Hex-encoded SHA256 hash
 */
export function sha256(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

/**
 * Generate a stable ID from multiple parts
 * @param parts - Strings to combine and hash
 * @returns Hex-encoded SHA256 hash of concatenated parts
 */
export function stableId(...parts: string[]): string {
  return sha256(parts.join('::'));
}

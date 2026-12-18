import path from 'path';
import fs from 'fs';

const STORAGE_BASE_DIR = path.resolve(process.cwd(), 'storage', 'grade-cards');

/**
 * Ensures storage directory exists and resolves a safe destination path
 * Strips directory traversal sequences (../../etc/passwd, ..\..\windows) cross-platform
 */
export function getSafeStoragePath(fileName: string): string {
  if (!fs.existsSync(STORAGE_BASE_DIR)) {
    fs.mkdirSync(STORAGE_BASE_DIR, { recursive: true });
  }

  // Normalize Windows backslashes to forward slashes before path.basename
  const normalized = (fileName || 'file.pdf').replace(/\\/g, '/');
  const baseNameOnly = path.basename(normalized);
  const sanitizedName = baseNameOnly.replace(/[^a-zA-Z0-9._-]/g, '_');
  const targetPath = path.join(STORAGE_BASE_DIR, sanitizedName);

  // Path Traversal Verification Guard
  const resolvedPath = path.resolve(targetPath);
  if (!resolvedPath.startsWith(STORAGE_BASE_DIR)) {
    throw new Error('Path traversal attempt blocked: Invalid destination path');
  }

  return resolvedPath;
}

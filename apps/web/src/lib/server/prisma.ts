import fs from 'fs';
import path from 'path';
// @ts-ignore - Prisma client types may not be generated in isolated Vercel web builds
import { PrismaClient } from '@prisma/client';

/**
 * Ensure monorepo root `.env` variables (DATABASE_URL, DIRECT_URL, ENCRYPTION_KEY)
 * are loaded even when Next.js runs with `cwd` inside `apps/web`.
 */
function ensureRootEnvLoaded() {
  if (process.env.DATABASE_URL && process.env.ENCRYPTION_KEY) return;

  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '..', '..', '.env'),
  ];

  for (const envPath of candidates) {
    if (!fs.existsSync(envPath)) continue;
    try {
      const content = fs.readFileSync(envPath, 'utf8');
      for (const line of content.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
        if (!match) continue;
        const key = match[1].trim();
        const value = match[2].trim().replace(/^["']|["']$/g, '');
        if (!process.env[key]) {
          process.env[key] = value;
        }
      }
      break;
    } catch {
      // Ignore unreadable env file candidates
    }
  }
}

ensureRootEnvLoaded();

const globalForPrisma = globalThis as unknown as {
  __synergyPrisma?: PrismaClient;
};

export const prisma: PrismaClient =
  globalForPrisma.__synergyPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__synergyPrisma = prisma;
}

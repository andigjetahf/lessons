import dotenv from 'dotenv';
dotenv.config();

// Siguron që variablat e detyrueshme mjedisore të jenë të konfiguruara në nisje.
function requireEnv(name: string): string {
  const val = process.env[name]?.trim();
  if (!val) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return val;
}

export const config = {
  port: parseInt(process.env.PORT || '5080', 10),
  nodeEnv: process.env.NODE_ENV || 'production',
  timezone: process.env.TZ || 'Europe/Tirane',
  jwtSharedSecret: requireEnv('JWT_SHARED_SECRET'),
  coreBackendUrl: (process.env.CORE_BACKEND_URL || 'http://192.168.200.13:5000').replace(/\/+$/, ''),
  lessonsInternalSecret: process.env.LESSONS_INTERNAL_SECRET?.trim() || '',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://192.168.200.12:3000,https://ctf.andigjeta.com')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
} as const;

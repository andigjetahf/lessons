import { PrismaClient } from '@prisma/client';

// Singleton PrismaClient për të shmangur hapjen e tepërt të lidhjeve ndaj lessons-db.
export const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

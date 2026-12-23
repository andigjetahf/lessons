import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { coreBackendClient } from '../services/core-backend-client';

export interface LessonsJwtPayload {
  id: string;
  username: string;
  email: string;
  displayName: string;
  role: 'ADMIN' | 'USER';
  isTester?: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: LessonsJwtPayload;
      liveProfile?: {
        role: 'ADMIN' | 'USER';
        level: string;
        team: 'RED' | 'PURPLE' | 'BLUE' | null;
        isTester: boolean;
      };
    }
  }
}

// Verifikon JWT të lëshuar nga CT 116 (auth-service) duke refuzuar token-at e ndërmjetëm `action`.
export const authenticate = (req: Request, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or malformed Authorization header' });
    return;
  }

  const token = authHeader.slice(7).trim();
  try {
    const payload = jwt.verify(token, config.jwtSharedSecret, {
      issuer: 'ctf-auth-vm1',
      algorithms: ['HS256'],
    }) as LessonsJwtPayload & { action?: string };

    if (
      !payload ||
      Boolean(payload.action) ||
      typeof payload.id !== 'string' ||
      !payload.id.trim() ||
      typeof payload.username !== 'string' ||
      !payload.username.trim() ||
      (payload.role !== 'ADMIN' && payload.role !== 'USER')
    ) {
      res.status(401).json({ error: 'Invalid token claims' });
      return;
    }

    req.user = payload;
    next();
  } catch (err) {
    res.status(401).json({
      error: err instanceof jwt.TokenExpiredError ? 'Token expired' : 'Invalid token',
    });
  }
};

// Fail-closed RBAC: konfirmon rolin ADMIN live tek PostgreSQL i core-backend.
export const requireAdmin = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  if (req.user.role !== 'ADMIN') {
    res.status(403).json({ error: 'Forbidden: Admin access required' });
    return;
  }
  if (!config.lessonsInternalSecret) {
    res.status(503).json({
      error: 'Admin verification unavailable: LESSONS_INTERNAL_SECRET is not configured',
    });
    return;
  }

  try {
    const users = await coreBackendClient.getUsersSnapshot(3000, true);
    const matched = users.find((u) => u.id === req.user!.id);
    if (!matched || matched.role !== 'ADMIN') {
      res.status(403).json({ error: 'Forbidden: Admin access required' });
      return;
    }
    req.user.role = 'ADMIN';
    req.liveProfile = {
      role: 'ADMIN',
      level: matched.level || 'Legendary',
      team: matched.team ?? null,
      isTester: Boolean(matched.isTester),
    };
    next();
  } catch (err: any) {
    console.error('[LessonsAuth] Fail-closed requireAdmin error:', err?.message || err);
    res.status(503).json({
      error: 'Admin verification unavailable: unable to confirm role with Core-Backend',
    });
  }
};

// Bllokon studentët e rregullt gjatë Maintenance Mode; lejon ADMIN dhe CTFTester.
export const requireNotInMaintenance = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const status = await coreBackendClient.getSystemStatus();
  if (!status.maintenanceEnabled) {
    next();
    return;
  }

  if (req.user?.id) {
    const users = await coreBackendClient.getUsersSnapshot(2500, true).catch(() => null);
    const matched = users?.find((u) => u.id === req.user!.id);
    if (matched && (matched.role === 'ADMIN' || matched.isTester)) {
      req.user.role = matched.role;
      req.user.isTester = Boolean(matched.isTester);
      req.liveProfile = {
        role: matched.role,
        level: matched.level || 'Easy',
        team: matched.team ?? null,
        isTester: Boolean(matched.isTester),
      };
      next();
      return;
    }
  }

  res.status(503).json({
    error:
      status.maintenanceMessage ||
      'Platforma është në Përditësim / Mirëmbajtje teknike. Vetëm Administratori dhe Testerët mund të hyjnë.',
    code: 'MAINTENANCE_MODE',
    maintenanceEnabled: true,
    maintenanceMessage: status.maintenanceMessage,
  });
};

// Lexon profilin live (level, team, role, isTester) për filtrimin e saktë të mësimeve.
export async function resolveLiveUserProfile(req: Request): Promise<{
  role: 'ADMIN' | 'USER';
  level: string;
  team: 'RED' | 'PURPLE' | 'BLUE' | null;
  isTester: boolean;
}> {
  if (req.liveProfile) {
    return req.liveProfile;
  }
  const user = req.user;
  if (!user) {
    return { role: 'USER', level: 'Easy', team: null, isTester: false };
  }
  try {
    const users = await coreBackendClient.getUsersSnapshot(2500, false);
    const matched = users.find((u) => u.id === user.id);
    if (matched) {
      const profile = {
        role: matched.role,
        level: matched.level || 'Easy',
        team: matched.team ?? null,
        isTester: Boolean(matched.isTester),
      };
      req.liveProfile = profile;
      return profile;
    }
  } catch {
    // Fail-safe për studentët e rregullt: nivel bazë Easy dhe pa privilegje ADMIN.
  }
  return {
    role: 'USER',
    level: 'Easy',
    team: null,
    isTester: Boolean(user.isTester),
  };
}

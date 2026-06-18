import { createClient } from 'redis';
import { Response, NextFunction } from 'express';
import { TenantRequest } from '../middleware/tenant';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

export const redisClient = createClient({
  url: REDIS_URL,
});

redisClient.on('error', (err) => console.error('Redis Client Error', err));

// Connect automatically
(async () => {
  try {
    if (!redisClient.isOpen) {
      await redisClient.connect();
      console.log('Connected to Redis');
    }
  } catch (err) {
    console.error('Failed to connect to Redis on startup:', err);
  }
})();

/**
 * Cache Middleware
 * @param duration Duration in seconds to cache the response
 */
export const cacheMiddleware = (duration: number) => {
  return async (req: TenantRequest, res: Response, next: NextFunction) => {
    // Only cache GET requests
    if (req.method !== 'GET') {
      return next();
    }

    if (!redisClient.isOpen) {
      // If redis is down, just proceed without caching
      return next();
    }

    const academyId = req.academyId || 'global';
    const key = `cache:${academyId}:${req.originalUrl}`;

    try {
      const cachedResponse = await redisClient.get(key);
      if (cachedResponse) {
        return res.json(JSON.parse(cachedResponse));
      }

      // Override res.json to intercept the response and cache it
      const originalJson = res.json.bind(res);
      res.json = ((body: any): Response => {
        // Only cache successful responses
        if (res.statusCode >= 200 && res.statusCode < 300) {
          redisClient.setEx(key, duration, JSON.stringify(body)).catch((err) => {
            console.error('Redis SetEx Error:', err);
          });
        }
        return originalJson(body);
      }) as any;

      next();
    } catch (err) {
      console.error('Redis Cache Middleware Error:', err);
      next();
    }
  };
};

/**
 * Clear cache for a specific academy and prefix
 * @param academyId The academy ID
 * @param prefix The prefix to clear (e.g., '/api/leads'). Pass '*' to clear all for the academy.
 */
export const clearCache = async (academyId: string, prefix: string) => {
  if (!redisClient.isOpen) return;
  
  try {
    const pattern = `cache:${academyId}:${prefix}*`;
    const keys = await redisClient.keys(pattern);
    if (keys.length > 0) {
      await redisClient.del(keys);
    }
  } catch (err) {
    console.error('Redis Clear Cache Error:', err);
  }
};

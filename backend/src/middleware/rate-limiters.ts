import rateLimit, { Store, Options, IncrementResponse } from 'express-rate-limit';
import { Redis } from '@upstash/redis';
import dotenv from 'dotenv';

dotenv.config();

// ── FAIL-SAFE REDIS CONFIGURATION ──
const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

/**
 * Custom Store for express-rate-limit using Upstash Redis (REST)
 * Must be defined globally to be used in createStore helper
 */
class UpstashStore implements Store {
  client: Redis;
  windowMs!: number;
  prefix: string;

  constructor(client: Redis, prefix: string = 'ratelimit') {
    this.client = client;
    this.prefix = prefix;
  }

  init(options: Options) {
    this.windowMs = options.windowMs;
  }

  async increment(key: string): Promise<IncrementResponse> {
    const fullKey = `${this.prefix}:${key}`;
    try {
      const results = await this.client
        .pipeline()
        .incr(fullKey)
        .expire(fullKey, Math.ceil(this.windowMs / 1000))
        .exec();

      const totalHits = results[0] as number;
      return {
        totalHits,
        resetTime: new Date(Date.now() + this.windowMs),
      };
    } catch (err) {
      console.warn('[RateLimiter] Redis increment failed, falling back to 0', err);
      return { totalHits: 0, resetTime: new Date() };
    }
  }

  async decrement(key: string): Promise<void> {
    try {
      await this.client.decr(`${this.prefix}:${key}`);
    } catch (err) {
      console.warn('[RateLimiter] Redis decrement failed', err);
    }
  }

  async resetKey(key: string): Promise<void> {
    try {
      await this.client.del(`${this.prefix}:${key}`);
    } catch (err) {
      console.warn('[RateLimiter] Redis reset failed', err);
    }
  }
}

// Helper to create a new store instance with a unique prefix to prevent clashing and "reuse" errors
const createStore = (prefix: string) => {
  if (redisUrl && redisToken) {
    try {
      const redis = new Redis({
        url: redisUrl,
        token: redisToken,
      });
      return new UpstashStore(redis, prefix);
    } catch (error) {
      console.error(`❌ Failed to initialize Upstash Redis store instance for ${prefix}:`, error);
    }
  }
  return undefined;
};

/**
 * Standard API rate limiter
 */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 2000, 
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('standard'),
  message: {
    error: 'Too many requests',
    message: 'Rate limit exceeded. Please try again in 15 minutes.'
  }
});

/**
 * Strict limiter for authentication endpoints
 */
export const authLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 30, 
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('auth'),
  message: {
    error: 'Brute force protection',
    message: 'Too many login attempts. Please try again in an hour.'
  }
});

/**
 * Limiter for heavy bulk operations (AI, Bulk Uploads)
 */
export const bulkLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 50, 
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('bulk'),
  message: {
    error: 'Bulk limit reached',
    message: 'You have reached the limit for bulk operations. Please wait an hour.'
  }
});

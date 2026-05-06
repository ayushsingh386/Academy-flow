/**
 * Minimal Structured Logging Utility
 * Follows a consistent [TIMESTAMP] [LEVEL] [MODULE] - [ACTION] {METADATA} format
 */

type LogLevel = 'INFO' | 'WARN' | 'ERROR';

export const logger = {
  log: (level: LogLevel, module: string, action: string, metadata: any = {}) => {
    const timestamp = new Date().toISOString();
    const metaStr = Object.keys(metadata).length > 0 ? `- ${JSON.stringify(metadata)}` : '';
    const logMethod = level === 'ERROR' ? 'error' : level === 'WARN' ? 'warn' : 'log';
    
    console[logMethod](`[${timestamp}] [${level}] [${module}] - ${action} ${metaStr}`);
  },

  info: (module: string, action: string, metadata: any = {}) => logger.log('INFO', module, action, metadata),
  warn: (module: string, action: string, metadata: any = {}) => logger.log('WARN', module, action, metadata),
  error: (module: string, action: string, metadata: any = {}) => logger.log('ERROR', module, action, metadata)
};

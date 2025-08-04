// Logger utility for consistent logging across the application

export type LogLevel = 'info' | 'warn' | 'error' | 'debug';

interface LogConfig {
  level: LogLevel;
  enableTimestamps: boolean;
  enablePrefixes: boolean;
}

const LOG_LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

class Logger {
  private config: LogConfig;

  constructor() {
    this.config = {
      level: (process.env.NODE_ENV === 'production' ? 'warn' : 'info') as LogLevel,
      enableTimestamps: true,
      enablePrefixes: true,
    };
  }

  private shouldLog(level: LogLevel): boolean {
    return LOG_LEVELS[level] >= LOG_LEVELS[this.config.level];
  }

  private formatMessage(prefix: string, message: string, data?: any): string {
    const parts: string[] = [];
    
    if (this.config.enableTimestamps) {
      parts.push(`[${new Date().toISOString()}]`);
    }
    
    if (this.config.enablePrefixes) {
      parts.push(`[${prefix}]`);
    }
    
    parts.push(message);
    
    return parts.join(' ');
  }

  private log(level: LogLevel, prefix: string, message: string, data?: any) {
    if (!this.shouldLog(level)) return;

    const formattedMessage = this.formatMessage(prefix, message);
    
    switch (level) {
      case 'debug':
        console.debug(formattedMessage, data || '');
        break;
      case 'info':
        console.log(formattedMessage, data || '');
        break;
      case 'warn':
        console.warn(formattedMessage, data || '');
        break;
      case 'error':
        console.error(formattedMessage, data || '');
        break;
    }
  }

  debug(prefix: string, message: string, data?: any) {
    this.log('debug', prefix, message, data);
  }

  info(prefix: string, message: string, data?: any) {
    this.log('info', prefix, message, data);
  }

  warn(prefix: string, message: string, data?: any) {
    this.log('warn', prefix, message, data);
  }

  error(prefix: string, message: string, data?: any) {
    this.log('error', prefix, message, data);
  }

  // Convenience methods for common patterns
  functionEntry(prefix: string, functionName: string, params?: any) {
    this.debug(prefix, `Entering ${functionName}`, params);
  }

  functionExit(prefix: string, functionName: string, result?: any) {
    this.debug(prefix, `Exiting ${functionName}`, result);
  }

  stateChange(prefix: string, stateName: string, oldValue: any, newValue: any) {
    this.info(prefix, `State change: ${stateName}`, { oldValue, newValue });
  }

  userAction(prefix: string, action: string, details?: any) {
    this.info(prefix, `User action: ${action}`, details);
  }

  apiRequest(prefix: string, method: string, url: string, data?: any) {
    this.info(prefix, `API ${method} ${url}`, data);
  }

  apiResponse(prefix: string, method: string, url: string, status: number, data?: any) {
    this.info(prefix, `API ${method} ${url} - ${status}`, data);
  }

  apiError(prefix: string, method: string, url: string, error: any) {
    this.error(prefix, `API ${method} ${url} failed`, error);
  }

  // Set log level dynamically
  setLevel(level: LogLevel) {
    this.config.level = level;
    this.info('Logger', `Log level set to: ${level}`);
  }

  // Enable/disable features
  setTimestamps(enabled: boolean) {
    this.config.enableTimestamps = enabled;
  }

  setPrefixes(enabled: boolean) {
    this.config.enablePrefixes = enabled;
  }
}

// Create singleton instance
const logger = new Logger();

export default logger; 
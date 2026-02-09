/**
 * Base class for all philo-agent errors
 */
export class PhiloAgentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = this.constructor.name;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

/**
 * Thrown when a feature is not yet implemented
 */
export class NotImplementedError extends PhiloAgentError {
  constructor(feature: string, targetVersion = 'future') {
    super(`${feature} is not implemented (planned for ${targetVersion})`);
  }
}

/**
 * Thrown on network/fetch failures
 */
export class NetworkError extends PhiloAgentError {
  constructor(
    message: string,
    public readonly url?: string,
    public readonly statusCode?: number
  ) {
    super(message);
  }
}

/**
 * Thrown on database operation failures
 */
export class DatabaseError extends PhiloAgentError {
  constructor(
    message: string,
    public readonly operation?: string,
    public readonly cause?: Error
  ) {
    super(message);
  }
}

/**
 * Thrown when a required configuration is missing
 */
export class ConfigurationError extends PhiloAgentError {
  constructor(
    public readonly key: string,
    message?: string
  ) {
    super(message ?? `Missing required configuration: ${key}`);
  }
}

/**
 * Thrown when input validation fails
 */
export class ValidationError extends PhiloAgentError {
  constructor(
    message: string,
    public readonly field?: string
  ) {
    super(message);
  }
}

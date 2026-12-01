import mongoose from 'mongoose';
import { setTimeout as wait } from 'node:timers/promises';

import { env } from './env.js';
import { logger, logStartup, serializeError } from './logger.js';

function connectionFailureReason(error) {
  const serverErrors = Array.from(error.reason?.servers?.values() ?? [], server => server.error);
  const errors = [error, ...serverErrors.filter(Boolean)];
  const codes = errors.flatMap(item => [item.code, item.cause?.code]);
  if (codes.some(code => code === 18 || code === 8000)) return 'MongoDB rejected authentication or Atlas access';
  if (codes.some(code => ['ENOTFOUND', 'EAI_AGAIN', 'ENODATA', 'ESERVFAIL'].includes(code))) return 'MongoDB DNS lookup failed';
  if (codes.includes('ECONNREFUSED')) return 'MongoDB refused the network connection';
  if (codes.some(code => typeof code === 'string' && /^(ERR_TLS_|ERR_SSL_|CERT_|UNABLE_TO_VERIFY_)/.test(code))) {
    return 'MongoDB TLS handshake or certificate verification failed';
  }
  if (error.name === 'MongooseServerSelectionError') return 'No reachable MongoDB server responded before the timeout';
  return 'MongoDB connection failed';
}

function normalizeMongoDatabaseIdentity(databaseUri) {
  try {
    const url = new URL(databaseUri);
    const hostname = url.hostname.toLowerCase() === 'localhost' ? '127.0.0.1' : url.hostname;
    const port = url.port || (url.protocol === 'mongodb:' ? '27017' : '');
    const databaseName = decodeURIComponent(url.pathname.replace(/^\/+/, '')).toLowerCase();

    return `${url.protocol}//${hostname}:${port}/${databaseName}`;
  } catch {
    return databaseUri.trim().toLowerCase().replace(/[?#].*$/, '');
  }
}

export function mongoDatabaseName(uri) {
  return new mongoose.mongo.MongoClient(uri).options.dbName;
}

export function assertApplicationDatabase(databaseUri) {
  if (mongoDatabaseName(databaseUri).toLowerCase().endsWith('_restore')) {
    throw new Error('Recovery databases are isolated from application processes');
  }
  assertSafeTestDatabase(databaseUri);
}

function assertSafeTestDatabase(databaseUri) {
  if (env.NODE_ENV !== 'test') {
    return;
  }

  const databaseName = new URL(databaseUri).pathname.slice(1).split('?')[0];

  if (!databaseName.endsWith('_test')) {
    throw new Error('Test database name must end with _test');
  }

  if (
    normalizeMongoDatabaseIdentity(databaseUri) ===
    normalizeMongoDatabaseIdentity(env.MONGO_URI)
  ) {
    throw new Error('Test database must be different from MONGO_URI');
  }
}

export async function connectDatabase({ maxRetries = 5, retryDelayMs = 1000, signal } = {}) {
  assertApplicationDatabase(env.DATABASE_URI);
  logStartup('info', 'Connecting to MongoDB…');

  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    signal?.throwIfAborted();
    try {
      await mongoose.connect(env.DATABASE_URI, { serverSelectionTimeoutMS: 5000 });
      if (signal?.aborted) {
        await mongoose.disconnect();
        signal.throwIfAborted();
      }
      logStartup('info', 'MongoDB connected successfully', { database: mongoose.connection.name });
      return mongoose.connection;
    } catch (error) {
      signal?.throwIfAborted();
      const isLastAttempt = attempt === maxRetries;
      const reason = connectionFailureReason(error);
      logStartup('error', `MongoDB attempt ${attempt}/${maxRetries} failed. ${reason}.`,
        { attempt, maxRetries, ...serializeError(error) });

      if (isLastAttempt) {
        throw Object.assign(new Error('Unable to connect to MongoDB', { cause: error }),
          { code: 'MONGODB_STARTUP_FAILED' });
      }

      await wait(retryDelayMs, undefined, { signal });
    }
  }

  throw new Error('Unable to connect to MongoDB');
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info('MongoDB connection closed');
  }
}

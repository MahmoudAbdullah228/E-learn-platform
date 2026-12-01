import { z } from 'zod';

const optionalTrimmedString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().min(1).optional(),
);

const optionalSecret = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().min(1).optional(),
);

const optionalUploadPreset = z.preprocess(
  value => typeof value === 'string' && value.trim() === '' ? undefined : value,
  z.string().trim().min(1).max(255).regex(/^[a-zA-Z0-9_-]+$/,
    'Upload preset must be a preset name, not a URL or credentials').optional(),
);

const rateLimitMaximum = defaultValue => z.coerce.number().int().min(1).default(defaultValue);
const rateLimitWindow = z.coerce.number().int().min(1000).max(86_400_000).default(60_000);

const environmentSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    MONGO_URI: z.preprocess(
      (value) => value ?? '',
      z.string().trim().min(1, 'MONGO_URI is required'),
    ),
    MONGO_TEST_URI: z.string().trim().optional(),
    CORS_ORIGINS: z.string().default('http://localhost:5173'),
    ADMIN_MANAGER_EMAILS: z.string().default('').transform(value => value.trim()
      ? value.split(',').map(email => email.trim().toLowerCase()) : [])
      .pipe(z.array(z.string().email().max(254)).max(20)),
    BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(14).default(12),
    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must contain at least 32 characters'),
    JWT_ISSUER: z.string().trim().min(1).default('e-learning-platform-api'),
    JWT_AUDIENCE: z.string().trim().min(1).default('e-learning-platform-web'),
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().default(900)
      .refine((value) => value === 900, 'ACCESS_TOKEN_TTL_SECONDS must be 900'),
    REFRESH_TOKEN_PEPPER: z.string().min(32,
      'REFRESH_TOKEN_PEPPER must contain at least 32 characters'),
    REFRESH_TOKEN_TTL_SECONDS: z.coerce.number().int().min(3600).max(7_776_000)
      .default(2_592_000),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
    SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(10000),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),
    EMAIL_PROVIDER: z.enum(['smtp', 'memory']).default('smtp'),
    EMAIL_FROM: z.string().trim().email().optional(),
    EMAIL_VERIFICATION_URL: z.string().trim().url().optional(),
    PASSWORD_RESET_URL: z.string().trim().url().optional(),
    SMTP_HOST: z.string().trim().min(1).optional(),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_SECURE: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    SMTP_USER: optionalTrimmedString,
    SMTP_PASSWORD: optionalSecret,
    SMTP_CONNECTION_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .max(120_000)
      .default(10_000),
    SMTP_GREETING_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .max(120_000)
      .default(10_000),
    SMTP_SOCKET_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .max(300_000)
      .default(30_000),
    MUX_TOKEN_ID: optionalTrimmedString,
    MUX_TOKEN_SECRET: optionalSecret,
    MUX_WEBHOOK_SECRET: optionalSecret,
    MUX_SIGNING_KEY_ID: optionalTrimmedString,
    MUX_SIGNING_PRIVATE_KEY: optionalSecret,
    MUX_PLAYBACK_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(900).default(900),
    MUX_UPLOAD_CORS_ORIGIN: optionalTrimmedString,
    MUX_UPLOAD_TIMEOUT_SECONDS: z.coerce.number().int().min(60).max(604_800).default(3600),
    MUX_VIDEO_QUALITY: z.enum(['basic', 'plus', 'premium']).default('basic'),
    MUX_TEST_MODE: z.enum(['true', 'false']).default('false')
      .transform(value => value === 'true'),
    CLOUDINARY_CLOUD_NAME: optionalTrimmedString,
    CLOUDINARY_API_KEY: optionalTrimmedString,
    CLOUDINARY_API_SECRET: optionalSecret,
    CLOUDINARY_IMAGE_UPLOAD_PRESET: optionalUploadPreset,
    CLOUDINARY_ATTACHMENT_UPLOAD_PRESET: optionalUploadPreset,
    CLOUDINARY_UPLOAD_INTENT_TTL_SECONDS: z.coerce.number().int().min(60).max(3600)
      .default(600),
    CLOUDINARY_DOWNLOAD_URL_TTL_SECONDS: z.coerce.number().int().min(30).max(60)
      .default(60),
    CLOUDINARY_MAX_IMAGE_BYTES: z.coerce.number().int().min(1).max(20 * 1024 * 1024)
      .default(5 * 1024 * 1024),
    CLOUDINARY_MAX_ATTACHMENT_BYTES: z.coerce.number().int().min(1).max(100 * 1024 * 1024)
      .default(20 * 1024 * 1024),
    STRIPE_SECRET_KEY: optionalSecret,
    PAYMOB_TEST_SECRET_KEY: optionalSecret,
    PAYMOB_TEST_PUBLIC_KEY: optionalSecret,
    PAYMOB_TEST_HMAC_SECRET: optionalSecret,
    PAYMOB_TEST_API_KEY: optionalSecret,
    PAYMOB_TEST_CARD_INTEGRATION_ID: z.preprocess(value => value === '' ? undefined : value,
      z.coerce.number().int().positive().safe().optional()),
    PAYMOB_TEST_WALLET_INTEGRATION_ID: z.preprocess(value => value === '' ? undefined : value,
      z.coerce.number().int().positive().safe().optional()),
    PAYMOB_TEST_WEBHOOK_URL: z.preprocess(value => value === '' ? undefined : value,
      z.string().refine(value => URL.canParse(value) && new URL(value).protocol === 'https:',
        'Paymob webhook URL must use HTTPS').optional()),
    PAYMOB_TEST_RETURN_URL: optionalTrimmedString,
    STRIPE_WEBHOOK_SECRET: optionalSecret,
    STRIPE_CHECKOUT_SUCCESS_URL: optionalTrimmedString,
    STRIPE_CHECKOUT_CANCEL_URL: optionalTrimmedString,
    STRIPE_CHECKOUT_EXPIRES_SECONDS: z.coerce.number().int().min(1800).max(86_400)
      .default(1800),
    STRIPE_WEBHOOK_TOLERANCE_SECONDS: z.coerce.number().int().min(60).max(600).default(300),
    STRIPE_API_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30_000).default(10_000),
    REFUND_PROCESSING_ENABLED: z.enum(['true', 'false']).default('false').transform(value => value === 'true'),
    EARNINGS_ELIGIBILITY_INTERVAL_MS: z.coerce.number().int().min(1000).max(3_600_000).default(30_000),
    EARNINGS_ELIGIBILITY_BATCH_SIZE: z.coerce.number().int().min(1).max(100).default(25),
    REGISTER_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(5),
    VERIFY_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(10),
    RESEND_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(5),
    LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(10),
    REFRESH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(60),
    LOGOUT_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(30),
    LOGOUT_ALL_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(10),
    FORGOT_PASSWORD_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(5),
    RESET_PASSWORD_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(10),
    CHECKOUT_RATE_LIMIT_MAX: rateLimitMaximum(5),
    CHECKOUT_RATE_LIMIT_WINDOW_MS: rateLimitWindow,
    MEDIA_INTENT_RATE_LIMIT_MAX: rateLimitMaximum(10),
    MEDIA_INTENT_RATE_LIMIT_WINDOW_MS: rateLimitWindow,
    MEDIA_ACTION_RATE_LIMIT_MAX: rateLimitMaximum(30),
    MEDIA_ACTION_RATE_LIMIT_WINDOW_MS: rateLimitWindow,
    ENROLL_RATE_LIMIT_MAX: rateLimitMaximum(10),
    ENROLL_RATE_LIMIT_WINDOW_MS: rateLimitWindow,
    COURSE_REVIEW_RATE_LIMIT_MAX: rateLimitMaximum(10),
    COURSE_REVIEW_RATE_LIMIT_WINDOW_MS: rateLimitWindow,
    INSTRUCTOR_PROFILE_RATE_LIMIT_MAX: rateLimitMaximum(10),
    INSTRUCTOR_PROFILE_RATE_LIMIT_WINDOW_MS: rateLimitWindow,
    ADMIN_WRITE_RATE_LIMIT_MAX: rateLimitMaximum(30),
    ADMIN_WRITE_RATE_LIMIT_WINDOW_MS: rateLimitWindow,
    LEARNING_ACCESS_RATE_LIMIT_MAX: rateLimitMaximum(30),
    LEARNING_ACCESS_RATE_LIMIT_WINDOW_MS: rateLimitWindow,
    PREVIEW_RATE_LIMIT_MAX: rateLimitMaximum(20),
    PREVIEW_RATE_LIMIT_WINDOW_MS: rateLimitWindow,
    LEARNING_PROGRESS_RATE_LIMIT_MAX: rateLimitMaximum(60),
    LEARNING_PROGRESS_RATE_LIMIT_WINDOW_MS: rateLimitWindow,
    PRIVATE_READ_RATE_LIMIT_MAX: rateLimitMaximum(120),
    PRIVATE_READ_RATE_LIMIT_WINDOW_MS: rateLimitWindow,
    CATALOG_RATE_LIMIT_MAX: rateLimitMaximum(120),
    CATALOG_RATE_LIMIT_WINDOW_MS: rateLimitWindow,
    AUTH_RATE_LIMIT_WINDOW_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .max(86_400_000)
      .default(900_000),
  })
  .superRefine((values, context) => {
    if (values.NODE_ENV === 'test' && !values.MONGO_TEST_URI) {
      context.addIssue({
        code: 'custom',
        path: ['MONGO_TEST_URI'],
        message: 'MONGO_TEST_URI is required when NODE_ENV=test',
      });
    }

    if (values.EMAIL_PROVIDER === 'memory' && values.NODE_ENV !== 'test') {
      context.addIssue({
        code: 'custom',
        path: ['EMAIL_PROVIDER'],
        message: 'EMAIL_PROVIDER=memory is allowed only when NODE_ENV=test',
      });
    }

    if (!values.EMAIL_FROM) {
      context.addIssue({
        code: 'custom',
        path: ['EMAIL_FROM'],
        message: 'EMAIL_FROM is required',
      });
    }

    if (!values.EMAIL_VERIFICATION_URL) {
      context.addIssue({
        code: 'custom',
        path: ['EMAIL_VERIFICATION_URL'],
        message: 'EMAIL_VERIFICATION_URL is required',
      });
    }

    if (!values.PASSWORD_RESET_URL) {
      context.addIssue({
        code: 'custom',
        path: ['PASSWORD_RESET_URL'],
        message: 'PASSWORD_RESET_URL is required',
      });
    }

    if (values.EMAIL_PROVIDER === 'smtp' && !values.SMTP_HOST) {
      context.addIssue({
        code: 'custom',
        path: ['SMTP_HOST'],
        message: 'SMTP_HOST is required when EMAIL_PROVIDER=smtp',
      });
    }

    if (Boolean(values.SMTP_USER) !== Boolean(values.SMTP_PASSWORD)) {
      context.addIssue({
        code: 'custom',
        path: ['SMTP_PASSWORD'],
        message: 'SMTP_USER and SMTP_PASSWORD must be provided together',
      });
    }

    const muxConfiguration = [
      values.MUX_TOKEN_ID, values.MUX_TOKEN_SECRET, values.MUX_WEBHOOK_SECRET,
    ];
    if (muxConfiguration.some(Boolean) && !muxConfiguration.every(Boolean)) {
      context.addIssue({
        code: 'custom',
        path: ['MUX_TOKEN_ID'],
        message: 'MUX_TOKEN_ID, MUX_TOKEN_SECRET, and MUX_WEBHOOK_SECRET must be provided together',
      });
    }

    const muxSigningConfiguration = [
      values.MUX_SIGNING_KEY_ID, values.MUX_SIGNING_PRIVATE_KEY,
    ];
    if (muxSigningConfiguration.some(Boolean) && !muxSigningConfiguration.every(Boolean)) {
      context.addIssue({
        code: 'custom',
        path: ['MUX_SIGNING_KEY_ID'],
        message: 'MUX_SIGNING_KEY_ID and MUX_SIGNING_PRIVATE_KEY must be provided together',
      });
    }

    const cloudinaryConfiguration = [
      values.CLOUDINARY_CLOUD_NAME,
      values.CLOUDINARY_API_KEY,
      values.CLOUDINARY_API_SECRET,
      values.CLOUDINARY_IMAGE_UPLOAD_PRESET,
      values.CLOUDINARY_ATTACHMENT_UPLOAD_PRESET,
    ];
    if (cloudinaryConfiguration.some(Boolean) && !cloudinaryConfiguration.every(Boolean)) {
      context.addIssue({
        code: 'custom',
        path: ['CLOUDINARY_CLOUD_NAME'],
        message: 'Cloudinary credentials and upload presets must be provided together',
      });
    }

    const stripeConfiguration = [
      values.STRIPE_SECRET_KEY,
      values.STRIPE_WEBHOOK_SECRET,
      values.STRIPE_CHECKOUT_SUCCESS_URL,
      values.STRIPE_CHECKOUT_CANCEL_URL,
    ];
    if (values.REFUND_PROCESSING_ENABLED && !stripeConfiguration.every(Boolean)) {
      context.addIssue({ code: 'custom', path: ['REFUND_PROCESSING_ENABLED'],
        message: 'Refund processing requires complete Stripe Test Mode configuration' });
    }
    if (stripeConfiguration.some(Boolean) && !stripeConfiguration.every(Boolean)) {
      context.addIssue({
        code: 'custom',
        path: ['STRIPE_SECRET_KEY'],
        message: 'Stripe credentials and checkout URLs must be provided together',
      });
    }
    if (values.STRIPE_SECRET_KEY && !values.STRIPE_SECRET_KEY.startsWith('sk_test_')) {
      context.addIssue({
        code: 'custom',
        path: ['STRIPE_SECRET_KEY'],
        message: 'STRIPE_SECRET_KEY must be a Stripe Test Mode key',
      });
    }
    if (values.STRIPE_WEBHOOK_SECRET && !values.STRIPE_WEBHOOK_SECRET.startsWith('whsec_')) {
      context.addIssue({
        code: 'custom',
        path: ['STRIPE_WEBHOOK_SECRET'],
        message: 'STRIPE_WEBHOOK_SECRET must be a Stripe webhook signing secret',
      });
    }

    if (values.JWT_ACCESS_SECRET === values.REFRESH_TOKEN_PEPPER) {
      context.addIssue({
        code: 'custom',
        path: ['REFRESH_TOKEN_PEPPER'],
        message: 'REFRESH_TOKEN_PEPPER must be different from JWT_ACCESS_SECRET',
      });
    }

    if (values.NODE_ENV === 'production') {
      if (!muxConfiguration.every(Boolean)) {
        context.addIssue({
          code: 'custom', path: ['MUX_TOKEN_ID'],
          message: 'Mux credentials are required in production',
        });
      }
      if (!muxSigningConfiguration.every(Boolean)) {
        context.addIssue({
          code: 'custom', path: ['MUX_SIGNING_KEY_ID'],
          message: 'Mux signing credentials are required in production',
        });
      }
      if (!cloudinaryConfiguration.every(Boolean)) {
        context.addIssue({
          code: 'custom', path: ['CLOUDINARY_CLOUD_NAME'],
          message: 'Cloudinary configuration is required in production',
        });
      }
      if (!stripeConfiguration.every(Boolean)) {
        context.addIssue({
          code: 'custom', path: ['STRIPE_SECRET_KEY'],
          message: 'Stripe Test Mode configuration is required in production',
        });
      }
      if (values.MUX_TEST_MODE) {
        context.addIssue({
          code: 'custom', path: ['MUX_TEST_MODE'],
          message: 'MUX_TEST_MODE must be false in production',
        });
      }
      for (const [key, secret] of [
        ['JWT_ACCESS_SECRET', values.JWT_ACCESS_SECRET],
        ['REFRESH_TOKEN_PEPPER', values.REFRESH_TOKEN_PEPPER],
      ]) {
        if (/^(replace|example|change|test[-_])/i.test(secret)) {
          context.addIssue({
            code: 'custom',
            path: [key],
            message: `${key} must be a strong deployment-specific value`,
          });
        }
      }
    }
  });

const result = environmentSchema.safeParse(process.env);

if (!result.success) {
  const issues = result.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('\n');

  throw new Error(`Invalid environment variables:\n${issues}`);
}

const parsed = result.data;
const corsOrigins = parsed.CORS_ORIGINS.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

if (corsOrigins.length === 0) {
  throw new Error('Invalid environment variables:\nCORS_ORIGINS: at least one origin is required');
}

for (const origin of corsOrigins) {
  let parsedOrigin;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    throw new Error(`Invalid environment variables:\nCORS_ORIGINS: ${origin} is not a valid URL`);
  }

  if (!['http:', 'https:'].includes(parsedOrigin.protocol) || parsedOrigin.origin !== origin) {
    throw new Error(
      `Invalid environment variables:\nCORS_ORIGINS: ${origin} must be an HTTP(S) origin without a path`,
    );
  }
}

const muxUploadOrigin = parsed.MUX_UPLOAD_CORS_ORIGIN ?? corsOrigins[0];
let parsedMuxOrigin;
try {
  parsedMuxOrigin = new URL(muxUploadOrigin);
} catch {
  throw new Error('Invalid environment variables:\nMUX_UPLOAD_CORS_ORIGIN: must be a valid URL');
}
if (!['http:', 'https:'].includes(parsedMuxOrigin.protocol)
    || parsedMuxOrigin.origin !== muxUploadOrigin) {
  throw new Error(
    'Invalid environment variables:\nMUX_UPLOAD_CORS_ORIGIN: must be an HTTP(S) origin without a path',
  );
}
if (parsed.NODE_ENV === 'production' && parsedMuxOrigin.protocol !== 'https:') {
  throw new Error(
    'Invalid environment variables:\nMUX_UPLOAD_CORS_ORIGIN: HTTPS is required in production',
  );
}

const verificationUrl = new URL(parsed.EMAIL_VERIFICATION_URL);
const passwordResetUrl = new URL(parsed.PASSWORD_RESET_URL);
for (const [name, url] of [
  ['EMAIL_VERIFICATION_URL', verificationUrl],
  ['PASSWORD_RESET_URL', passwordResetUrl],
]) {
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error(
      `Invalid environment variables:\n${name}: must use the HTTP or HTTPS protocol`,
    );
  }
  if (parsed.NODE_ENV === 'production' && url.protocol !== 'https:') {
    throw new Error(
      `Invalid environment variables:\n${name}: HTTPS is required in production`,
    );
  }
}

for (const [name, value] of [
  ['STRIPE_CHECKOUT_SUCCESS_URL', parsed.STRIPE_CHECKOUT_SUCCESS_URL],
  ['STRIPE_CHECKOUT_CANCEL_URL', parsed.STRIPE_CHECKOUT_CANCEL_URL],
]) {
  if (!value) continue;
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`Invalid environment variables:\n${name}: must be a valid URL`);
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error(
      `Invalid environment variables:\n${name}: must be an HTTP(S) URL without credentials`,
    );
  }
  if (parsed.NODE_ENV === 'production' && url.protocol !== 'https:') {
    throw new Error(`Invalid environment variables:\n${name}: HTTPS is required in production`);
  }
}

export const env = Object.freeze({
  ...parsed,
  CORS_ORIGINS: corsOrigins,
  MUX_UPLOAD_CORS_ORIGIN: muxUploadOrigin,
  MUX_SIGNING_PRIVATE_KEY: parsed.MUX_SIGNING_PRIVATE_KEY?.replaceAll('\\n', '\n'),
  DATABASE_URI: parsed.NODE_ENV === 'test' ? parsed.MONGO_TEST_URI : parsed.MONGO_URI,
});

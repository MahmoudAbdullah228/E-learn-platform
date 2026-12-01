import { app } from './src/app.js';
import { connectDatabase, disconnectDatabase } from './src/config/db.js';
import { env } from './src/config/env.js';
import { assertTransactionSupport } from './src/config/transactions.js';
import { InstructorApplication } from './src/models/InstructorApplication.js';
import { Course } from './src/models/Course.js';
import { RevisionBeforeImage } from './src/models/RevisionBeforeImage.js';
import { CourseRevision, RevisionLesson, RevisionSection } from './src/models/CourseRevision.js';
import { CourseReviewEvent } from './src/models/CourseReviewEvent.js';
import { Section } from './src/models/Section.js';
import { Lesson } from './src/models/Lesson.js';
import { VideoCleanupJob } from './src/models/VideoCleanupJob.js';
import { VideoAssetState } from './src/models/VideoAssetState.js';
import { VideoPlaybackLease } from './src/models/VideoPlaybackLease.js';
import { MediaAsset } from './src/models/MediaAsset.js';
import { MediaCleanupJob } from './src/models/MediaCleanupJob.js';
import { Order } from './src/models/Order.js';
import { Payment } from './src/models/Payment.js';
import { Enrollment } from './src/models/Enrollment.js';
import { LessonProgress } from './src/models/LessonProgress.js';
import { EarningEntry } from './src/models/EarningEntry.js';
import { WebhookEvent } from './src/models/WebhookEvent.js';
import { FinancialPolicyVersion } from './src/models/FinancialPolicyVersion.js';
import { Refund } from './src/models/Refund.js';
import { Payout } from './src/models/Payout.js';
import { PayoutItem } from './src/models/PayoutItem.js';
import { InstructorFinanceState } from './src/models/InstructorFinanceState.js';
import { FinancialHold } from './src/models/FinancialHold.js';
import { AdminAuditEvent } from './src/models/AdminAuditEvent.js';
import { AdminSecurityState } from './src/models/AdminSecurityState.js';
import { User } from './src/models/User.js';
import { logger, logStartup, serializeError } from './src/config/logger.js';
import { closeHttpServer } from './src/services/shutdown.service.js';
import { startHttpServer } from './src/services/startup.service.js';

let httpServer;
let isShuttingDown = false;
const startupController = new AbortController();

async function startServer() {
  httpServer = await startHttpServer({
    connectDatabase,
    prepareDatabase: async () => {
      await assertTransactionSupport();
      await Promise.all([
        InstructorApplication.init(), Course.init(), CourseReviewEvent.init(),
        Section.init(), Lesson.init(), RevisionBeforeImage.init(), CourseRevision.init(), RevisionSection.init(), RevisionLesson.init(),
        VideoCleanupJob.init(), VideoAssetState.init(), VideoPlaybackLease.init(),
        MediaAsset.init(), MediaCleanupJob.init(),
        Order.init(), Payment.init(), Enrollment.init(), LessonProgress.init(), EarningEntry.init(), WebhookEvent.init(),
        FinancialPolicyVersion.init(), Refund.init(), Payout.init(), PayoutItem.init(),
        InstructorFinanceState.init(), FinancialHold.init(), AdminAuditEvent.init(),
        User.init(), AdminSecurityState.init(),
      ]);
    },
    signal: startupController.signal,
    disconnectDatabase,
    isShuttingDown: () => isShuttingDown,
    listen: () => new Promise((resolve, reject) => {
      const server = app.listen(env.PORT, error => {
        if (error) {
          reject(error);
          return;
        }
        resolve(server);
      });
    }),
  });
  if (httpServer && !isShuttingDown) {
    logStartup('info', `API ready at http://localhost:${env.PORT}/api/v1`, { port: env.PORT });
    app.locals.authEmailWorker.start();
    app.locals.videoCleanupWorker.start();
    app.locals.mediaCleanupWorker.start();
    app.locals.paymentWebhookWorker.start();
    app.locals.refundRecoveryWorker.start();
    app.locals.earningsEligibilityWorker.start();
  }
}

async function shutdown(signal, exitCode = 0) {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;
  const learningAccessStopped = app.locals.learningAccessService.stop();
  startupController.abort();
  logger.info({ signal }, 'Graceful shutdown started');
  const workerStopped = app.locals.authEmailWorker.stop();
  const videoCleanupStopped = app.locals.videoCleanupWorker.stop();
  const mediaCleanupStopped = app.locals.mediaCleanupWorker.stop();
  const checkoutStopped = app.locals.checkoutService.stop();
  const refundsStopped = app.locals.refundService.stop();
  const paymentWorkerStopped = app.locals.paymentWebhookWorker.stop();
  const refundRecoveryStopped = app.locals.refundRecoveryWorker.stop();
  const earningsEligibilityStopped = app.locals.earningsEligibilityWorker.stop();

  await closeHttpServer(httpServer, {
    timeoutMs: env.SHUTDOWN_TIMEOUT_MS,
    logger,
  });

  await Promise.all([workerStopped, videoCleanupStopped, mediaCleanupStopped, checkoutStopped,
    paymentWorkerStopped, refundRecoveryStopped, earningsEligibilityStopped, learningAccessStopped, refundsStopped]);
  await disconnectDatabase();
  process.exitCode = exitCode;
}

process.once('SIGINT', () => {
  void shutdown('SIGINT');
});

process.once('SIGTERM', () => {
  void shutdown('SIGTERM');
});

process.once('unhandledRejection', (error) => {
  logger.fatal(serializeError(error), 'Unhandled promise rejection');
  void shutdown('unhandledRejection', 1);
});

process.once('uncaughtException', (error) => {
  logger.fatal(serializeError(error), 'Uncaught exception');
  void shutdown('uncaughtException', 1);
});

startServer().catch((error) => {
  const message = error.code === 'MONGODB_STARTUP_FAILED'
    ? 'API did not start because MongoDB is unavailable.'
    : error.code === 'EADDRINUSE'
      ? `API could not start because port ${env.PORT} is already in use.`
      : 'API startup failed.';
  logStartup('fatal', message, serializeError(error));
  void shutdown('startupFailure', 1);
});

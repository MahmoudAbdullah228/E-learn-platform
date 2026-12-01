import { Router } from 'express';
import { noStore } from '../../middlewares/noStore.js';
import { createPaymentController } from './payment.controller.js';

export function createPaymentWebhookRouter({ inbox }) {
  const router = Router();
  router.post('/', createPaymentController({ inbox }).webhook);
  return router;
}

export function createPaymobWebhookRouter({ service }) {
  const router = Router();
  router.post('/', noStore, async (request, response) => {
    await service.receive({ body: request.body, signature: request.query.hmac });
    response.status(200).json({ data: { received: true } });
  });
  return router;
}

import express from 'express';

const path = '/api/v1/webhooks/paymob';
const loopback = '127.0.0.1';
const port = 4409;
const backendPort = Number(process.env.PORT ?? 5000);
if (!Number.isInteger(backendPort) || backendPort < 1 || backendPort > 65535 || backendPort === port) {
  throw new Error('Invalid backend port for the Paymob relay');
}

const app = express();
app.disable('x-powered-by');
app.enable('strict routing');
app.enable('case sensitive routing');

app.post(path, express.raw({ type: 'application/json', limit: '1mb', inflate: false }), async (req, res) => {
  if (!Buffer.isBuffer(req.body)) return res.sendStatus(415);
  const { hmac } = req.query;
  const target = new URL(path, `http://${loopback}:${backendPort}`);
  if (typeof hmac !== 'string' || !/^[a-f\d]{128}$/i.test(hmac)) return res.sendStatus(400);
  target.searchParams.set('hmac', hmac);
  try {
    const response = await fetch(target, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: req.body,
      redirect: 'error', signal: AbortSignal.timeout(10_000),
    });
    await response.body?.cancel();
    return res.status(response.status).end();
  } catch {
    return res.sendStatus(502);
  }
});

app.use((_req, res) => res.sendStatus(404));
app.use((error, _req, res, next) => {
  void next;
  res.sendStatus([400, 413, 415].includes(error.status) ? error.status : 500);
});
app.listen(port, loopback, () => {
  process.stdout.write(`Paymob webhook relay listening on http://${loopback}:${port}${path}\n`);
});

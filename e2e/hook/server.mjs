// Minimal webhook receiver for the E2E stack: /hooks/sunat answers 200, /hooks/fail answers 500
import { createServer } from 'node:http';

const received = [];

function send(response, status, body) {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(body));
}

createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://hook');

  if (request.method === 'GET' && url.pathname === '/received') {
    send(response, 200, received);
    return;
  }

  if (request.method !== 'POST' || !['/hooks/sunat', '/hooks/fail'].includes(url.pathname)) {
    send(response, 404, { error: 'not found' });
    return;
  }

  const chunks = [];
  request.on('data', (chunk) => chunks.push(chunk));
  request.on('end', () => {
    let eventType = null;
    try {
      eventType = JSON.parse(Buffer.concat(chunks).toString('utf8')).eventType ?? null;
    } catch {
      // A body that is not JSON is still recorded
    }

    // The signature is recorded but not verified: this receiver only proves that deliveries happen
    received.push({
      path: url.pathname,
      deliveryId: request.headers['x-webhook-id'] ?? null,
      signed: typeof request.headers['x-webhook-signature'] === 'string',
      eventType,
      at: new Date().toISOString(),
    });
    send(response, url.pathname === '/hooks/fail' ? 500 : 200, {
      ok: url.pathname !== '/hooks/fail',
    });
  });
}).listen(8090, '0.0.0.0');

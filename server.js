import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDirectory = fileURLToPath(new URL('.', import.meta.url));
const port = Number.parseInt(process.env.PORT ?? '3000', 10);
const exchangeRateApi = 'https://api.frankfurter.dev/v2/rate';
const supportedCurrencies = new Set([
  'AUD',
  'BRL',
  'CAD',
  'CHF',
  'CNY',
  'CZK',
  'DKK',
  'EUR',
  'GBP',
  'INR',
  'JPY',
  'MXN',
  'NOK',
  'SEK',
  'USD',
]);

const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
};

function sendJson(response, status, data) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(data));
}

async function handleRateRequest(requestUrl, response) {
  const from = (requestUrl.searchParams.get('from') ?? '').toUpperCase();
  const to = (requestUrl.searchParams.get('to') ?? '').toUpperCase();

  if (!supportedCurrencies.has(from) || !supportedCurrencies.has(to)) {
    sendJson(response, 400, { error: 'A supported source and target currency are required.' });
    return;
  }

  if (from === to) {
    sendJson(response, 200, {
      date: new Date().toISOString().slice(0, 10),
      base: from,
      quote: to,
      rate: 1,
    });
    return;
  }

  try {
    const apiResponse = await fetch(`${exchangeRateApi}/${from}/${to}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });

    if (!apiResponse.ok) {
      throw new Error(`Rate provider returned ${apiResponse.status}`);
    }

    const data = await apiResponse.json();

    if (typeof data.rate !== 'number') {
      throw new Error('Rate provider returned an invalid response');
    }

    sendJson(response, 200, {
      date: data.date,
      base: data.base,
      quote: data.quote,
      rate: data.rate,
    });
  } catch (error) {
    console.error('Exchange-rate request failed:', error.message);
    sendJson(response, 502, {
      error: 'Exchange-rate data is temporarily unavailable.',
    });
  }
}

async function handleStaticRequest(requestUrl, response) {
  const requestedPath = requestUrl.pathname === '/' ? '/index.html' : requestUrl.pathname;
  const safePath = requestedPath.replace(/^\/+/, '');
  const filePath = join(rootDirectory, safePath);

  if (!filePath.startsWith(rootDirectory)) {
    response.writeHead(403);
    response.end('Forbidden');
    return;
  }

  try {
    const fileStats = await stat(filePath);

    if (!fileStats.isFile()) {
      throw new Error('Not a file');
    }

    response.writeHead(200, {
      'Content-Type': contentTypes[extname(filePath)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    createReadStream(filePath).pipe(response);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Not found');
  }
}

const server = createServer(async (request, response) => {
  const requestUrl = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);

  if (request.method !== 'GET') {
    sendJson(response, 405, { error: 'Method not allowed.' });
    return;
  }

  if (requestUrl.pathname === '/api/rate') {
    await handleRateRequest(requestUrl, response);
    return;
  }

  await handleStaticRequest(requestUrl, response);
});

server.listen(port, () => {
  console.log(`Currency Converter is running at http://localhost:${port}`);
});

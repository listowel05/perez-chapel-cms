// frontend/src/mocks/browser.js
import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

let workerPromise = null;

export function startMockServer() {
  if (workerPromise) return workerPromise;
  workerPromise = (async () => {
    const worker = setupWorker(...handlers);
    await worker.start({
      onUnhandledRequest: 'bypass', // let Bible API, QR images, etc. pass through
      serviceWorker: {
        url: '/mockServiceWorker.js',
      },
      quiet: false,
    });
    console.log('[Demo] MSW mock server is running — API calls will return fake data.');
    return worker;
  })();
  return workerPromise;
}

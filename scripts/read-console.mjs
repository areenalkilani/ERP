import WebSocket from 'ws';

const pages = await fetch('http://127.0.0.1:9222/json').then((response) => response.json());
const page = pages.find((item) => item.url.includes('127.0.0.1:5176')) ?? pages[0];

if (!page?.webSocketDebuggerUrl) {
  throw new Error('No debuggable page found');
}

const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const send = (method, params = {}) => ws.send(JSON.stringify({ id: ++id, method, params }));

ws.on('open', () => {
  send('Runtime.enable');
  send('Page.enable');
  send('Log.enable');
  send('Runtime.evaluate', { expression: 'location.href' });
  setTimeout(() => ws.close(), 5000);
});

ws.on('message', (raw) => {
  const message = JSON.parse(raw.toString());

  if (message.method === 'Runtime.exceptionThrown') {
    console.log('EXCEPTION:', message.params.exceptionDetails.text);
    console.log(message.params.exceptionDetails.exception?.description ?? '');
  }

  if (message.method === 'Runtime.consoleAPICalled') {
    const args = message.params.args.map((arg) => arg.value ?? arg.description).join(' ');
    console.log(`CONSOLE ${message.params.type}:`, args);
  }

  if (message.method === 'Log.entryAdded') {
    console.log(`LOG ${message.params.entry.level}:`, message.params.entry.text);
  }

  if (message.id && message.result?.result?.value) {
    console.log('RESULT:', message.result.result.value);
  }
});

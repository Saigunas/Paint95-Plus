import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const directory = join(process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), 'Paint95');
const defaults = { width: 1100, height: 780, rememberSize: true };
const valid = (value) => value && Number.isInteger(value.width) && Number.isInteger(value.height) &&
  value.width >= 320 && value.width <= 7680 && value.height >= 240 && value.height <= 4320 &&
  typeof value.rememberSize === 'boolean';

export function windowSettingsMiddleware(request, response) {
  const send = (status, data) => {
    response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify(data));
  };
  if (request.method === 'GET') {
    try {
      const settings = JSON.parse(readFileSync(join(directory, 'window-settings.json'), 'utf8'));
      send(200, valid(settings) ? settings : defaults);
    } catch { send(200, defaults); }
    return;
  }
  if (request.method !== 'POST') { send(405, {}); return; }
  let body = '';
  request.on('data', (chunk) => {
    body += chunk;
    if (body.length > 1024) request.destroy();
  });
  request.on('end', () => {
    try {
      const settings = JSON.parse(body);
      if (!valid(settings)) { send(400, {}); return; }
      mkdirSync(directory, { recursive: true });
      writeFileSync(join(directory, 'window-settings.json'), JSON.stringify(settings));
      writeFileSync(join(directory, 'window-size.json'), JSON.stringify({ Width: settings.width, Height: settings.height }));
      send(200, settings);
    } catch { send(400, {}); }
  });
}

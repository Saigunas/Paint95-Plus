import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { windowSettingsMiddleware } from './window-settings.mjs';

export default {
  base: './',
  plugins: [{
    name: 'paint-dev-source-version',
    configureServer(server) {
      server.middlewares.use('/__paint_window_settings', windowSettingsMiddleware);
      server.middlewares.use('/__paint_dev_stop', (request, response) => {
        if (request.method !== 'POST') {
          response.statusCode = 405;
          response.end();
          return;
        }
        response.end('Stopping Paint95+ Dev');
        setTimeout(() => {
          void server.close().then(() => process.exit(0));
        }, 100);
      });
      server.middlewares.use('/__paint_source_version', (_request, response) => {
        const source = readFileSync(resolve(server.config.root, 'src/elements/tool-box.ts'));
        response.setHeader('Content-Type', 'text/plain');
        response.setHeader('Cache-Control', 'no-store');
        response.end(createHash('sha256').update(source).digest('hex'));
      });
    },
  }],
};

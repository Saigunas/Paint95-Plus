import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export default {
  base: './',
  plugins: [{
    name: 'paint-dev-source-version',
    configureServer(server) {
      server.middlewares.use('/__paint_source_version', (_request, response) => {
        const source = readFileSync(resolve(server.config.root, 'src/elements/tool-box.ts'));
        response.setHeader('Content-Type', 'text/plain');
        response.setHeader('Cache-Control', 'no-store');
        response.end(createHash('sha256').update(source).digest('hex'));
      });
    },
  }],
};

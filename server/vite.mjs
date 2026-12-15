import { createApi } from './api.mjs';
import { openDatabase } from './database.mjs';

function installApi(server) {
  const db = openDatabase(process.env.PUKU_DB || '.puku/app.sqlite');
  const api = createApi(db);
  server.middlewares.use((req, res, next) => {
    if (req.url.startsWith('/api/')) return api(req, res);
    next();
  });
  server.httpServer?.once('close', () => db.close());
}

export const apiPlugin = {name:'puku-api', configureServer:installApi, configurePreviewServer:installApi};

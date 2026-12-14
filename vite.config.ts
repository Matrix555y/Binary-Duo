import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import searchHandler from './api/ai-search.mjs';

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    mode === 'single' && viteSingleFile(),
    {
      name: 'local-search-api',
      configureServer(server) {
        const env = loadEnv(mode, process.cwd(), 'GEMINI_');
        for (const field of ['GEMINI_MODEL', 'GEMINI_API_KEY']) {
          if (!process.env[field] && env[field]) process.env[field] = env[field];
        }
        server.middlewares.use('/api/ai-search', async (req, res) => {
          let text = '';
          for await (const chunk of req) {
            text += chunk;
            if (text.length > 4096) {
              res.statusCode = 413;
              res.end();
              return;
            }
          }
          await searchHandler(Object.assign(req, { body: text }), res);
        });
      },
    },
  ],
}));

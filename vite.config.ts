import concertsHandler from './api/concerts.mjs';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import navigatorHandler from './api/navigator.mjs';
import nowPlaying from './api/now-playing.mjs';
import routeHandler from './api/route.mjs';
import searchHandler from './api/ai-search.mjs';

export default defineConfig(({ mode }) => ({
  publicDir: mode === 'single' ? false : 'public',
  plugins: [
    react(),
    mode === 'single' && viteSingleFile(),
    {
      name: 'app-hosting',
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          if (mode === 'single') html = html.replace(/<link[^>]+orbit-poster\.webp[^>]*>/, '');
          const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
          if (!host) return html;
          const url = new URL('/orbit-og.jpg', 'https://' + host);
          return html.replace('content="/orbit-og.jpg"', 'content="' + url.href + '"');
        },
      },
      configureServer(server) {
        server.middlewares.use('/api/now-playing', nowPlaying);
        server.middlewares.use('/api/concerts', concertsHandler);
        const env = loadEnv(mode, process.cwd(), [
          'ORS_API_KEY',
          'ROUTES_MODE',
          'GEMINI_',
          'GIGACHAT_',
          'LLM_',
          'NAVIGATOR_',
          'OPENROUTER_',
        ]);
        for (const field of Object.keys(env)) {
          if (!process.env[field] && env[field]) process.env[field] = env[field];
        }
        for (const [path, handler] of [
          ['/api/route', routeHandler],
          ['/api/ai-search', searchHandler],
          ['/api/navigator', navigatorHandler],
        ] as const)
          server.middlewares.use(path, async (req, res) => {
            let text = '';
            for await (const chunk of req) {
              text += chunk;
              if (text.length > 12000) {
                res.statusCode = 413;
                res.end();
                return;
              }
            }
            await handler(Object.assign(req, { body: text }), res);
          });
      },
    },
  ],
}));

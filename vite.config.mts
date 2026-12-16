import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tsconfigPaths from 'vite-tsconfig-paths';
import svgr from 'vite-plugin-svgr';
import { piUiLicenses } from '@cp0x/pi-ui/vite';

export default defineConfig(({ mode }) => {
  // depending on your application, base can also be "/"
  const env = loadEnv(mode, process.cwd(), '');
  // const API_URL = `${env.VITE_APP_BASE_NAME}`;
  const API_URL = '/';
  const PORT = 3000;
  // Dev-only stand-in for the nginx proxy in the container (docker/nginx.conf.template):
  // the app calls same-origin /morpho-api/*. With MORPHO_API_PROXY set (e.g. http://localhost:8080) the
  // requests go to the Go caching proxy from backend/ unchanged (it strips the prefix and holds the key);
  // otherwise forward them to Morpho directly and keep the optional private key server-side.
  const morphoApiProxy = env.MORPHO_API_PROXY;
  const morphoApiKey = env.MORPHO_REST_PRIVATE_API_KEY;
  const morphoApiHost = morphoApiKey ? 'private.api.morpho.org' : 'api.morpho.org';
  const uthOracleApiKey = env.UTH_ORACLE_API_KEY || env.ORACLE_FRONTEND_API_KEY;

  return {
    server: {
      // this ensures that the browser opens upon server start
      open: true,
      // this sets a default port to 3000
      port: PORT,
      host: true,
      proxy: {
        '/morpho-api': morphoApiProxy
          ? { target: morphoApiProxy, changeOrigin: true }
          : {
              target: `https://${morphoApiHost}`,
              changeOrigin: true,
              rewrite: (path) => path.replace(/^\/morpho-api/, ''),
              headers: morphoApiKey ? { 'x-api-key': morphoApiKey } : undefined
            },
        // With the Go proxy the UTH key lives there (UTH_ORACLE_API_KEY in backend/.env), as in production.
        '/uth-api/': morphoApiProxy
          ? { target: morphoApiProxy, changeOrigin: true }
          : {
              // api.uth.unvariant.io does not serve the API; the frontend host forwards /api to the backend
              target: 'https://uth.unvariant.io',
              changeOrigin: true,
              rewrite: (path) => path.replace(/^\/uth-api/, '/api'),
              headers: uthOracleApiKey ? { Authorization: `Bearer ${uthOracleApiKey}` } : undefined
            }
      }
    },
    build: {
      chunkSizeWarningLimit: 1600
    },
    preview: {
      open: true,
      host: true
    },
    define: {
      global: 'window'
    },
    resolve: {
      alias: {
        // { find: '', replacement: path.resolve(__dirname, 'src') },
        // {
        //   find: /^~(.+)/,
        //   replacement: path.join(process.cwd(), 'node_modules/$1')
        // },
        // {
        //   find: /^src(.+)/,
        //   replacement: path.join(process.cwd(), 'src/$1')
        // }
        // {
        //   find: 'assets',
        //   replacement: path.join(process.cwd(), 'src/assets')
        // },
        '@tabler/icons-react': '@tabler/icons-react/dist/esm/icons/index.mjs'
      }
    },
    base: API_URL,
    plugins: [
      piUiLicenses(),
      {
        name: 'uth-api-status',
        configureServer(server) {
          // the Go proxy answers /uth-api/status itself
          if (morphoApiProxy) return;
          server.middlewares.use('/uth-api/status', (_req, res) => {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ apiKeyConfigured: Boolean(uthOracleApiKey) }));
          });
        }
      },
      react(),
      tsconfigPaths(),
      svgr({
        svgrOptions: {
          icon: true,
          exportType: 'named',
        },
        include: '**/*.svg',
      })
    ]
  };
});

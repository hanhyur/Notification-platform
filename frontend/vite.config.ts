import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Agent } from 'node:https';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.API_PROXY_TARGET || 'http://127.0.0.1:8080';
  const agent = target.startsWith('https:') && env.LOCAL_TLS_CA
    ? new Agent({ ca: readFileSync(env.LOCAL_TLS_CA) }) : undefined;
  const proxy = { '/api/v1': { target, changeOrigin: true, secure: true, agent } };
  if (Boolean(env.DEV_TLS_KEYSTORE) !== Boolean(env.DEV_TLS_PASSWORD)) {
    throw new Error('로컬 HTTPS에는 DEV_TLS_KEYSTORE와 DEV_TLS_PASSWORD가 모두 필요합니다.');
  }
  const https = env.DEV_TLS_KEYSTORE
    ? { pfx: readFileSync(env.DEV_TLS_KEYSTORE), passphrase: env.DEV_TLS_PASSWORD } : undefined;
  return {
    resolve: { alias: { '@astryxdesign/theme-neutral/fonts.css': fileURLToPath(new URL('./src/figtree.css', import.meta.url)) } },
    optimizeDeps: { entries: ['index.html', 'src/**/*.tsx'] },
    server: { host: '127.0.0.1', proxy, https },
    preview: { host: '127.0.0.1', proxy, https },
  };
});

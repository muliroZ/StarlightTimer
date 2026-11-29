import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const { SERVER_PORT } = loadEnv(mode, "../", "");

  return {
    plugins: [react()],
    envDir: "../",
    server: {
      proxy: {
        "/api": {
          target: `http://localhost:${SERVER_PORT || 8081}`,
          changeOrigin: true,
        },
      },
    },
  };
});

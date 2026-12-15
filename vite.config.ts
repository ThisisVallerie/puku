import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { apiPlugin } from './server/vite.mjs';

export default defineConfig({
  plugins: [react(), apiPlugin],
  server: {
    watch: {ignored:['**/.puku/**']},
    fs: {deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/.puku/**','**/*.sqlite*']}
  }
});

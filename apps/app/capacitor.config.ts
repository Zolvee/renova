// capacitor.config.ts
import type { CapacitorConfig } from '@capacitor/cli';

const MODE = process.env.APP_MODE ?? 'dev'; // 'dev' | 'prod'

const config: CapacitorConfig = {
  appId: 'com.renova.app',
  appName: 'Renova',
  webDir: 'public',
  server:
    MODE === 'dev'
      ? {
          url: 'http://172.20.10.3:3000',
          cleartext: true,
        }
      : {},
};

export default config;

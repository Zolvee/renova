import { WebPlugin } from '@capacitor/core';
import type { FormCameraPlugin } from './definitions';

export class FormCameraWeb extends WebPlugin implements FormCameraPlugin {
  async echo(options: { value: string }) {
    return options;
  }

  async start(): Promise<void> {
    console.warn('[FormCamera] start() not implemented on web');
  }

  async stop(): Promise<{ stopped: boolean }> {
    return { stopped: true };
  }
}

import { registerPlugin } from '@capacitor/core';

import type { FormCameraPlugin } from './definitions';

const FormCamera = registerPlugin<FormCameraPlugin>('FormCamera', {
  web: () => import('./web').then((m) => new m.FormCameraWeb()),
});

export * from './definitions';
export { FormCamera };

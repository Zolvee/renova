export interface FormCameraPlugin {
  echo(options: { value: string }): Promise<{ value: string }>;

  start(options?: { camera?: 'front' | 'back' }): Promise<void>;
  stop(): Promise<{ stopped: boolean }>;
}

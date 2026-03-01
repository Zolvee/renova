'use client';

import { useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { Button } from '@renova/ui/components/button';

export function OpenCameraButton() {
  const onOpen = useCallback(async () => {
    if (!Capacitor.isNativePlatform()) return;

    // dynamic import avoids SSR / server bundling issues
    const { FormCamera } =
      await import('@renova/form-camera');
    await FormCamera.start({ camera: 'front' });
  }, []);

  return (
    <Button
      onClick={onOpen}
      className="rounded-xl px-4 py-2"
    >
      Open Camera
    </Button>
  );
}

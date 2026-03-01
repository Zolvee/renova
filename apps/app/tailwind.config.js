import sharedConfig from '@renova/ui/tailwind.config';

/** @type {import('tailwindcss').Config} */
export default {
  presets: [sharedConfig],
  content: [
    './src/**/*.{ts,tsx,js,jsx,mdx}',
    '../../packages/ui/**/*.{ts,tsx,js,jsx,mdx}', // include shared UI
  ],
};

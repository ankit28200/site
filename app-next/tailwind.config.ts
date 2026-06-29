import type { Config } from 'tailwindcss';
import sharedConfig from '../config/tailwind.config';

const config: Config = {
  ...sharedConfig,
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
    '../shared/lib/**/*.{ts,tsx}',
    '../shared/types/**/*.{ts,tsx}',
  ],
};

export default config;

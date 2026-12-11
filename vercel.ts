import type { VercelConfig } from '@vercel/config/v1';

export const config: VercelConfig = {
  framework: 'nextjs',
  buildCommand: 'npm run build',
  functions: {
    'src/app/api/**/*.ts': {
      maxDuration: 60,
    },
  },
};

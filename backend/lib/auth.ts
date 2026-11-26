import { expo } from '@better-auth/expo';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';

import { prisma } from '@/lib/prisma';

const isDev = process.env.NODE_ENV !== 'production';
const envTrustedOrigins = (process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: 'postgresql',
  }),
  baseURL: process.env.BETTER_AUTH_URL ?? 'http://localhost:3000',
  secret: process.env.BETTER_AUTH_SECRET,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
    requireEmailVerification: false,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days total session lifetime
    updateAge: 60 * 60 * 24, // Refresh sliding expiration every 24h when active
    cookieCache: {
      enabled: false, // Always validate against PostgreSQL so revocation/expiry takes effect immediately
    },
  },
  trustedOrigins: [
    'mobile://',
    'http://localhost:8081',
    'http://localhost:3000',
    ...envTrustedOrigins,
    ...(isDev
      ? [
          'http://10.0.2.2:3000',
          'http://localhost:*',
          'http://127.0.0.1:*',
          'http://192.168.*.*:*',
          'exp://',
          'exp://**',
          'exp://192.168.*.*:*/**',
        ]
      : []),
  ],
  plugins: [expo(), nextCookies()],
});

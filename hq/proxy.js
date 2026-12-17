import { NextResponse } from 'next/server';
import { clerkMiddleware } from '@clerk/nextjs/server';
import { missingConfig } from './lib/config.js';

// Only attaches the Clerk session. Authorization happens next to the data (lib/access.js).
const clerk = clerkMiddleware();
export default function proxy(request, event) {
  return missingConfig().length ? NextResponse.next() : clerk(request, event);
}
export const config = { matcher: ['/((?!_next|.*\\.(?:css|js|ico|png|svg|webp)$).*)', '/__clerk/:path*'] };

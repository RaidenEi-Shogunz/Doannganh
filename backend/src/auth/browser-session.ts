import { ForbiddenException } from '@nestjs/common';
import type { Request, Response, CookieOptions } from 'express';

const sessionName = 'qldt_session';
const settings = (): CookieOptions => ({
  httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/api/v1',
});

// The web shell always goes through its own /api proxy. A browser request must
// include the custom header, even for the stream. API clients keep Bearer auth.
function portalRequest(req: Request) {
  const site = req.headers['sec-fetch-site'];
  return req.headers['x-qldt-client'] === 'web' && (!site || site === 'same-origin');
}

export function browserToken(req: Request): string | null {
  if (!portalRequest(req)) return null;
  const prefix = sessionName + '=';
  const pair = req.headers.cookie?.split(';').map(s=>s.trim()).find(s=>s.startsWith(prefix));
  return pair?.slice(prefix.length) || null;
}

export async function startSession<T>(req: Request, res: Response, issue: () => Promise<{accessToken:string;user:T}>) {
  if (req.headers['x-qldt-client'] !== 'web') return issue();
  if (!portalRequest(req)) throw new ForbiddenException('Chỉ đăng nhập qua cổng học vụ cùng nguồn.');
  const result = await issue();
  res.cookie(sessionName,result.accessToken,settings());
  return { user:result.user };
}

export function endSession(res: Response) {
  res.clearCookie(sessionName,settings());
}

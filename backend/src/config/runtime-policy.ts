export function databasePassword(env: NodeJS.ProcessEnv = process.env) {
  const password = env.DB_PASSWORD;
  if (env.NODE_ENV === 'production' && (!password || password.trim().length < 16 || password === 'qldt_dev_pass123')) {
    throw new Error('Cần đặt DB_PASSWORD riêng từ 16 ký tự cho production.');
  }
  return password || undefined;
}

export function corsOrigins(env: NodeJS.ProcessEnv = process.env) {
  const list = (env.CORS_ORIGIN || '').split(',').map(s=>s.trim()).filter(Boolean);
  if (env.NODE_ENV !== 'production' && !list.length) return ['http://localhost:5173','http://localhost:8080'];
  if (!list.length || list.some(origin=>{
    try {
      const url = new URL(origin);
      return url.origin !== origin || !(url.protocol === 'https:' ||
        (url.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname)));
    } catch { return true; }
  })) throw new Error('CORS_ORIGIN cần danh sách nguồn HTTPS hợp lệ hoặc địa chỉ cục bộ.');
  return [...new Set(list)];
}

export function apiDocsEnabled(env: NodeJS.ProcessEnv = process.env) {
  return env.NODE_ENV !== 'production' && env.API_DOCS !== 'false';
}

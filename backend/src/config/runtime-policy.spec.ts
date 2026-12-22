import { apiDocsEnabled, corsOrigins, databasePassword } from './runtime-policy';

describe('Chính sách triển khai', () => {
  const env = { NODE_ENV:'production', DB_PASSWORD:'fixture-value-only-000', CORS_ORIGIN:'https://portal.example.test' };
  it('cần thông tin CSDL cấu hình riêng trên production',()=>{
    expect(databasePassword(env)).toBe(env.DB_PASSWORD);
    expect(()=>databasePassword({NODE_ENV:'production'})).toThrow('DB_PASSWORD');
  });
  it('đóng tài liệu API ở production và cho phép dùng khi phát triển',()=>{
    expect(apiDocsEnabled(env)).toBe(false);
    expect(apiDocsEnabled({NODE_ENV:'development'})).toBe(true);
  });
  it('kiểm tra danh sách nguồn chính xác, chấp nhận cổng demo trên loopback',()=>{
    expect(corsOrigins(env)).toEqual([env.CORS_ORIGIN]);
    expect(corsOrigins({...env,CORS_ORIGIN:'http://localhost:8080'})).toHaveLength(1);
    for(const CORS_ORIGIN of ['','*','http://portal.example.test','https://portal.example.test/login'])
      expect(()=>corsOrigins({...env,CORS_ORIGIN})).toThrow('CORS_ORIGIN');
  });
});

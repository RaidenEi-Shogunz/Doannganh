import type { Request, Response } from 'express';
import { startSession, endSession } from './browser-session';

describe('Phiên của cổng học vụ', () => {
  it('chỉ trả hồ sơ trong JSON và thu hồi cookie đúng phạm vi', async () => {
    const req = {headers: {'x-qldt-client':'web','sec-fetch-site':'same-origin'}} as unknown as Request;
    const cookie = jest.fn();
    const clearCookie = jest.fn();
    const res = {cookie,clearCookie} as unknown as Response;
    const user = {hoTen:'Học viên mẫu'};
    expect(await startSession(req,res,async () => ({accessToken:'fixture',user}))).toEqual({user});
    const policy = {httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/api/v1'};
    expect(cookie).toHaveBeenCalledWith('qldt_session','fixture',policy);
    endSession(res);
    expect(clearCookie).toHaveBeenCalledWith('qldt_session',policy);
  });
});

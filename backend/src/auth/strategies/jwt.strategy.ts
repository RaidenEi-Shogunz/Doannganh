import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersService } from '../../users/users.service';
import { TrangThaiTaiKhoan } from '../../common/enums';
import { browserToken } from '../browser-session';
import { jwtSecret } from '../jwt.config';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly usersService: UsersService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([ExtractJwt.fromAuthHeaderAsBearerToken(),browserToken]),
      algorithms: ['HS256'],
      ignoreExpiration: false,
      secretOrKey: jwtSecret,
    });
  }

  async validate(payload: { sub: string; email: string; vaiTro: string; ver?: number; exp: number }) {
    const user = await this.usersService.findById(payload.sub);
    if (!user || (payload.ver ?? 0) !== user.phienDangNhap) {
      throw new UnauthorizedException('Người dùng không tồn tại hoặc phiên đăng nhập hết hạn');
    }
    if (user.trangThai === TrangThaiTaiKhoan.Locked) {
      throw new UnauthorizedException('Tài khoản đã bị khóa bởi Phòng Đào tạo Sau đại học');
    }
    return {
      maNd: user.maNd,
      sessionVersion: user.phienDangNhap,
      expiresAt: payload.exp * 1000,
      email: user.email,
      hoTen: user.hoTen,
      vaiTro: user.vaiTro,
      hocVien: user.hocVien,
      giangVien: user.giangVien,
    };
  }
}

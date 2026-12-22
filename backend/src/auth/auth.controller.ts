import type { Request, Response } from 'express';
import { startSession, endSession } from './browser-session';
import { Req, Res, Controller, Post, Get, Body, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';
import { Throttle } from '@nestjs/throttler';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @ApiOperation({ summary: 'Đăng ký tài khoản người dùng' })
  @Post('register')
  @Throttle({ default: { limit: 6, ttl: 60000 } })
  async register(@Body() dto: RegisterDto, @Req() req: Request, @Res({passthrough:true}) res: Response) {
    return startSession(req, res, () => this.authService.register(dto));
  }

  @ApiOperation({ summary: 'Đăng nhập hệ thống' })
  @HttpCode(HttpStatus.OK)
  @Post('login')
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({passthrough:true}) res: Response) {
    return startSession(req, res, () => this.authService.login(dto));
  }

  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  async logout(@CurrentUser() user: {maNd:string;sessionVersion:number}, @Res({passthrough:true}) res: Response) {
    await this.authService.logout(user.maNd,user.sessionVersion);
    endSession(res);
  }

  @ApiOperation({ summary: 'Lấy thông tin tài khoản hiện tại' })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('me')
  async getMe(@CurrentUser() user: {maNd:string}) {
    return this.authService.getMe(user.maNd);
  }
}

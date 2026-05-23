import { Body, Controller, Post, Res, Session } from '@nestjs/common';
import { AuthService } from './auth.service';
import type { AuthSession, LoginDto, RegisterDto } from './auth.service';
import { Response } from '@nestjs/common';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  login(@Body() dto: LoginDto, @Session() session?: AuthSession) {
    return this.authService.login(dto, session);
  }

  @Post('logout')
  logout(@Session() session?: AuthSession, @Res({ passthrough: true }) res?: Response) {
    return this.authService.logout(session,res);
  }
}

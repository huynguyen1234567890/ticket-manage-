import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Response,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '../generated/prisma/enums';

export type AuthSession = {
  user?: {
    id: string;
    role: Role;
  };
  save?: (callback: (err?: Error) => void) => void;
  destroy?: (callback: (err?: Error) => void) => void;
};

export type RegisterDto = {
  username: string;
  password: string;
  phone: string;
  email: string;
};

export type LoginDto = {
  username: string;
  password: string;
};

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async register(dto: RegisterDto) {
    const existedUser = await this.prisma.user.findFirst({
      where: {
        OR: [
          { username: dto.username },
          { phone: dto.phone },
          { email: dto.email },
        ],
      },
      select: { id: true },
    });

    if (existedUser) {
      throw new BadRequestException('Username, phone hoặc email đã tồn tại');
    }

    const user = await this.prisma.user.create({
      data: {
        username: dto.username,
        password: dto.password,
        phone: dto.phone,
        email: dto.email,
        role: Role.USER,
      },
      select: {
        id: true,
        username: true,
        phone: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    return {
      message: 'Đăng ký thành công',
      user,
    };
  }

  async login(dto: LoginDto, session?: AuthSession) {
    this.ensureSession(session);

    const user = await this.prisma.user.findFirst({
      where: {
        username: dto.username,
        password: dto.password,
      },
      select: {
        id: true,
        username: true,
        role: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Sai username hoặc password');
    }

    session.user = {
      id: user.id,
      role: user.role,
    };

    await this.saveSession(session);

    return {
      message: 'Đăng nhập thành công',
      user,
    };
  }

  async logout(session?: AuthSession, res?) {
    this.ensureSession(session);

    if (typeof session.destroy !== 'function') {
      delete session.user;
      return { message: 'Đăng xuất thành công' };
    }

    await new Promise<void>((resolve, reject) => {
      session.destroy?.((err?: Error) => {
        if (err) {
          reject(err);
          return;
        }

        resolve();
      });
    });

    res?.clearCookie('ticket.sid');

    return { message: 'Đăng xuất thành công' };
  }

  private ensureSession(session?: AuthSession): asserts session is AuthSession {
    if (!session) {
      throw new InternalServerErrorException('Session chưa được cấu hình');
    }
  }

  private async saveSession(session: AuthSession) {
    if (typeof session.save !== 'function') {
      return;
    }

    await new Promise<void>((resolve, reject) => {
      session.save?.((err?: Error) => {
        if (err) {
          reject(err);
          return;
        }

        resolve();
      });
    });
  }
}

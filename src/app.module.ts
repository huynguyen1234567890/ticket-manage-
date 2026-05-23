import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from '@nestjs/config';
import { RedisModule } from './config/redis.config';
import { PrismaModule } from './prisma/prisma.module';
import { GuardsModule } from './guards/guards.module';
import { APP_GUARD } from '@nestjs/core';
import { RolesGuard } from './guards/role.guards';
import { AuthModule } from './auth/auth.module';
import { ConcertsModule } from './concerts/concerts.module';
import { TicketModule } from './ticket/ticket.module';
import { BookingModule } from './booking/booking.module';
import { RedisSubscriberModule } from './redis-subscriber/redis-subscriber.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true ,envFilePath: '.env'}), // Load file .env
    RedisModule, 
    PrismaModule, 
    GuardsModule, AuthModule, ConcertsModule, TicketModule, BookingModule, RedisSubscriberModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
  
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],

  
})
export class AppModule {}

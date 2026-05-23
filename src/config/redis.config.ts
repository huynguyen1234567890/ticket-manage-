import { Module, Global, OnModuleDestroy, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Global()
@Module({
  providers: [
    {
      provide: 'REDIS_CLIENT',
      useFactory: (configService: ConfigService) => {
        const redisInstance = new Redis({
          host: configService.get<string>('REDIS_HOST', 'localhost'),
          port: configService.get<number>('REDIS_PORT', 6379),
        });

        // 🟢 CÁCH CHECK 1: Thêm log khi kết nối thành công
        redisInstance.on('connect', () => {
          console.log('✅ [Redis] Kết nối thành công tới Server!');
        });

        // 🔴 CÁCH CHECK 2: Thêm log khi kết nối thất bại
        redisInstance.on('error', (err) => {
          console.error('❌ [Redis] Kết nối thất bại hoặc bị mất kết nối:', err.message);
        });

        return redisInstance;
      },
      inject: [ConfigService],
    },
  ],
  exports: ['REDIS_CLIENT'],
})
export class RedisModule implements OnModuleDestroy {
  constructor(@Inject('REDIS_CLIENT') private readonly redisClient: Redis) {}

  onModuleDestroy() {
    this.redisClient.quit();
  }
}
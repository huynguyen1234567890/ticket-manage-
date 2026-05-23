import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { RedisStore } from 'connect-redis';
import session from 'express-session';
import { createClient } from 'redis';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  const redisClient = createClient({
    url:
      configService.get<string>('REDIS_URL') ??
      `redis://${configService.get<string>('REDIS_HOST', 'localhost')}:${configService.get<number>('REDIS_PORT', 6379)}`,
  });

  redisClient.on('error', (err) => {
    console.error('[Redis session] Connection failed:', err.message);
  });

  await redisClient.connect();

  app.use(
    session({
      name: configService.get<string>('SESSION_COOKIE_NAME', 'ticket.sid'),
      secret: configService.get<string>('SESSION_SECRET', 'ticket-session-secret'),
      resave: false,
      saveUninitialized: false,
      store: new RedisStore({
        client: redisClient,
        prefix: configService.get<string>('SESSION_REDIS_PREFIX', 'ticket:sess:'),
      }),
      cookie: {
        httpOnly: true,
        maxAge: Number(
          configService.get<string>('SESSION_MAX_AGE') ?? 1000 * 60 * 60 * 24,
        ),
        sameSite: 'lax',
        secure: configService.get<string>('NODE_ENV') === 'production',
      },
    }),
  );

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();

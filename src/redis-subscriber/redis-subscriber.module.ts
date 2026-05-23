import { Module } from '@nestjs/common';
import { RedisSubscriberService } from './redis-subscriber.service';

@Module({
  providers: [RedisSubscriberService]
})
export class RedisSubscriberModule {}

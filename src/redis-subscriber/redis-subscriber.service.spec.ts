import { Test, TestingModule } from '@nestjs/testing';
import { RedisSubscriberService } from './redis-subscriber.service';

describe('RedisSubscriberService', () => {
  let service: RedisSubscriberService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [RedisSubscriberService],
    }).compile();

    service = module.get<RedisSubscriberService>(RedisSubscriberService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});

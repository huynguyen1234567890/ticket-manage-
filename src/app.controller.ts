import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { Roles } from './guards/decorators/role.decorator';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Roles('USER')
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }
}

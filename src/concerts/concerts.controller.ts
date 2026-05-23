import { Controller, Get, Post, Body, Patch, Param, Delete, Query } from '@nestjs/common';
import { ConcertsService } from './concerts.service';
import { Roles } from '../guards/decorators/role.decorator';
import { Role } from '../generated/prisma/enums';


@Controller('concerts')
export class ConcertsController {
  constructor(private readonly concertsService: ConcertsService) {}

  @Roles(Role.ADMIN)
  @Post()
  create(@Body() body) {
    return this.concertsService.create(body.name, body.startTime, body.location);
  }


  @Roles(Role.ADMIN, Role.USER)
  @Get()
  getAll(@Query() body) {
    const limit = body.limit? Number(body.limit) : null
    return this.concertsService.getlist_concert(body.page, limit?? 10);
  }

  @Roles(Role.ADMIN, Role.USER)
  @Get('/:name')
  getOne(@Param('name') name :string) {
    return this.concertsService.get_concert(name);
  }



  
}

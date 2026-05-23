import { Body, Controller, Post, Get, Query } from '@nestjs/common';
import { BookingService } from './booking.service';
import { Roles } from 'src/guards/decorators/role.decorator';
import { Role } from 'src/generated/prisma/enums';

@Controller('booking')
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  @Roles(Role.ADMIN, Role.USER)
  @Post()
  booking_temp(@Body() body){
    const {userid, concert_name, cnt_ticket, typ_ticket} = body;
    return this.bookingService.book_reservation_temp(userid, concert_name, cnt_ticket, typ_ticket)
  }

  @Roles(Role.ADMIN, Role.USER)
  @Post('/cancel')
  cancel_booking_temp(@Body() body){
    const {userid, concert_name} = body;
    return this.bookingService.cancel_payment(userid, concert_name)
  }

  @Roles(Role.ADMIN, Role.USER)
  @Post('/success')
  success_booking_temp(@Body() body){
    const {userid, concert_name} = body;
    return this.bookingService.success_payment(userid, concert_name)
  }

  @Roles(Role.ADMIN,)
  @Get()
  get_booking(@Query() query){
    const {page, limit, userId} = query;
    return this.bookingService.getAllBookings(page, limit, userId)
  }
}

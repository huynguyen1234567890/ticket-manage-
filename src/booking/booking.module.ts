import { Module } from '@nestjs/common';
import { BookingService } from './booking.service';
import { BookingController } from './booking.controller';
import { TicketModule } from 'src/ticket/ticket.module';

@Module({
  imports:[TicketModule],
  controllers: [BookingController],
  providers: [BookingService],
})
export class BookingModule {}

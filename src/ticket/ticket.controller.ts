import { Body, Controller, Patch } from '@nestjs/common';
import { TicketService } from './ticket.service';
import { Roles } from 'src/guards/decorators/role.decorator';
import { Role } from 'src/generated/prisma/enums';

@Controller('ticket')
export class TicketController {
    constructor(private readonly ticketservice: TicketService){}

    @Roles(Role.ADMIN)
    @Patch()
    update_ticket_count(@Body() body){
        return this.ticketservice.update_tickettype(body.concert_id, body.Ticket_name, body.price, body.totalQuantity)
    }

    
}

import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { Ticket_name } from 'src/generated/prisma/enums';
import { PrismaService } from 'src/prisma/prisma.service';
import Redis from 'ioredis';
import { ConcertsService } from 'src/concerts/concerts.service';
import { Prisma } from 'src/generated/prisma/client';


@Injectable()
export class TicketService {
    constructor(private readonly prisma: PrismaService,
        @Inject('REDIS_CLIENT') private readonly redis: Redis,
    ){}

    async update_tickettype(concert_id: number, typ: Ticket_name, price: number, totalQuantity: number){
        try {
            const ticketType = await this.prisma.ticketType.updateMany({
                where:{
                    concertId: concert_id,
                    name: typ,
                },
                data:{
                    price,
                    totalQuantity, 
                }
            })
            const concert_name= await this.prisma.concert.findUnique({
                where:{
                    id : concert_id
                },
                select:{
                    name: true,
                }
            })
            if( !concert_name){
                throw new BadRequestException('ko co')
            }

            const cacheKey = `concert:detail:${concert_name.name}`;
            await this.redis.del(cacheKey);

            const key1 = `concert:${concert_name.name}:${typ}`
            const isExist = await this.redis.exists(key1);
            // const newData = {
            //     totalQuantity: totalQuantity,
            //     price: price
            // }

            // if (isExist) {
            // // Nếu ĐÃ CÓ: Update giá trị và GIỮ NGUYÊN thời gian hết hạn cũ
            // await this.redis.hset(key1, 'totalQuantity', totalQuantity, 'price', price);
            // } else {
            // // Nếu CHƯA CÓ: Khởi tạo mới hoàn toàn và set TTL mặc định (ví dụ 1800 giây)
            // await this.redis.hset(key1, 'totalQuantity', totalQuantity, 'price', price);
            // }

            await this.redis.hset(key1, 'totalQuantity', totalQuantity, 'price', price);

            if (!isExist) {
                await this.redis.expire(key1, 1800);
            }
            
            
            // await this.consertService.get_concert(concert_name.name)  //ham nay nos day concert len redis

            return ticketType
        } catch (error) {
            throw new BadRequestException(error)
        }
    }

    
    async decrease_ticket_quantity(
        concert_id: number,
        typ: Ticket_name,
        decreaseBy: number,
        tx? : Prisma.TransactionClient
    ) {
        try {

            const prisma = tx? tx: this.prisma;

            if (decreaseBy <= 0) {
                throw new BadRequestException('So luong giam phai > 0');
            }

            const ticketType = await prisma.ticketType.findFirst({
                where: {
                    concertId: concert_id,
                    name: typ,
                },
            });

            if (!ticketType) {
                throw new BadRequestException('Khong tim thay ticket type');
            }

            if (ticketType.totalQuantity < decreaseBy) {
                throw new BadRequestException('Khong du so luong de giam');
            }

            const updated = await prisma.ticketType.update({
                where: {
                    id: ticketType.id,
                },
                data: {
                    totalQuantity: {
                        decrement: decreaseBy,
                    },
                },
            });


            return updated;
        } catch (error) {
            throw new BadRequestException(error);
        }
    }

    async create_many_ticket(arr, tx?: Prisma.TransactionClient){
        const prisma = tx? tx: this.prisma;
        return await prisma.ticket.createMany({
            data: arr
        })
    }

    
}

import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import Redis from 'ioredis';
import { Ticket_name } from 'src/generated/prisma/enums';
import { PrismaService } from 'src/prisma/prisma.service';
import { Prisma } from 'src/generated/prisma/client';
import { TicketService } from 'src/ticket/ticket.service';

@Injectable()
export class BookingService {
    constructor(private readonly prisma: PrismaService,
    @Inject('REDIS_CLIENT') private readonly redis: Redis,
    private readonly ticketService : TicketService,
    ){}

    async book_reservation_temp(userid: string, concert_name: string, cnt_ticket: number, typ_ticket: Ticket_name){
        const check_book_temp = `${userid}:${concert_name}`;
        const isExist = await this.redis.exists(check_book_temp);
        if(isExist){
            const res = await this.redis.get(check_book_temp);
            if(res)
                return JSON.parse(res);
            throw new BadRequestException('ko co key')
        }   

        const key1 = `concert:${concert_name}:${typ_ticket}`
        const huy = await this.redis.hgetall(key1);

        const requested_cnt = cnt_ticket; 

// Đoạn script Lua chạy trực tiếp trên Redis
    const luaScript = `
        -- Lấy số lượng vé hiện tại từ Hash (trường 'totalQuantity')
        local current_quantity = redis.call('HGET', KEYS[1], 'totalQuantity')
        
        -- Nếu không tìm thấy vé hoặc trường totalQuantity không tồn tại
        if not current_quantity then
            return -1
        end
        
        -- Chuyển sang kiểu số trong Lua
        current_quantity = tonumber(current_quantity)
        local requested = tonumber(ARGV[1])
        
        -- Kiểm tra xem số lượng đặt có vượt quá số lượng còn lại không
        if current_quantity < requested then
            return 0 -- Báo lỗi hết vé / không đủ vé
        else
            -- Nếu đủ vé, tiến hành giảm số lượng một cách atomic
            redis.call('HINCRBY', KEYS[1], 'totalQuantity', -requested)
            return 1 -- Thành công
        end
    `;

    // Thực thi Lua Script trong NodeJS (Ví dụ dùng ioredis)
    // Truyền vào: số lượng key (1), tên key1, và số lượng vé muốn mua
    const result = await this.redis.eval(luaScript, 1, key1, requested_cnt);

    if (result === -1) {
        throw new Error("Không tìm thấy thông tin loại vé này!");
    } else if (result === 0) {
        throw new BadRequestException("Hết vé! Số lượng vé còn lại không đủ.");
    } else {
        console.log("Đặt vé tạm thời thành công và đã trừ số lượng trong cache!");
        
        // const current_quantity = parseInt(huy.quantiti, 10);
        const ticket_price = parseInt(huy.price, 10);

        const bookingData = {
            userid,
            concert_name,
            cnt_ticket,
            typ_ticket,
            totalPrice: ticket_price*cnt_ticket,
        };

        await this.redis.set(check_book_temp, JSON.stringify(bookingData), 'EX', 900);
        return bookingData

    }

    
    }

    async cancel_payment(userid: string, concert_name: string){
        const check_book_temp = `${userid}:${concert_name}`;
        const isExist = await this.redis.exists(check_book_temp);
        let ticket_typ;
        let cnt_ticket;
        if(isExist){
            const res = await this.redis.get(check_book_temp);
            if(res){
                
            const o = JSON.parse(res);
            ticket_typ = o.typ_ticket;
            cnt_ticket = o.cnt_ticket;

                
            await this.redis.del(check_book_temp);
            }
               
            else
                throw new BadRequestException('ko co key')
        }  

        const key1 = `concert:${concert_name}:${ticket_typ}`;
        const refundLuaScript = `
            -- Check xem key concert này có tồn tại không
            local is_exist = redis.call('EXISTS', KEYS[1])
            
            if is_exist == 0 then
                return -1 -- Báo lỗi: Không tìm thấy thông tin loại vé này trong kho
            end
            
            -- Lấy số lượng vé trả lại từ tham số truyền vào
            local refund_amount = tonumber(ARGV[1])
            
            -- Dùng HINCRBY với số dương để CỘNG THÊM (tăng lại) số lượng vé vào trường 'quantiti'
            local new_quantity = redis.call('HINCRBY', KEYS[1], 'totalQuantity', refund_amount)
            
            return new_quantity -- Trả về số lượng vé mới sau khi đã cộng vào kho
        `;
        const result = await this.redis.eval(refundLuaScript, 1, key1, cnt_ticket);

        if (result === -1) {
            throw new BadRequestException(`Không tìm thấy loại vé ${ticket_typ} của concert ${concert_name} để hoàn số lượng!`);
        }

        console.log(`Hoàn vé thành công! Số lượng vé trong kho sau khi tăng là: ${result}`);
    }

    async success_payment(userid: string, concert_name: string){
        const check_book_temp = `${userid}:${concert_name}`;
        const isExist = await this.redis.exists(check_book_temp);
        let data_temp
        if (isExist === 1) { 
            const res = await this.redis.get(check_book_temp);
            
            if (res) {
                data_temp = JSON.parse(res);
                await this.redis.del(check_book_temp); // Xóa key sau khi lấy thành công
            } else {
                // Phòng hờ key tồn tại nhưng data bên trong trống rỗng
                throw new BadRequestException('Dữ liệu đặt vé trống');
            }
        } else {
            // 💥 CHUYỂN ELSE RA ĐÂY: Chặn ngay khi không tìm thấy key trong Redis
            throw new BadRequestException('Phiên đặt vé không tồn tại hoặc đã hết hạn');
        }

        console.log(data_temp)

        const res_data = await this.prisma.$transaction( async (tx: Prisma.TransactionClient)=>{

            const concert = await tx.concert.findFirstOrThrow({
                where:{
                    name : concert_name
                },
                select:{
                    id:true
                }
            })
            

            const booking = await tx.booking.create({
                data:{
                    userId : userid,
                    concertId: concert.id,
                    count: data_temp.cnt_ticket,
                    ticket_typ: data_temp.typ_ticket,
                    totalPrice: data_temp.totalPrice
                }
            })

            
            const ticket_type_o = await tx.ticketType.findFirst({
                where:{
                    concertId: concert.id,
                    name: data_temp.typ_ticket
                }
            })

            const danhSachVe = Array.from({ length: data_temp.cnt_ticket }, () => ({
                bookingId: booking.id,       
                ticketTypeId: ticket_type_o?.id, 
                userId: userid,             
                concertId: concert.id,       
                price: ticket_type_o?.price,      
                
            }));

            await this.ticketService.create_many_ticket(danhSachVe, tx);

            await this.ticketService.decrease_ticket_quantity(concert.id, data_temp.typ_ticket, data_temp.cnt_ticket, tx);

            return booking;
        })

        return res_data

    }

    async getAllBookings(page: number = 1, limit: number = 10, userId?: string) {
        // 1. Đảm bảo số trang và số lượng mỗi trang luôn là số dương lớn hơn 0
        const currentPage = Math.max(1, page);
        const currentLimit = Math.max(1, limit);

        // 2. Tính toán số dòng cần bỏ qua (Offset)
        const skip = (currentPage - 1) * currentLimit;

        // 3. Tạo điều kiện lọc (Mẹo: Nếu truyền userId thì lọc theo user, không thì lấy hết)
        const whereCondition: any = {};
        if (userId) {
        whereCondition.userId = userId;
        }

        // 4. Chạy song song 2 câu lệnh: Đếm tổng số bản ghi và Lấy dữ liệu phân trang
        // Việc dùng Promise.all giúp tối ưu hiệu năng đáng kể
        const [totalItems, data] = await Promise.all([
        this.prisma.booking.count({
            where: whereCondition,
        }),
        this.prisma.booking.findMany({
            where: whereCondition,
            skip: skip,          // Bỏ qua bao nhiêu dòng
            take: currentLimit,  // Lấy bao nhiêu dòng
            orderBy: {
            createdAt: 'desc', // Luôn ưu tiên hiển thị đơn hàng mới nhất lên đầu
            },
            // Đổ thêm dữ liệu từ các bảng liên quan (Relation) để hiển thị ở Frontend
            include: {
            concert: {
                select: {
                name: true, // Chỉ lấy các trường cần thiết để nhẹ database
                startTime: true
                },
            },
            // Nếu muốn lấy luôn danh sách vé chi tiết thuộc đơn này thì mở đoạn dưới:
            // tickets: true 
            },
        }),
        ]);

        // 5. Tính toán các thông số phân trang để trả về cho Frontend hiển thị số trang
        const totalPages = Math.ceil(totalItems / currentLimit);

        return {
        meta: {
            totalItems,    // Tổng số đơn hàng thỏa mãn điều kiện
            itemCount: data.length, // Số đơn hàng trong trang hiện tại
            itemsPerPage: currentLimit,
            totalPages,    // Tổng số trang
            currentPage,   // Trang hiện tại
        },
        data, // Mảng danh sách các booking
        };
    }

}

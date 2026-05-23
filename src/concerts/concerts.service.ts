import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import Redis from 'ioredis';
import { ConcertStatus, Ticket_name } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from 'src/generated/prisma/client';


@Injectable()
export class ConcertsService {

  constructor(
    private readonly prisma: PrismaService,
    @Inject('REDIS_CLIENT') private readonly redis: Redis,
  ) {}

  async create(name:string, startTime:Date, location: string) {
    try {

      const concert = await this.prisma.$transaction( async (tx: Prisma.TransactionClient)=>{
        const concert1 = await tx.concert.create({
          data:{
            name,
            startTime,
            location,
            status: ConcertStatus.UPCOMING
          }
        });
        await tx.ticketType.create({
          data:{
            concertId: concert1.id,
            name: Ticket_name.VIP,
            price: 0,
            totalQuantity: 0,
            soldQuantity: 0,
          }
        })
        await tx.ticketType.create({
          data:{
            concertId: concert1.id,
            name: Ticket_name.STANDER,
            price: 0,
            totalQuantity: 0,
            soldQuantity: 0,
          }
        })
        return concert1
      })

      // const concert = await this.prisma.concert.create({
      //   data:{
      //     name,
      //     startTime,
      //     location,
      //     status: ConcertStatus.UPCOMING
      //   }
      // });

      await this.clearConcertOffsetPagingCache();

      return concert;
    } catch (error:any) {
      if (error.code === 'P2002') {
          throw new BadRequestException('concert đã tồn tại');
        // Trả về lỗi 409 Conflict rất chuyên nghiệp
      }
      throw error
    }
    
  }

  private async clearConcertOffsetPagingCache() {
  // Chỉ cần đúng 1 mẫu duy nhất khớp với bên lưu
    const pattern = 'concert:paging:offset:*';
    let cursor = '0';

    do {
      const [nextCursor, keys] = await this.redis.scan(
        cursor,
        'MATCH',
        pattern,
        'COUNT',
        100,
      );

      cursor = nextCursor;

      if (keys.length > 0) {
        // Đổi sang unlink để xóa bất đồng bộ dưới background, tối ưu RAM và CPU
        await this.redis.unlink(...keys);
      }
    } while (cursor !== '0'); // Quét đúng 1 vòng từ đầu đến cuối là xong
  }

  async getlist_concert(page: number, limit: number = 10) {
    const offset = (page - 1) * limit;
    
    // 1. Tạo key chuẩn quy ước: concert:paging:offset:page:<số_trang>:limit:<số_lượng>
    const cacheKey = `concert:paging:offset:page:${page}`;

    try {
      const cachedData = await this.redis.get(cacheKey);

      if (cachedData) {
        return JSON.parse(cachedData);
      }

      const concerts = await this.prisma.concert.findMany({
        skip: offset,
        take: limit,
        orderBy: {
          startTime: 'asc', // Sắp xếp theo thời gian concert diễn ra
        },
        select:{
          name:true,
          startTime: true,
          location: true,
          status: true,
        }
      });

      if (concerts.length > 0) {
        await this.redis.set(
          cacheKey,
          JSON.stringify(concerts), // Biến mảng thành chuỗi string để lưu vào Redis
          'EX',
          1800, 
        );
      }

      return concerts;

    } catch (error) {
      // Nếu có lỗi xảy ra với Redis (ví dụ sập Redis), ta vẫn nên cho code chạy tiếp xuống DB 
      // để đảm bảo ứng dụng không bị chết (Cơ chế Fallback)
      console.error('Redis Cache Error: ', error);
      
      return await this.prisma.concert.findMany({
        skip: offset,
        take: limit,
        orderBy: { startTime: 'asc' },
      });
    }
  }

  // async get_concert1(concert_name: string){
  //   const cacheKey = `concert:detail:${concert_name}`;

  //   try {
  //     const cachedata = await this.redis.get(cacheKey);

  //     if (cachedata) {
  //       await this.redis.expire(cacheKey, 1800);
  //       return JSON.parse(cachedata);
  //     }

  //     const concert = await this.prisma.concert.findUnique({
  //       where:{
  //         name : concert_name,
  //       },
  //       select:{
  //         id:true,
  //         name:true,
  //         startTime:true,
  //         location: true,
  //         status: true,
  //       }
  //     })

  //     if(!concert){
  //       throw new BadRequestException('ko co concert')
  //     }

  //     const ticket = await this.prisma.ticketType.findMany({
  //       where:{
  //         concertId: concert?.id
  //       }
  //     })

  //     const {id, ...data} = concert;
  //     const res_data = {
  //       ...concert,
  //       type_ticket: ticket
  //     }

  //     await this.redis.set(
  //         cacheKey,
  //         JSON.stringify(res_data), // Biến mảng thành chuỗi string để lưu vào Redis
  //         'EX',
  //         1800, 
  //       );

  //     return res_data
  //   } catch (error) {
  //     throw new BadRequestException(error)
  //   }

  // }

  async get_concert(concert_name: string) {
    const cacheKey = `concert:detail:${concert_name}`;
    const cacheKey1 = `concert:${concert_name}:${Ticket_name.VIP}`;
    const cacheKey2 = `concert:${concert_name}:${Ticket_name.STANDER}`;

    try {
      // 1. Thử lấy đồng thời dữ liệu từ cả 3 key trong Redis để tối ưu performance
      const [cachedata, cachedKey1, cachedKey2] = await Promise.all([
        this.redis.get(cacheKey),
        this.redis.hgetall(cacheKey1),
        this.redis.hgetall(cacheKey2),
      ]);

      // Nếu đã có đầy đủ cache của cả 3 keys
      if (cachedata && cachedKey1 && cachedKey2) {
        // Gia hạn thời gian cho cả 3 keys (Slide Window Cache)
        await Promise.all([
          this.redis.expire(cacheKey, 1800),
          this.redis.expire(cacheKey1, 1800),
          this.redis.expire(cacheKey2, 1800),
        ]);

        // Gộp data từ cache lại và trả về
        return {
          ...JSON.parse(cachedata),
          VIP: { totalQuantity: cachedKey1.totalQuantity, price: cachedKey1.price },
          STANDER: { totalQuantity: cachedKey2.totalQuantity, price: cachedKey2.price },
        };
      }

      // 2. Nếu thiếu cache (hoặc chưa có), tiến hành truy vấn Database
      const concert = await this.prisma.concert.findUnique({
        where: { name: concert_name },
        select: {
          id: true,
          name: true,
          startTime: true,
          location: true,
          status: true,
        },
      });

      if (!concert) {
        throw new BadRequestException('ko co concert');
      }

      const dataKey1 = await this.prisma.ticketType.findFirst({
        where: { concertId: concert.id, name: Ticket_name.VIP },select:{ totalQuantity:true, price: true}
      });

      const dataKey2 = await this.prisma.ticketType.findFirst({
        where: { concertId: concert.id, name: Ticket_name.STANDER },select:{ totalQuantity:true, price: true}
      });

      
      const res_data = {
        ...concert,
        // type_ticket: ticket,
      };

      if (!dataKey1 || !dataKey2) {
          throw new BadRequestException('ko co ticket VIP');
      }


      // 3. Khởi tạo / Set lại cache đồng thời cho cả 3 keys
      await Promise.all([
        this.redis.set(cacheKey, JSON.stringify(res_data), 'EX', 1800),
        this.redis.hset(cacheKey1, 'totalQuantity', dataKey1.totalQuantity, 'price', dataKey1.price),
        this.redis.hset(cacheKey2, 'totalQuantity', dataKey2.totalQuantity, 'price', dataKey2.price),
      ]);

      // 4. Response trả về gộp chung cả data chính lẫn key1, key2
      return {
        ...res_data,
        VIP: dataKey1,
        STANDER: dataKey2,
      };

    } catch (error:any) {
      // Tránh việc wrap BadRequestException lồng nhau nếu error đã là một Exception
      if (error instanceof BadRequestException) throw error;
      throw new BadRequestException(error.message || error);
    }
  }
}

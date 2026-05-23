


# Project setup
```bash
$ npm install
```

# Khởi tạo docker cần thiết
```bash
$ docker-compose up -d
```

# tạo DB
```bash
$ npx prisma migrate dev
```

# tạo mấy cái cần thiết để gen code
```bash
$ npx prisma generate 
```

# tạo tk admin
```bash
$ npx prisma db seed
```

# Compile and run the project
```bash
$ npm run start:dev
```


# DATABASE
Có thể xem kĩ hơn ở trong file ./prisma/schema.prisma

![Sơ đồ kiến trúc hệ thống](./ticket-concert.png)

## Mô tả:
Về các thực thể thì như trên hình.

* User : chứa thông tin người dùng
* Concert: chứa thông tin về concert
* TicketType : chứa thông tin về các loại vé của concert( loại vé được lưu trong trường name, totalquantity là số lượng vé chưa được bán)
* Ticket: chứa thông tin về vé ( chỉ xuất hiện sau khi người dùng đã thanh toán)
* Booking : chứa thông tin về bill đã thanh toán
* voucher: 

# Ý tưởng giải quyết vấn đề:
* Sử dụng redis để lưu dữ liệu, giảm tải cho DB
* Lưu số lượng vé từng loại của mỗi concert vào redis với key `concert:${concert_name}:${Ticket_name.VIP}`;
  * Khi user gửi request đặt chỗ đến server, server sẽ kiểm tra thử trong redis có booking tạm chưa
  * Nếu chưa có thì sẽ kiểm tra số lượng vé đang còn trong redis
    * Nếu vượt quá số lượng sẽ trả về ko đủ.
    * Nếu đủ số lượng sẽ tạo 1 cái booking tạm lưu vào redis ( được set TTL 15p tránh việc dành slot) và trừ đi số vé trên redis( trong db vân giữ nguyên)
    * Nếu hủy thanh toán hoặc hết thời gian thì sẽ hủy cái booking tạm và hoàn lại số lượng vé
    * Nếu thanh toán thành công thì mới lưu vào DB và lưu những bảng liên quan
* Sử dụng paging, tìm kiếm bằng index để tối ưu thời gian truy xuất

# Giải quyết được vấn đề overselling, retry request và số lượng tăng đột biến của traffic
  

## Đã hoàn thành được
* Xem danh sách concert
* Xem các hạng vé và giá vé
* Đặt vé
* Theo dõi trạng thái đặt vé ( vì thiết kế như trên nên sẽ không có trạng thái dặt vé)

* Quản lý / phát hành vé concert mới
* Kiểm tra tình trạng còn vé
* Theo dõi các vé đã tahnh toán


## Chưa hoàn thành được
* voucher
* Còn sót nhiều bug
* Khi hết TTL của cái booking tạm chưa hoàn lại vé redis dược

# API DOCUMENT



# API Document

Base URL:

```txt
http://localhost:3000
```

Authentication dùng session cookie. Sau khi đăng nhập thành công, server lưu:

```json
{
  "user": {
    "id": "user-id",
    "role": "USER"
  }
}
```

Cookie mặc định:

```txt
ticket.sid
```

Role hợp lệ:

```txt
USER
ADMIN
```

Ticket type hợp lệ:

```txt
VIP
STANDER
```

## Auth

### Register

```http
POST /auth/register
```

Request body:

```json
{
  "username": "user01",
  "password": "123456",
  "phone": "0900000000",
  "email": "user01@example.com"
}
```

Response:

```json
{
  "message": "Đăng ký thành công",
  "user": {
    "id": "uuid",
    "username": "user01",
    "phone": "0900000000",
    "email": "user01@example.com",
    "role": "USER",
    "createdAt": "2026-05-18T00:00:00.000Z"
  }
}
```

Errors:

```txt
400 Username, phone hoặc email đã tồn tại
```

### Login

```http
POST /auth/login
```

Request body:

```json
{
  "username": "user01",
  "password": "123456"
}
```

Response:

```json
{
  "message": "Đăng nhập thành công",
  "user": {
    "id": "uuid",
    "username": "user01",
    "role": "USER"
  }
}
```

Notes:

```txt
Set-Cookie: ticket.sid=...
```

Errors:

```txt
401 Sai username hoặc password
500 Session chưa được cấu hình
```

### Logout

```http
POST /auth/logout
```

Auth:

```txt
Required: session cookie
```

Response:

```json
{
  "message": "Đăng xuất thành công"
}
```

## Concerts

### Create Concert

```http
POST /concerts
```

Auth:

```txt
Required role: ADMIN
```

Request body:

```json
{
  "name": "concert-a",
  "startTime": "2026-06-01T20:00:00.000Z",
  "location": "Ho Chi Minh City"
}
```

Response:

```json
{
  "id": 1,
  "name": "concert-a",
  "startTime": "2026-06-01T20:00:00.000Z",
  "location": "Ho Chi Minh City",
  "status": "UPCOMING",
  "createdAt": "2026-05-18T00:00:00.000Z",
  "updatedAt": "2026-05-18T00:00:00.000Z"
}
```

Notes:

```txt
Khi tạo concert, hệ thống tạo sẵn 2 ticket type VIP và STANDER với price = 0, totalQuantity = 0.
Sau khi tạo thành công, Redis cache paging concert dạng offset sẽ bị xoá.
```

Errors:

```txt
400 concert đã tồn tại
403 Không có quyền ADMIN
```

### Get Concert List

```http
GET /concerts?page=1&limit=10
```

Auth:

```txt
Required role: USER hoặc ADMIN
```

Query params:

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| page | number | yes | none | Số trang |
| limit | number | no | 10 | Số item mỗi trang |

Response:

```json
[
  {
    "name": "concert-a",
    "startTime": "2026-06-01T20:00:00.000Z",
    "location": "Ho Chi Minh City",
    "status": "UPCOMING"
  }
]
```

Cache:

```txt
Redis key: concert:paging:offset:page:{page}
TTL: 1800 seconds
```

### Get Concert Detail

```http
GET /concerts/:name
```

Auth:

```txt
Required role: USER hoặc ADMIN
```

Path params:

| Name | Type | Description |
| --- | --- | --- |
| name | string | Tên concert |

Response:

```json
{
  "id": 1,
  "name": "concert-a",
  "startTime": "2026-06-01T20:00:00.000Z",
  "location": "Ho Chi Minh City",
  "status": "UPCOMING",
  "VIP": {
    "totalQuantity": 100,
    "price": 1000000
  },
  "STANDER": {
    "totalQuantity": 200,
    "price": 500000
  }
}
```

Cache:

```txt
concert:detail:{concert_name}
concert:{concert_name}:VIP
concert:{concert_name}:STANDER
TTL: 1800 seconds
```

Errors:

```txt
400 ko co concert
400 ko co ticket VIP
```

## Ticket

### Update Ticket Type

```http
PATCH /ticket
```

Auth:

```txt
Required role: ADMIN
```

Request body:

```json
{
  "concert_id": 1,
  "Ticket_name": "VIP",
  "price": 1000000,
  "totalQuantity": 100
}
```

Response:

```json
{
  "count": 1
}
```

Notes:

```txt
Update price và totalQuantity của ticket type theo concert_id + Ticket_name.
Xoá cache detail concert.
Update Redis hash concert:{concert_name}:{Ticket_name}.
```

Errors:

```txt
400 ko co
403 Không có quyền ADMIN
```

## Booking

Vì ý tưởng là user muốn vào tới đây đều phải trải qua bước truy cập vào concert( khi đó sẽ đưuọc tự động làm mới lại các key trên redis) nên chưa xử lí lỗi

Nếu lỗi hãy chạy api này trc để lưu key GET /concerts/:name

### Create Temporary Booking

```http
POST /booking
```

Auth:

```txt
Required role: USER hoặc ADMIN
```

Request body:

```json
{
  "userid": "uuid",
  "concert_name": "concert-a",
  "cnt_ticket": 2,
  "typ_ticket": "VIP"
}
```

Response:

```json
{
  "userid": "uuid",
  "concert_name": "concert-a",
  "cnt_ticket": 2,
  "typ_ticket": "VIP",
  "totalPrice": 2000000
}
```

Notes:

```txt
Temporary booking được lưu trong Redis với key {userid}:{concert_name}.
TTL: 900 seconds.
Số lượng vé trong Redis hash concert:{concert_name}:{typ_ticket} bị trừ bằng Lua script atomic.
Nếu user đã có booking tạm cho concert đó, API trả lại booking tạm hiện có.
```

Errors:

```txt
400 Hết vé! Số lượng vé còn lại không đủ.
500 Không tìm thấy thông tin loại vé này!
```

### Cancel Temporary Booking

```http
POST /booking/cancel
```

Auth:

```txt
Required role: USER hoặc ADMIN
```

Request body:

```json
{
  "userid": "uuid",
  "concert_name": "concert-a"
}
```

Response:

```txt
No response body
```

Notes:

```txt
Xoá Redis key {userid}:{concert_name}.
Hoàn lại số lượng vé vào Redis hash concert:{concert_name}:{typ_ticket}.
```

Errors:

```txt
400 ko co key
400 Không tìm thấy loại vé {ticket_typ} của concert {concert_name} để hoàn số lượng!
```

### Confirm Payment

```http
POST /booking/success
```

Auth:

```txt
Required role: USER hoặc ADMIN
```

Request body:

```json
{
  "userid": "uuid",
  "concert_name": "concert-a"
}
```

Response:

```json
{
  "id": "booking-uuid",
  "userId": "uuid",
  "concertId": 1,
  "voucherId": null,
  "count": 2,
  "ticket_typ": "VIP",
  "totalPrice": 2000000,
  "paidAt": "2026-05-18T00:00:00.000Z",
  "createdAt": "2026-05-18T00:00:00.000Z",
  "updatedAt": "2026-05-18T00:00:00.000Z"
}
```

Notes:

```txt
Lấy booking tạm từ Redis.
Xoá booking tạm.
Tạo Booking trong DB.
Tạo nhiều Ticket tương ứng số lượng vé.
Giảm totalQuantity trong DB.
```

Errors:

```txt
400 Phiên đặt vé không tồn tại hoặc đã hết hạn
400 Dữ liệu đặt vé trống
```

### Get Booking List

```http
GET /booking?page=1&limit=10&userId=uuid
```

Auth:

```txt
Required role: ADMIN
```

Query params:

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| page | number | no | 1 | Số trang |
| limit | number | no | 10 | Số item mỗi trang |
| userId | string | no | none | Lọc booking theo user |

Response:

```json
{
  "meta": {
    "totalItems": 1,
    "itemCount": 1,
    "itemsPerPage": 10,
    "totalPages": 1,
    "currentPage": 1
  },
  "data": [
    {
      "id": "booking-uuid",
      "userId": "uuid",
      "concertId": 1,
      "voucherId": null,
      "count": 2,
      "ticket_typ": "VIP",
      "totalPrice": 2000000,
      "paidAt": "2026-05-18T00:00:00.000Z",
      "createdAt": "2026-05-18T00:00:00.000Z",
      "updatedAt": "2026-05-18T00:00:00.000Z",
      "concert": {
        "name": "concert-a",
        "startTime": "2026-06-01T20:00:00.000Z"
      }
    }
  ]
}
```

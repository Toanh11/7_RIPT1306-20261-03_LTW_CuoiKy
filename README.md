# ANT Cinema – Website đặt vé xem phim

## 1. Chức năng

**Khách (chưa đăng nhập)**
- Xem phim đang chiếu và sắp chiếu, tìm theo tên, lọc theo thể loại và ngày chiếu, phân trang ở server.
- Xem chi tiết phim: trailer YouTube nhúng, thời lượng, các suất chiếu theo ngày.
- Xem lịch chiếu, bảng giá vé, khuyến mãi. Đăng ký, đăng nhập, quên mật khẩu bằng OTP email.

**Thành viên**
- Chọn suất, chọn ghế trên sơ đồ phòng (ghế thường, VIP, ghế đang giữ và đã bán có trạng thái khác nhau, tối đa 8 ghế mỗi lần).
- Giữ ghế 5 phút có đồng hồ đếm ngược. Hết giờ thì bỏ chọn ghế và quay về trang chủ.
- Chọn combo, áp mã giảm giá, nhập thông tin nhận vé, xem tổng tiền, xác nhận đặt vé.
- Xem lịch sử vé, vé có mã QR, hủy vé trước giờ chiếu 2 tiếng. Cập nhật hồ sơ và đổi mật khẩu.
- Ghế đang giữ/đã bán cập nhật theo thời gian thực bằng Socket.IO.

**Admin**
- Quản lý phim, phòng chiếu (số hàng, số ghế mỗi hàng, hàng VIP), suất chiếu (chặn chồng giờ trong cùng phòng), combo, mã giảm giá.
- Thống kê doanh thu theo phim và theo ngày (Aggregation Pipeline), kèm biểu đồ.
- Check-in vé tại rạp bằng quét QR hoặc nhập mã vé.

---

## 2. Công nghệ

| Lớp | Công nghệ |
| --- | --- |
| Client | React 19, Vite 8, React Router 7, Redux Toolkit, Context API, Axios, Tailwind CSS 4 + CSS riêng, Socket.IO client, `qrcode.react`, `html5-qrcode`, `lucide-react` |
| Server | Node.js (ES Modules), Express 5, Mongoose 9, Joi, JWT, bcryptjs, Multer, node-cron, Socket.IO, Nodemailer, express-rate-limit |
| Cơ sở dữ liệu | MongoDB Atlas (transaction, index, Aggregation Pipeline) |
| Kiểm thử | `node --test` (server), Vitest (client) |

---

## 3. Cấu trúc thư mục

```
7_RIPT1306-20261-03_LTW_CuoiKy/
├── client/
│   ├── public/            # favicon, logo, ảnh bảng giá vé (/gia-ve.png)
│   └── src/
│       ├── components/    # component dùng lại (SeatMap, MovieCard, FilterBar, BarChart, AreaChart, QrScanner...)
│       │   └── booking/   # ComboStep, ConfirmStep, OrderSummary, StepIndicator
│       ├── context/       # AuthContext, ThemeContext
│       ├── hooks/         # useFetch, useDebounce, useCountdown, useSeatMap, useAuth, useTheme, useNotify, useToast
│       ├── layouts/       # MainLayout, AdminLayout (dùng <Outlet/>)
│       ├── pages/         # các trang khách/thành viên + AdminShowtimesPage, AdminStatsPage, AdminCombosPage, AdminCheckInPage
│       │   └── admin/     # AdminHomePage, MovieListPage, MovieFormPage, RoomListPage, RoomFormPage, VoucherListPage, VoucherFormPage
│       ├── services/      # gọi API (api.js là instance Axios dùng chung, socket.js kết nối Socket.IO)
│       ├── store/         # Redux Toolkit (bookingSlice)
│       └── App.jsx        # định nghĩa route và phân quyền
└── server/
    ├── app.js, server.js
    └── src/
        ├── routes/        # định tuyến tài nguyên dưới tiền tố /api
        ├── controllers/   # nhận request, trả response
        ├── services/      # xử lý nghiệp vụ
        ├── repositories/  # truy vấn MongoDB
        ├── models/        # schema & index Mongoose
        ├── validators/    # schema kiểm tra dữ liệu Joi
        ├── middlewares/   # auth, validate, rateLimiter, upload, logger, notFound, errorHandler
        ├── jobs/          # releaseExpiredHolds.job.js (nhả ghế hết hạn giữ mỗi phút)
        ├── scripts/       # seed.js, importMovies.js, seedShowtimes.js, checkRevenue.js, migrateSchema.js, checkShowtimeIndexes.js
        ├── utils/         # AppError, auth, pickFields, pricing
        └── config/        # database.js, socket.js, booking.js
```

Một request đi qua: `route → middleware (xác thực, phân quyền, giới hạn tần suất, kiểm tra dữ liệu) → controller → service → repository → model → MongoDB`.

---

## 4. Yêu cầu trước khi chạy

- Node.js 20 trở lên và npm.
- Tài khoản **MongoDB Atlas** (hoặc MongoDB local chạy replica set, xem ghi chú bên dưới).
- (Tuỳ chọn) khóa **TMDB API** để nạp phim mẫu: tạo tại https://www.themoviedb.org/settings/api.

> Đặt vé, hủy vé và hủy suất dùng **transaction** của MongoDB. Atlas hỗ trợ sẵn. Với MongoDB local, phải chạy như replica set: khởi động `mongod --replSet rs0`, rồi chạy `rs.initiate()` một lần trong `mongosh`.

---

## 5. Cài đặt và chạy

### 5.1. Server

```bash
cd server
npm install
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
```

Mở `server/.env` và điền giá trị (xem bảng biến môi trường ở mục 6), sau đó:

```bash
npm run dev          # chạy khi phát triển (nodemon tự khởi động lại khi sửa code)
# hoặc
npm run start:prod   # chạy bình thường bằng node (dùng khi triển khai)
```

Server chạy ở `http://localhost:3000` (theo `PORT=3000` trong `.env`). Kiểm tra: mở `http://localhost:3000/api/health`, thấy `{"status":"ok","message":"Thành công"}` là được.

### 5.2. Client

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

Trong `client/.env`:

```env
VITE_API_URL=http://localhost:3000/api
VITE_SOCKET_URL=http://localhost:3000
```

Mở `http://localhost:5173`. Nếu để trống `VITE_API_URL`, client mặc định gọi `http://localhost:3000/api`.

Các lệnh khác ở `client/`: `npm run build` (đóng gói), `npm run lint` (chạy `oxlint`), `npm test` (chạy `vitest run`).

---

## 6. Biến môi trường (`server/.env`)

**Không bao giờ commit file `.env`** (đã nằm trong `.gitignore`). Chỉ commit `.env.example`.

| Biến | Bắt buộc | Ý nghĩa |
| --- | --- | --- |
| `PORT` | Không | Cổng server. Mặc định `5000` nếu không đặt, nên đặt `3000` cho khớp client |
| `MONGODB_URI` | **Có** | Chuỗi kết nối MongoDB Atlas, ví dụ `mongodb+srv://<user>:<password>@<cluster>/<dbname>` |
| `ACCESS_TOKEN_SECRET` | **Có** | Chuỗi bí mật ký access token. Dùng chuỗi dài, ngẫu nhiên |
| `REFRESH_TOKEN_SECRET` | **Có** | Chuỗi bí mật ký refresh token, **khác** chuỗi trên |
| `ACCESS_TOKEN_EXPIRY` | Không | Hạn access token, ví dụ `15m`, `1d`. Mặc định `1d` |
| `REFRESH_TOKEN_EXPIRY` | Không | Hạn refresh token. Mặc định `7d` |
| `CLIENT_ORIGIN` | Không | Địa chỉ client cho CORS, nhiều địa chỉ cách nhau bằng dấu phẩy. Mặc định `http://localhost:5173` |
| `EMAIL_VERIFICATION_ENABLED` | Không | `true` thì bắt buộc xác thực email bằng OTP khi đăng ký. Để `false` khi demo |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Khi bật email | Cấu hình gửi email OTP (mã OTP có hiệu lực 6 phút) |
| `REFRESH_COOKIE_SAME_SITE` | Không | `lax` (mặc định khi chạy local) hoặc `none` (khi client và server khác domain ở production) |
| `RUN_CRON` | Không | Đặt `false` ở các instance phụ nếu triển khai nhiều instance để tránh chạy trùng cron dọn ghế |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | **Có** (khi chạy seed) | Email và mật khẩu (tối thiểu 6 ký tự) tài khoản admin (`Quản trị viên`) |
| `SEED_MEMBER_1_EMAIL`, `SEED_MEMBER_1_PASSWORD` | **Có** (khi chạy seed) | Email và mật khẩu (tối thiểu 6 ký tự) tài khoản `Thành viên 1` |
| `SEED_MEMBER_2_EMAIL`, `SEED_MEMBER_2_PASSWORD` | **Có** (khi chạy seed) | Email và mật khẩu (tối thiểu 6 ký tự) tài khoản `Thành viên 2` |
| `TMDB_API_KEY` | Khi nạp phim | Khóa TMDB (API Key v3 hoặc Read Access Token Bearer) |

Biến `client/.env`: `VITE_API_URL` (địa chỉ API), `VITE_SOCKET_URL` (địa chỉ Socket.IO, mặc định suy ra từ `VITE_API_URL`).

---

## 7. Dữ liệu mẫu và tài khoản demo

Chạy **theo đúng thứ tự** sau, trong thư mục `server/`:

```bash
# Bước 1: tạo 3 tài khoản (admin, member 1, member 2), 2 phòng chiếu mẫu và 2 combo mẫu
npm run seed

# Bước 2: nạp phim từ TMDB (cần TMDB_API_KEY), mặc định 5 trang (~100 phim phổ biến)
node src/scripts/importMovies.js          # thêm phim chưa có
node src/scripts/importMovies.js --dry    # chỉ xem trước, không ghi database
node src/scripts/importMovies.js --update # ghi đè phim đã có

# Bước 3: tạo suất chiếu (7 ngày tới, 5 khung giờ 10h/13h/16h/19h/22h mỗi ngày) và sinh ghế cho từng suất
node src/scripts/seedShowtimes.js
```

Các script đều **chạy lại được** mà không tạo trùng. Chỉ cần chạy **một lần cho mỗi database**: nếu cả nhóm dùng chung một database Atlas thì một người chạy là đủ, những người còn lại chỉ cần `git pull`. Mỗi người dùng database riêng thì tự chạy trên database của mình.

> Phải chạy bước 1 trước bước 3, vì suất chiếu cần có phòng chiếu (`Phòng 1`, `Phòng 2`). Suất chiếu chưa có ghế sẽ làm trang chọn ghế báo lỗi 404; `seedShowtimes.js` đã tự động sinh ghế bổ sung cho các suất sắp chiếu còn thiếu ghế.

### Tài khoản demo

Trong `server/src/scripts/seed.js`, tài khoản **không gắn cứng trong mã nguồn** mà được khởi tạo từ 6 biến `SEED_*` trong `server/.env` (script kiểm tra đủ cả 3 tài khoản và email không trùng nhau). Bỏ dấu `#` ở các dòng `SEED_MEMBER_*` trong `server/.env` và đặt giá trị sau trước khi chạy `npm run seed`:

| Vai trò (`role`) | Tên hiển thị | Email | Mật khẩu |
| --- | --- | --- | --- |
| Admin (`admin`) | Quản trị viên | `admin@antcinema.local` | `Admin@123456` |
| Thành viên 1 (`member`) | Thành viên 1 | `member1@antcinema.local` | `Member@123456` |
| Thành viên 2 (`member`) | Thành viên 2 | `member2@antcinema.local` | `Member@123456` |
| Khách | _(không cần đăng nhập)_ | | |

> Đây chỉ là mật khẩu demo. **Không dùng lại** cho môi trường thật, và nếu triển khai công khai thì đổi sang mật khẩu khác.

### Lệnh hỗ trợ khác

```bash
node src/scripts/checkRevenue.js          # cộng doanh thu trực tiếp từ database, đối chiếu với API thống kê
node src/scripts/checkShowtimeIndexes.js  # kiểm tra executionStats và index của collection showtimes/movies
npm run migrate:schema                    # chuyển database cũ sang schema mới (sao lưu trước khi chạy)
npm test                                  # chạy toàn bộ unit/integration test server (node --test)
```

---

## 8. Danh sách API

Tiền tố `/api`. Mọi lỗi trả JSON `{ success: false, message }` (riêng lỗi xác thực trả `{ message }`). Lỗi kiểm tra dữ liệu trả thêm `errors: [{ field, message }]`.

Ký hiệu vai trò: **K** = khách, **TV** = thành viên (`member`), **AD** = admin (`admin`).

### Xác thực và hồ sơ (`/auth`, `/profile`)

| Method | URL | Vai trò | Mã trạng thái |
| --- | --- | --- | --- |
| POST | `/auth/register` | K | 201, 400, 409 |
| POST | `/auth/login` | K | 200, 400, 401 |
| POST | `/auth/verify-email` | K | 200, 400 |
| POST | `/auth/resend-otp` | K | 200, 429 |
| POST | `/auth/refresh` | K (có cookie `refreshToken` + header `Authorization` đã hết hạn) | 200, 400, 401, 409 |
| POST | `/auth/logout` | TV, AD | 200, 400, 401 |
| POST | `/auth/forgot-password` | K | 200, 429 |
| POST | `/auth/verify-reset-otp` | K | 200, 400 |
| POST | `/auth/reset-password` | K | 200, 400 |
| GET | `/auth/me` | TV, AD | 200, 401 |
| GET, PATCH | `/profile`, `/profile/password` | TV, AD | 200, 400, 401 |

### Phim, phòng chiếu, suất chiếu

| Method | URL | Vai trò | Mã trạng thái |
| --- | --- | --- | --- |
| GET | `/movies?search=&genre=&status=&date=&page=&limit=` | K | 200, 400 |
| GET | `/movies/genres` | K | 200 |
| GET | `/movies/:id` | K | 200, 400, 404 |
| POST, PUT, DELETE | `/movies`, `/movies/:id` | AD | 201/200, 400, 401, 403, 404, 409 |
| GET, POST, PUT, DELETE | `/rooms`, `/rooms/:id` | AD | 200/201, 400, 401, 403, 404, 409 |
| GET | `/showtimes?movieId=&roomId=&date=` | K | 200, 400 |
| GET | `/showtimes?includePast=true` | AD (khách gửi tham số này vẫn chỉ thấy suất sắp chiếu) | 200 |
| GET | `/showtimes/:id` | K | 200, 404 |
| GET | `/showtimes/:id/seats` | K | 200, 404 |
| POST | `/showtimes` | AD | 201, 400, 404, **409** (chồng giờ) |
| PUT | `/showtimes/:id` | AD | 200, 400, 404, 409 |
| DELETE | `/showtimes/:id` | AD (hủy suất, hoàn lượt voucher, hủy vé và đơn liên quan) | 200, 404, 409 |

### Đặt vé, vé, combo, mã giảm giá

| Method | URL | Vai trò | Mã trạng thái |
| --- | --- | --- | --- |
| PUT | `/bookings/hold` | TV | 200, 400, **409** (ghế đã có người đặt/giữ, kèm `conflictSeats`) |
| GET | `/bookings/:bookingId`, `/:bookingId/seats` | TV (chủ đơn) | 200, 404 |
| PUT | `/bookings/:bookingId/combos` | TV | 200, 400, 409 |
| POST, DELETE | `/bookings/:bookingId/voucher` | TV | 200, 400, 409 |
| POST | `/bookings/:bookingId/confirm` | TV | 200, 400, 409 |
| POST | `/bookings/:bookingId/cancel` | TV | 200, 409 |
| GET | `/bookings/my-tickets` | TV | 200 |
| DELETE | `/bookings/my-tickets/:id` | TV | 200, 404, 409 |
| GET | `/tickets/me` | TV | 200 |
| GET | `/tickets/:ticketId`, `/bookings/:bookingId/tickets` | TV (chủ vé / admin) | 200, 404 |
| PATCH | `/tickets/:ticketId/cancel` | TV (trước giờ chiếu 2 tiếng) | 200, 404, 409 |
| GET | `/tickets/verify/:ticketCode` (tra cứu vé) | AD | 200, 404 |
| PATCH | `/tickets/verify/:ticketCode` (check-in) | AD | 200, 404, **409** (vé đã dùng, đã hủy hoặc suất đã kết thúc) |
| GET | `/combos` (`?all=true` chỉ admin) | K | 200 |
| POST, PUT, DELETE | `/combos`, `/combos/:id` | AD | 201/200, 400, 404, 409 |
| POST | `/vouchers/validate` | TV, AD | 200, 400 |
| GET | `/vouchers/available` | TV, AD | 200 |
| GET, POST, PUT, DELETE | `/vouchers`, `/vouchers/:id` | AD | 200/201, 400, 404 |

### Thống kê và tải ảnh

| Method | URL | Vai trò | Mã trạng thái |
| --- | --- | --- | --- |
| GET | `/stats/revenue?from=YYYY-MM-DD&to=YYYY-MM-DD` | AD | 200, 400, 401, 403 |
| POST | `/uploads` (form-data field `image`: JPG, PNG, WebP, tối đa 2 MB) | AD | 201, 400, 401, 403 |
| GET | `/uploads/files/:filename` | K | 200, 404 |
| GET | `/health` | K | 200 |

### Ma trận phân quyền

| Chức năng | Khách | Thành viên | Admin |
| --- | :-: | :-: | :-: |
| Xem phim, suất chiếu, combo, giá vé | ✓ | ✓ | ✓ |
| Giữ ghế, đặt vé, xem và hủy vé của mình | | ✓ | |
| Quản lý phim, phòng, suất chiếu, combo, voucher | | | ✓ |
| Thống kê doanh thu | | | ✓ |
| Check-in vé | | | ✓ |

Quyền được kiểm tra **ở server** bằng middleware `verifyToken`, `requireCustomer` và `requireRole("admin")`, không chỉ ẩn nút trên giao diện.

---

## 9. Thiết kế cơ sở dữ liệu

| Collection | Trường chính | Quan hệ |
| --- | --- | --- |
| `users` | name, email, passwordHash, role, phone, emailVerified, isActive | |
| `refreshtokens` | userId, tokenHash, expiresAt, revokedAt | `userId` → users |
| `movies` | title, genre[], description, duration, releaseDate, posterUrl, youtubeId, status, isActive | |
| `rooms` | name, rows, seatsPerRow, vipRows[], isActive | |
| `showtimes` | movieId, roomId, startTime, endTime, priceNormal, priceVip, status | → movies, rooms |
| `showtimeseats` | showtimeId, roomId, seatId, seatNumber, seatType (normal/vip), seatRow, seatCol, price, status (AVAILABLE/LOCKED/BOOKED/CANCELLED), lockedBy, lockedUntil, bookingId | → showtimes, rooms, bookings |
| `bookings` | userId, showtimeId, status (PENDING/CONFIRMED/CANCELLED), ticketAmount, combos[], comboAmount, voucherId, voucherCode, discountAmount, totalAmount, customerName, customerContact, confirmedAt, cancelledAt | → users, showtimes, vouchers |
| `tickets` | ticketCode, bookingId, userId, showtimeId, showtimeSeatId, seatLabel, seatType, price, status (valid/used/cancelled), usedAt, usedBy, checkInMethod, cancelledAt | → bookings, users, showtimes, showtimeseats |
| `combos` | name, description, price, imageUrl, isActive | |
| `vouchers`, `voucherusages` | code, description, discountType (percent/fixed), discountValue, minOrderAmount, maxDiscountAmount, startDate, endDate, usageLimit, usedCount, isActive | → users, bookings |

**Vì sao tham chiếu `_id` thay vì lồng document:** phim, phòng và suất chiếu được nhiều bản ghi khác nhau dùng chung và thay đổi độc lập. Lồng vào đơn hàng sẽ phải sửa lại hàng loạt khi dữ liệu đổi. Riêng đơn hàng và vé lưu snapshot tên combo, giá ghế và mức giảm tại thời điểm đặt để lịch sử không đổi khi giá đổi.

**Chống đặt trùng ghế** dựa trên: index unique `{showtimeId, seatNumber}` và `{showtimeId, seatId}` của `showtimeseats`, index unique bộ phận `{showtimeSeatId}` (với vé `valid`/`used`) của `tickets`, cập nhật có điều kiện trạng thái ghế trong **transaction**, và job `node-cron` mỗi phút nhả các ghế hết hạn giữ.

**Chống chồng giờ suất chiếu:** kiểm tra `newStart < oldEnd && newEnd > oldStart` trong transaction, kèm index unique bộ phận `{roomId, startTime}` (chỉ với suất `scheduled`) làm lớp chặn cuối ở database.

**Thống kê** dùng Aggregation Pipeline (`$match`, `$lookup`, `$unwind`, `$facet`, `$group`, `$dateToString` theo múi giờ `Asia/Ho_Chi_Minh`).

---

## 10. Quản lý state và custom hook

- **Context API:** `AuthContext` (người dùng đang đăng nhập) và `ThemeContext` (giao diện sáng/tối) vì là dữ liệu ít đổi và cần ở mọi nơi.
- **Redux Toolkit:** `bookingSlice` giữ danh sách ghế đang chọn (tối đa 8 ghế, nhiều component cùng đọc và cập nhật). Tổng tiền tính bằng `useMemo`.
- **Custom hook:** `useFetch` (tải dữ liệu, loading, lỗi, refetch, huỷ request khi rời trang), `useDebounce` (trì hoãn 400ms cho ô tìm kiếm), `useCountdown` (đếm ngược 5 phút giữ ghế, có cleanup), `useSeatMap` (đồng bộ sơ đồ ghế qua Socket.IO), `useAuth`, `useTheme`, `useNotify`, `useToast`.

---

## 11. Bảo mật

- Mật khẩu băm bằng **bcrypt** (`bcryptjs`). Payload JWT chỉ chứa `id`, `role`, `tokenId`, không chứa thông tin nhạy cảm.
- **Access token** có hạn, gửi qua header `Authorization: Bearer`. **Refresh token** nằm trong cookie **HttpOnly** (`path: "/api/auth"`), được xoay vòng mỗi lần làm mới, băm SHA-256 trước khi lưu database và kiểm tra `Origin` tin cậy.
- Phân quyền bằng middleware ở server; giới hạn tần suất (`express-rate-limit`) riêng cho toàn cục, đăng nhập, đăng ký, OTP, làm mới token, đổi mật khẩu, đặt vé và giữ ghế.
- Kiểm tra dữ liệu đầu vào bằng Joi; tải ảnh chỉ nhận JPG, PNG, WebP tối đa 2 MB và server tự đặt tên file ngẫu nhiên.
- Secret và chuỗi kết nối chỉ nằm trong `.env`.

---

## 12. Triển khai

1. Tạo database trên **MongoDB Atlas**, cấu hình Network Access cho phép server truy cập, lấy chuỗi kết nối `MONGODB_URI`.
2. Triển khai `server/` lên **Render hoặc Railway**: lệnh chạy `npm run start:prod`. Đặt các biến `MONGODB_URI`, `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET`, `CLIENT_ORIGIN` (đúng địa chỉ client), `NODE_ENV=production`, `REFRESH_COOKIE_SAME_SITE=none`.
3. Triển khai `client/` lên **Vercel hoặc Netlify** (đã có `client/vercel.json` cấu hình rewrite cho SPA): đặt `VITE_API_URL` trỏ tới server (có hậu tố `/api`) và `VITE_SOCKET_URL` trỏ tới server.
4. Chạy `npm run seed` và các script nạp phim (`importMovies.js`), suất chiếu (`seedShowtimes.js`) **một lần** trên database thật, với 6 biến `SEED_*` đặt tạm rồi gỡ sau khi seed xong.
5. Lưu ý: ảnh tải lên được lưu trên đĩa cục bộ (`server/uploads/`), nhiều nền tảng cloud sẽ xoá đĩa mỗi lần triển khai lại. Nếu cần giữ ảnh lâu dài hãy chuyển sang dịch vụ lưu trữ ảnh đám mây.

**Link triển khai:** _(điền sau khi triển khai)_
**Video demo:** _(điền link)_

---

## 13. Hạn chế và hướng phát triển

- Chưa tích hợp cổng thanh toán trực tuyến: đặt vé xong là chuyển sang trạng thái đã xác nhận (`CONFIRMED`) theo đúng phạm vi đề bài.
- Ảnh tải lên lưu trên đĩa server; hướng phát triển là tích hợp Cloudinary hoặc S3.
- Bộ kiểm thử phía client còn ít; hướng phát triển là bổ sung test cho luồng chọn ghế và đặt vé.
- Có thể bổ sung gửi email vé kèm mã QR, xuất vé PDF và gợi ý phim theo lịch sử đặt vé.

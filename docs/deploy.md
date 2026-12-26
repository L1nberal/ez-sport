# Đưa game lên mạng

Game gồm hai phần ở hai nơi, để trang vẫn mở được khi máy chủ nghỉ:

| Phần | Ở đâu | Tệp cài đặt |
|---|---|---|
| Trang game (chỉ là tệp tĩnh) | Cloudflare | `wrangler.jsonc`, `packages/client/.env.public` |
| Máy chủ (để thấy người khác) | Fly.io, Singapore | `fly.toml`, `Dockerfile` |

**Chưa có gì trên mạng.** Lần đầu làm ở bước 04-07 và cần chủ game đồng ý: tài khoản, thẻ, tên địa chỉ, tải hai công cụ `flyctl` và `wrangler`.
Mật khẩu, thẻ và mã đăng nhập chỉ do chủ game tự nhập, không ghi vào tệp hay chat.

## Lần đầu

1. Chọn tên, rồi thay `CHOOSE-A-NAME` trong `fly.toml` (`app` và `ALLOWED_ORIGINS`) và `choose-a-name` trong `wrangler.jsonc`.
   `ALLOWED_ORIGINS` phải đúng y địa chỉ trang, không có `/` ở cuối. Sai thì máy chủ từ chối và ai cũng "Chơi một mình".
2. Ghi địa chỉ máy chủ vào `packages/client/.env.public`: `VITE_SERVER=https://<tên>.fly.dev`
3. `fly apps create <tên>`, rồi cập nhật như dưới đây.

## Cập nhật

Trang trước, máy chủ sau. Khi máy chủ khởi động lại, mọi trang đang mở nối lại, thấy có bản mới và mời người chơi tải lại.
Làm ngược lại thì trang cũ phải chơi một mình cho tới khi trang mới lên.

```bash
npm run typecheck && npm test && npm run build && npm run test:e2e
```

```bash
npm run build:public && npx wrangler deploy
```

```bash
npm run build && fly deploy --ha=false
```

`--ha=false` là bắt buộc: có hai máy thì sẽ thành hai khuôn viên không thấy nhau.

Kiểm tra: `https://<tên>.fly.dev/health` phải trả lời `"ok":true`. Sau đó thử với 20 người giả, chỉ với máy chủ của mình:

```bash
npm run crowd -- 20 30 https://<tên>.fly.dev
```

## Quay lại bản cũ

- Trang: `npx wrangler rollback`
- Máy chủ: `fly releases --image` để xem tên ảnh cũ, rồi `fly deploy --ha=false --image <tên ảnh>`

Nếu hai bản khác `PROTOCOL_VERSION` thì phải quay lại cả hai.

## Tiền

- Cloudflare: tệp tĩnh miễn phí.
- Fly.io: máy 512 MB khoảng 4,70 USD một tháng, cộng 0,04 USD mỗi GB gửi đi (giá xem ngày 2026-12-26, xem lại trước khi mở).
- Đo được: mỗi người nhận khoảng 3 kB/s, cộng phần bọc của mạng (ước tính) là gần 4 kB/s. 40 người chơi suốt ngày đêm cả tháng là khoảng 400 GB, tức 16 USD. 10 người mỗi ngày 2 giờ thì chưa tới 0,5 USD.
- Hoá đơn: mục Billing trên trang của Fly.io. Nên đặt cảnh báo chi tiêu nếu có.
- Máy chủ nhận nhiều nhất 200 người, và 40 kết nối từ một địa chỉ mạng.

## Tắt hết

- Tạm nghỉ máy chủ: `fly scale count 0`. Trang vẫn mở, ai cũng chơi một mình. Bật lại: `fly scale count 1`.
- Xoá hẳn máy chủ: `fly apps destroy <tên>`. Xoá hẳn trang: `npx wrangler delete`. Cả hai không lấy lại được.

## Trước khi giới thiệu cho mọi người

- Trang đang bảo công cụ tìm kiếm tránh ra (`X-Robots-Tag` trong `packages/client/headers.ts`). Chỉ bỏ khi thủ tục theo Nghị định 147/2024 đã xong (LNC-04).

## Khi có gì đó không ổn

| Thấy | Xem |
|---|---|
| "Chơi một mình" dù máy chủ chạy | `ALLOWED_ORIGINS`, `VITE_SERVER`, và hai phần có cùng bản không |
| Trang trắng hoặc thiếu hình | Bảng điều khiển của trình duyệt có báo `Content-Security-Policy` không; quy định ở `packages/client/headers.ts` |
| Máy chủ khởi động lại liên tục | `fly logs`, `fly status` |

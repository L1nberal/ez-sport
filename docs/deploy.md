# Đưa game lên mạng

Game gồm hai phần ở hai nơi, để trang vẫn mở được khi máy chủ nghỉ:

| Phần | Ở đâu | Giá | Tệp cài đặt |
|---|---|---|---|
| Trang game (chỉ là tệp tĩnh) | Cloudflare | 0 | `wrangler.jsonc`, `packages/client/.env.public` |
| Máy chủ (để thấy người khác) | Render, gói Free, Singapore | 0 | `render.yaml` |

Mật khẩu, thẻ và mã đăng nhập chỉ do chủ game tự nhập, không ghi vào tệp hay chat.

## Gói Free của Render (xem ngày 2026-12-29)

- **Đừng thêm thẻ vào Render.** Không có thẻ thì khi dùng quá mức, máy chủ chỉ bị tạm dừng tới tháng sau. Có thẻ thì bị tính 0,15 USD mỗi GB.
- 5 GB dữ liệu mỗi tháng: ước tính khoảng 350 giờ chơi.
- Ngủ sau 15 phút không có ai, thức dậy mất khoảng 1 phút. Trong lúc đó ai cũng chơi một mình, rồi game tự kết nối.

## Lần đầu

1. Chọn tên, thay `CHOOSE-A-NAME` trong `render.yaml` và `choose-a-name` trong `wrangler.jsonc`.
   `ALLOWED_ORIGINS` phải đúng y địa chỉ trang, dạng `https://<tên>.<tài khoản>.workers.dev`, không có `/` ở cuối. Sai thì ai cũng "Chơi một mình".
2. Đưa mã lên một kho GitHub riêng tư.
3. Ở Render: New, Blueprint, chọn kho đó. Render đọc `render.yaml`. Địa chỉ thật của máy chủ hiện ở đó (có thể có thêm chữ nếu tên đã có người dùng).
4. Ghi địa chỉ máy chủ vào `packages/client/.env.public`: `VITE_SERVER=https://<tên>.onrender.com`
5. Đưa trang lên như dưới đây.

## Cập nhật

Trang trước, máy chủ sau. Khi máy chủ khởi động lại, mọi trang đang mở nối lại, thấy có bản mới và mời người chơi tải lại.

```bash
npm run typecheck && npm test && npm run build && npm run test:e2e
```

```bash
npm run build:public && npx wrangler deploy
```

```bash
git push
```

Render tự dựng lại máy chủ khi `packages/server` hoặc `packages/shared` thay đổi. Trong khoảng một phút có cả máy cũ và máy mới, rồi mọi người gặp lại nhau.

Kiểm tra: `https://<tên>.onrender.com/health` phải trả lời `"ok":true`. Thử với 20 người giả, chỉ với máy chủ của mình (tốn khoảng 3 MB):

```bash
npm run crowd -- 20 30 https://<tên>.onrender.com
```

## Quay lại bản cũ

- Trang: `npx wrangler rollback`
- Máy chủ: trên trang của Render, mục Deploys, chọn bản cũ và Rollback

Nếu hai bản khác `PROTOCOL_VERSION` thì phải quay lại cả hai.

## Tắt hết

- Tạm nghỉ máy chủ: trên trang của Render, Suspend. Trang vẫn mở, ai cũng chơi một mình.
- Xoá hẳn trang: `npx wrangler delete`. Không lấy lại được.

## Khi game đông hơn

`fly.toml` và `Dockerfile` đã sẵn cho Fly.io: máy luôn chạy, khoảng 2,8 USD một tháng cộng 0,04 USD mỗi GB, cần thẻ và không có mức trần. Đổi sang đó là `npm run build && fly deploy --ha=false`, rồi đổi `VITE_SERVER` và đưa trang lên lại. `--ha=false` là bắt buộc: hai máy sẽ thành hai khuôn viên.

## Trước khi giới thiệu cho mọi người

- Trang đang bảo công cụ tìm kiếm tránh ra (`X-Robots-Tag` trong `packages/client/headers.ts`). Chỉ bỏ khi thủ tục theo Nghị định 147/2024 đã xong (LNC-04).

## Khi có gì đó không ổn

| Thấy | Xem |
|---|---|
| "Chơi một mình" lâu hơn hai phút | Mục Logs và Events của Render (hết 5 GB?), `ALLOWED_ORIGINS`, `VITE_SERVER`, hai phần có cùng bản không |
| Trang trắng hoặc thiếu hình | Bảng điều khiển của trình duyệt có báo `Content-Security-Policy` không; quy định ở `packages/client/headers.ts` |

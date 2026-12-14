# Kế hoạch "Đăng bài" (giai đoạn C1 — đăng video qua Buffer)

Chốt: 2026-12-06. Tổng quan cả app ở `LO-TRINH.md`.

## Mục tiêu
Thay cách hiện tại (Claude.ai + kết nối Buffer, đầu vào: link Drive + caption, kiểm tra mỗi 2 giờ để lên lịch khi Buffer còn chỗ)
bằng trang **Đăng bài** trong app: một chỗ quản lý bài đăng, lịch đăng, lỗi, số liệu → dùng số liệu để AI học (mục A4).

## Đã chốt (2026-12-06)
| # | Quyết định |
|---|---|
| 1 | Link video: **mặc định nhân viên tự tải lên Drive và dán link**. Có tùy chọn (mặc định tắt) cho máy dựng tự tải video chốt lên thư mục Drive. |
| 2 | File chốt đổi tên theo **tên thư mục dự án** (bỏ đuôi `__<mã>`), không để `nhap-co-phu-de.mp4`. |
| 3 | Caption **dùng chung** mọi nền tảng. **Admin tự viết**; nút "Viết caption (tốn phí AI)" chỉ dùng khi cần. |
| 4 | Giờ đăng: **người duyệt tự chọn**. Không giới hạn số bài/ngày. |
| 5 | Video **dựng tay** cũng đăng qua app (dán link Drive + tên + sản phẩm). |
| 6 | Kênh: Facebook, TikTok, Instagram qua Buffer (gói miễn phí: tối đa 10 bài lên lịch) → app giữ hàng chờ, **mỗi 2 giờ** đẩy bài gần giờ nhất vào Buffer khi có chỗ. |
| 7 | Facebook: video **dài hơn 4 phút → đăng dạng video thường**, còn lại Reel. Instagram: Reel. |
| 8 | Bài đăng lỗi (video nặng / dài...) → danh sách **"Cần đăng tay"** + thống kê lỗi; chủ shop đăng tay. |
| 9 | Quyền: thêm ô **"Đăng bài"** vào Cài đặt → Phân quyền; admin toàn quyền (tạo, duyệt, lên lịch). |
| 10 | **Lịch đăng (timeline)**: xem theo ngày / tuần, tình trạng từng bài. |
| 11 | Chuyển hẳn sang app nếu chạy mượt. Thời gian đầu: bài mới đi qua app, bài cũ trong danh sách Claude.ai để đăng nốt (tránh tranh 10 chỗ Buffer). |

## Buffer API (đọc tài liệu 2026-12-06)
- `https://api.buffer.com` (GraphQL), khóa cá nhân tạo ở publish.buffer.com → Settings → API, header `Authorization: Bearer <khóa>`.
  Khóa có quyền cả tài khoản → chỉ để trong biến môi trường (Netlify + `.env.local`), không bao giờ ra trình duyệt.
- Video: Buffer **tự tải từ link** (`POST https://uploads.buffer.com/uploads/url`) → tài sản (asset) `processing → ready | failed` → `createPost` với `assets: [{video: {id}}]`.
  Tối đa 1 GB. Link Drive chuyển sang link tải thẳng.
- `createPost`: `channelId`, `text`, `schedulingType: automatic`, `mode: customScheduled` + `dueAt` (giờ UTC), `saveToDraft` (nháp).
  `metadata.facebook.type` (post / reel / story), `metadata.instagram.type` + `shouldShareToFeed`.
- Đọc lại bài: `status` (draft, scheduled, sending, sent, error), `error.message`, `externalLink` (link bài đã đăng).
- Số liệu từng bài: `post { metrics { type value } }` (views, reach, impressions, reactions, comments, shares, saves...), cập nhật mỗi ngày,
  30 ngày đầu sau khi đăng; gói miễn phí chỉ truy vấn được 31 ngày gần nhất → app lấy về lưu lại mỗi ngày.
- Giới hạn gói miễn phí: 150 lệnh / 15 phút, 600 / ngày (dùng chung với kết nối Claude.ai).

## Các bước
| Bước | Nội dung | Trạng thái |
|---|---|---|
| 1 | Thử 1 bài **nháp** qua Buffer bằng link Drive thật của video nặng (~150MB+) — chắc Buffer tải được file Drive lớn | ✅ 2026-12-06 (xem "Kết quả thử") |
| 2 | Máy dựng: bản nháp mới nhất mang thêm tên `<tên thư mục dự án>.mp4` (liên kết cứng) = file chốt | ✅ code xong (máy dựng 9cf30c1, chưa đẩy) |
| 3 | Trang Đăng bài: tạo bài (từ video chốt / dựng tay), caption (admin viết, nút AI), chọn kênh + giờ, hàng chờ 2 giờ/lần, Facebook > 4 phút → video thường, "Cần đăng tay", lịch đăng theo ngày / tuần, quyền "Đăng bài" | ✅ code xong 2026-12-06 — chờ chạy migration 0030 + khóa Buffer trên Netlify / GitHub rồi thử thật |
| 4 | Số liệu sau đăng (mỗi ngày) + bảng tổng hợp theo kênh / khuôn / hook | ⏳ |
| 5 | Tùy chọn máy dựng tự tải video chốt lên Drive | ⏳ |
| → | A4: học từ bản sửa + số liệu | ⏳ |

## Kết quả thử (2026-12-06)
- Link Drive "ai có link đều xem được" → link tải thẳng `https://drive.usercontent.google.com/download?id=<id>&export=download&confirm=t`
  trả đúng file `video/mp4` (không dính trang cảnh báo virus). Video 576 MB, 3:34, 1440×2560 60fps:
  `uploads/url` → Buffer tải xong trong **19 giây**, trạng thái `ready` ngay.
- `createPost` + `saveToDraft: true` + `metadata.facebook.type: reel` → bài `draft`. **Nháp không chiếm chỗ lên lịch.**
- Giới hạn `limits.scheduledPosts = 10` tính **cho cả tài khoản** (mọi kênh cộng lại) → 1 video đăng 3 kênh = 3 chỗ.
- Kênh: Facebook page, TikTok, Instagram business. Enum Facebook: `post | reel | story`. `ShareMode`: `addToQueue | customScheduled | shareNext | shareNow`.
- Mutation có sẵn: `createPost`, `editPost`, `deletePost`, `publishPostNow`, `movePostInQueue`.
  → Hàng chờ có thể tạo bài **nháp trên Buffer ngay** (video tải sẵn, không tốn chỗ), tới lượt thì `editPost` sang lên lịch.
- Số liệu đọc được bằng khóa cá nhân: views, reach, reactions, comments, shares, saves, engagementRate,
  **totalTimeWatched, averageTimeWatched** (IG, TikTok); Facebook ít chỉ số hơn. Có `externalLink` (link bài đã đăng).

## Bỏ bước duyệt khi caption tự viết (chốt 2026-12-11)
- Caption **tự viết**: form tạo bài có nút **"📅 Tạo & lên lịch"**. Bấm một lần là app tạo bài rồi lên lịch đúng giờ đã chọn. Bài đang soạn thì bấm **"📅 Lên lịch đăng"**.
- Caption **do AI viết** (nút "Viết caption bằng AI"): vẫn phải đọc lại rồi bấm **"✓ Duyệt caption AI & lên lịch"**.
- Không phải đăng ngay: bài vẫn lên lịch theo giờ chọn, và giờ đăng vẫn phải sau bây giờ ít nhất 30 phút.
- Cột `dang_bai.caption_ai` (migration 0034) đánh dấu caption do AI viết.

## Lịch hiện cả bài đăng tay (chốt 2026-12-14)
- Buffer tự chép về mọi bài trên 3 kênh, kể cả bài đăng tay thẳng trên Facebook / TikTok / Instagram (`via: network`). Lịch tuần / ngày lấy thêm những bài này qua `baiTrongKhoang()` (`packages/dang-bai/src/buffer.ts`). Không cần migration.
- Bài app đã biết (khớp `dang_bai_kenh.buffer_post_id`) thì không hiện lại. Bài ngoài app hiện thẻ viền chấm, nền nhạt. Cùng caption, cùng ngày, cách nhau dưới 90 phút thì gộp 1 thẻ (ví dụ đăng tay FB + IG).
- Thẻ ghi loại bài: 🎬 video/reel, 🖼 ảnh, 🖼×n nhiều ảnh, 📝 chữ. Bấm chip là mở bài trên nền tảng.
- Không hiện **story**: story Facebook phần lớn là reel tự chia sẻ lại.
- Mỗi ngày có dòng đếm "FB n · TT n · IG n". Có nút bật / tắt "Hiện bài đăng tay".
- Bảng **Khung giờ đã đăng — 4 tuần gần nhất**: số bài đã đăng theo giờ (giờ VN) × kênh, gồm cả đăng tay.
- Nhớ tạm 10 phút mỗi lần hỏi Buffer. Bài đăng tay có thể vài chục phút sau mới hiện, vì Buffer chép về trễ. Chỉ có bài từ lúc nối kênh (khoảng 01/12) trở đi.

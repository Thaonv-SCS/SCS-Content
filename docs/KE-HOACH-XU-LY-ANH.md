# Kế hoạch: Xử lý ảnh đăng Facebook / Instagram

Chốt với chủ shop ngày 15/12/2026. Thứ tự làm: **P1 ảnh thật → P3 feedback → P2 ảnh mạng**.

## Nguyên tắc chung

- **Máy dựng đọc thư mục, web không đọc.** Máy dựng đang chạy trên máy có ổ `D:\Canon 60D` sẽ quét thư mục theo lịch. Nó **chỉ đọc** ảnh gốc: không sửa, không đổi tên, không xóa.
- Chỉ máy nào có các thư mục nguồn mới nhận việc ảnh. Tên các thư mục ghi trong `may.json` của máy đó. Máy công ty không có thì không nhận.
- **App tự nhớ ảnh đã xử lý.** Mỗi ảnh có một dấu nhận diện riêng (tính từ nội dung ảnh), nên ảnh có đổi tên hay chuyển chỗ cũng không bị làm lại. Không cần đổi tên thư mục thành "posted".
- **Ảnh đã chỉnh được chép ra máy** vào `D:\Canon 60D\SCS_Sang Tao\App da chinh\<loại>\<ngày> - <chủ đề>\`, đồng thời tải lên app để duyệt và đăng.
- **Kênh đăng:** chỉ Facebook và Instagram, qua Buffer, đi vào module Đăng bài hiện có (bài chờ duyệt, người duyệt chọn giờ). IG tối đa 10 ảnh một bài.
- **Khung ảnh:**
  - AI xem ảnh và báo vùng chứa nội dung chính (sản phẩm hoặc người).
  - Cắt **1:1** nếu không mất phần nào của vùng đó.
  - Nếu cắt 1:1 sẽ mất nội dung: ảnh dọc dùng **4:5**.
  - Không cắt được mà vẫn giữ đủ nội dung thì **thêm nền** (phần nền mờ kéo dài từ chính ảnh) cho đủ khung.
  - Giữ đủ nội dung luôn là ưu tiên số 1.
- **Cỡ xuất:** cạnh ngang 1080 px (1:1 là 1080×1080, 4:5 là 1080×1350), JPEG chất lượng cao.
- **Logo:** `D:\Canon 60D\SCS_Sang Tao\Edit Anh mang\logo v 2023\logo soccerstore.png`, màu trắng, nền trong suốt. Có bóng mờ nhẹ để vẫn đọc được trên nền sáng.
- **Chi phí:** chỉ tiền AI xem ảnh và viết caption, ghi vào `llm_calls` với `purpose = "anh:<bước>"`. Ước khoảng 500–1.000 đồng một bài. Chỉnh ảnh, cắt, ghép là miễn phí vì máy tự làm.

## P1 — Ảnh thật chụp

**Nguồn:** `D:\Canon 60D\SCS_Sang Tao\ae chup\<buổi chụp>\<mã sản phẩm>\*.JPG`.
- Lần đầu chạy, chỉ lấy các buổi chụp **từ 9/12/2026 trở đi** (`10. 912` trở về sau). Buổi chụp cũ hơn coi như đã đăng.
- Mẫu gu chỉnh ảnh lấy từ các cặp ảnh gốc / ảnh đã chỉnh trong `...\SCS_Sang Tao\Edited` (ví dụ `IMG_0890` và `IMG_0890 copy`).

**Các bước:**
1. **Thử Buffer trước khi code:** tạo một bài **nháp** nhiều ảnh cho FB và IG, kiểm tra Buffer nhận ảnh bằng cách nào (link hay tải trực tiếp) và giới hạn số ảnh.
2. **Đăng bài nhận ảnh:** thêm loại bài "ảnh / nhiều ảnh" bên cạnh video, gồm database, trang duyệt và phần gửi sang Buffer.
3. **Máy dựng quét:**
   - Tìm thư mục mã sản phẩm có ảnh chưa xử lý. Mỗi thư mục mã là **một chủ đề, một bài**.
   - Chờ thư mục đứng yên khoảng 10 phút để chắc đã chép xong ảnh.
4. **Chọn ảnh:**
   - Máy tự bỏ ảnh mờ hoặc trùng nhau.
   - AI (bản rẻ) xem ảnh nhỏ, chọn **4–5 ảnh** đẹp, không trùng góc, và báo vùng chứa sản phẩm trong từng ảnh.
5. **Tinh chỉnh**, không dùng AI vẽ lại:
   - Cân sáng / tối, tương phản, màu tươi hơn một chút, làm nét, làm tối nhẹ viền ảnh cho có chiều sâu.
   - Thông số lấy theo gu rút ra từ các cặp ảnh mẫu.
   - Cắt khung theo nguyên tắc chung. Ảnh thật không gắn logo, trừ khi chủ shop muốn.
6. **Caption nháp:**
   - Tra mã sản phẩm trên web để lấy tên, giá, loại sân, link.
   - Viết theo văn phong của kho caption.
7. **Gửi duyệt:** bài vào Đăng bài ở dạng chờ duyệt. Người duyệt xem ảnh gốc / ảnh đã chỉnh, bỏ hoặc thêm ảnh từ cùng thư mục, sửa caption, chọn giờ.
8. **Chạy thử thật** với các buổi chụp từ 9/12, chỉnh thông số theo góp ý.

## P3 — Feedback

**Nguồn:** `D:\Soccerstore.vn\Customers and Feedback\<năm>\<đợt>\...`, là ảnh khách check-in tại cửa hàng. Đợt đã đăng (tên có `posted`) và ảnh cũ trước mốc thì bỏ qua.

**Khung feedback:** Claude tự thiết kế, sau này chủ shop đổi được.
- Ảnh khách đặt trong khung, dải màu thương hiệu, logo, và một dòng chữ ngắn tùy chọn (ví dụ lời khách nếu người duyệt điền).
- Khung là một file mẫu riêng để dễ thay.

**Các bước:**
1. Quét ảnh mới.
2. Gom thành bài, **tối đa 10 ảnh một bài**, cứ đủ ảnh thì gom.
3. Cắt khung.
4. Đặt ảnh vào khung.
5. Caption nháp, ngắn, kiểu cảm ơn khách.
6. Gửi duyệt.

## P2 — Ảnh mạng

**Nguồn:**
- Thư mục `D:\Canon 60D\SCS_Sang Tao\Edit Anh mang\Goc\<bài>\`: mỗi thư mục con là một bài, chủ shop tự gom.
- Hoặc **tải lên trong app** (điện thoại hoặc máy tính): mọi ảnh tải lên trong một lần là **một bài**.

**Kiểu đã làm** (xem `...\Edit Anh mang\Edited`):
- Ô vuông ghép 2–4 ảnh, các kiểu bố cục:
  - 1 ảnh to + 2 ảnh nhỏ
  - lưới 4 ô có đường kẻ trắng
  - ảnh lớn kèm ảnh tròn hoặc bầu dục lồng vào
- Logo trắng ở góc.

**Các bước:**
1. AI xem ảnh, chọn bố cục hợp với số ảnh và hướng ảnh, chọn chỗ cắt giữ cầu thủ và giày.
2. Máy ghép theo khuôn rồi gắn logo.
3. Caption: người tạo chọn "viết nháp" hoặc "để trống".
4. Gửi duyệt.

**Lưu ý:** AI không nhận diện cầu thủ qua khuôn mặt. Tên cầu thủ lấy từ tên thư mục / tên file, hoặc người duyệt tự ghi.

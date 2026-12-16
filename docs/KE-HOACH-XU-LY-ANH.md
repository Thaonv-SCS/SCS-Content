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

## P3 — Feedback (đã code 15/12/2026, máy dựng `cong-cu/feedback.py`)

**Nguồn:** `D:\Soccerstore.vn\Customers and Feedback\<năm>\<đợt>\...`. Chỉ quét thư mục năm (4 chữ số), bỏ thư mục có chữ `posted`, chỉ lấy ảnh từ mốc 8/12/2026. App nhớ ảnh đã làm, nên không cần đổi tên thư mục sau khi đăng.

**Hai loại, khung riêng** (chữ / màu / cỡ trong `cong-cu/khung-feedback.json`):
- **Feedback cửa hàng** (thư mục không có chữ "khách hàng" / "khách gửi"):
  - Ghép 4 khách vào 1 ảnh 1080×1350. Nếu nhóm có 3 khách: 1 ô dọc cho ảnh ít người + 2 ô vuông.
  - Dải kính mờ bo góc ở góc dưới phải, nội dung "Soccerstore.vn / Giày bóng đá và phụ kiện chính hãng" (chủ shop chọn kiểu C2).
  - Mỗi khách giữ 1 ảnh đẹp nhất. Tối đa 10 ảnh (40 khách) một bài.
- **Feedback khách gửi** (thư mục có chữ "khách hàng" / "khách gửi"):
  - Khung tối, ảnh bo góc, dòng "CẢM ƠN ANH EM ĐÃ ỦNG HỘ SOCCERSTORE / Giày bóng đá và phụ kiện chính hãng", logo ở góc phải.
  - Ảnh lệch tỉ lệ (ảnh ngang, ảnh chụp màn hình) được giữ trọn trên nền mờ.
  - Mỗi khách tối đa 2 ảnh. Tối đa 10 ảnh một bài.

**Các bước:**
1. Gom ảnh mới theo đợt và loại. Đợt phải đứng yên 10 phút (chép xong) mới làm.
2. Lọc ảnh mờ và ảnh trùng y hệt.
3. AI (Haiku) xem ảnh 768px. Với mỗi ảnh: giữ / bỏ, ảnh nào cùng khách, điểm chất lượng, khung mặt + sản phẩm, dòng chữ camera. Tốn khoảng $0.007 cho 37 ảnh.
4. Dòng ngày giờ / địa chỉ do app camera in lên: máy tự dò (≥ 3 dòng chữ trắng căn phải ở 30% trên cùng; không báo nhầm trên 84 ảnh thử) rồi **xóa nét chữ** (tô lại bằng nền). Máy không dò được mà AI báo có thì cắt bỏ phần đó.
5. Cắt ô theo khung mặt + sản phẩm, vẽ khung, chép ra `App da chinh\feedback\...`.
6. Gửi bài chờ duyệt, caption trống.

## P2 — Ảnh mạng (đã code 16/12/2026, máy dựng `cong-cu/mang.py`)

**Nguồn:**
- Thư mục `D:\Canon 60D\SCS_Sang Tao\Edit Anh mang\Goc\<bài>\` (may.json `"anh"` → `"anh_mang"`): **mỗi thư mục con = 1 bài**, chủ shop tự gom. Ảnh nằm lẻ ở thư mục gốc bị bỏ qua.
- Thư mục phải đứng yên 10 phút mới làm. Thư mục đã làm bài mà chép thêm ảnh → chỉ ghi nhận, không làm lại (muốn làm lại: tạo thư mục mới).
- Sau này: **tải lên trong app** (mọi ảnh tải lên một lần = một bài) — chưa làm.

**Bài = 1 ảnh ghép chính 2000×2000 + các kiểu ghép khác làm ảnh dự phòng.** Caption trống. Không đăng kèm ảnh gốc.

**Các kiểu ghép (chủ shop duyệt 16/12/2026):**
- Quy tắc chung: người tách nền được tràn lên / xuống / trái / phải, đè qua đường kẻ và nền ô khác; **nền** mỗi ô chỉ nằm trong ô của nó.
- **Lưới nổi 2 ảnh** (2 ảnh người): ô trái trên phóng 1 chiếc giày; cột phải người dáng cao; ô trái dưới người còn lại nhô đầu lên.
- **Nền bầu dục**: nền phóng to MỘT chiếc giày đang mang, gần giữa. Bầu dục **cùng ảnh gốc** với ảnh phóng giày (nếu ảnh có người; nền là ảnh cận giày thì lấy ảnh toàn thân). Bầu dục không chạm giày; buộc phải chạm thì giày tách nền đè lên bầu dục.
- **1 lớn 2 nhỏ** (3 ảnh): người toàn thân cột trái tràn qua đường giữa; ô phải trên ảnh giày, ô phải dưới người nhô đầu lên.
- **Lưới 4** (4 ảnh): hàng dưới 2 ảnh người nhô đầu lên hàng trên; hàng trên ảnh giày / ảnh còn lại.
- Ảnh chính: 4+ ảnh → lưới 4; 3 ảnh → 1 lớn 2 nhỏ; 2 ảnh người → lưới nổi; 1 ảnh cận giày + 1 ảnh người → nền bầu dục.
- Logo trắng nhỏ góc trên.

**Kỹ thuật:** AI (Haiku) xem ảnh nhỏ → loại ảnh + khung người / 1 chiếc giày / đầu. Tách nền bằng rembg `isnet-general-use` (chỉ lấy chủ thể rõ nét, bỏ người mờ phía sau). Ảnh người to rõ hơn được đặt ô lớn. Giày không phóng quá 2,5–3 lần (vỡ ảnh).

**Thêm kiểu mới sau này:** mỗi kiểu là 1 hàm trong `mang.py` (thêm vào `KIEU` + `chon_kieu`). Chủ shop gửi mẫu / mô tả → làm thử → duyệt → thêm.

**Lưu ý:** AI không nhận diện cầu thủ qua khuôn mặt. Tên bài = tên thư mục.

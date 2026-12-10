# Kế hoạch: phong cách video "Avatar"

**Chốt hướng 2026-12-09.** A1 chạy được 2026-12-09:
- `cong-cu/heygen.py` (bản dev) liệt kê được 1 avatar "Thảo real", 12 look (10 ảnh + 2 video) và 3 giọng tiếng Việt.
- Đọc thành tiếng khoảng 0,002 USD mỗi câu, có mốc từng chữ.
- Clip người nói thử 7,8 giây, look số 10 (nền cửa cuốn), ra 1080×1920, 25 hình/giây.
- Chủ shop duyệt: khớp miệng ổn, dùng giọng mặc định của avatar. Ví bị trừ 0,28 USD cho 7,8 giây, tức **khoảng 2,15 USD/phút**.

**A2 xong code 2026-12-09** (bản dev, chưa đẩy):
- `cong-cu/look_avatar.py`: **kho look tự cập nhật theo HeyGen**, vì chủ shop thêm / sửa look liên tục.
  - Look mới: AI xem ảnh rồi viết mô tả, khoảng 0,01 USD mỗi look.
  - Look đã xóa trên HeyGen: máy bỏ khỏi kho.
  - Lưu ở `Kho do hoa/avatar/look.json` + ảnh, đẩy lên GitHub cùng kho Đồ họa.
- `Phong cach/Avatar/`: `thong-so.json`, `luat-dung.md`, `dinh-dang-ke-hoach.md`.
- `dung.py` thêm:
  - phụ đề kiểu `hop` / `khong` (chọn bằng `kieu_chu`);
  - **tiêu đề lớn** theo ý (mục `tieu_de`), đã thử trên clip người nói.

**A3 chạy thử 2026-12-09**: video "Sự trở lại của Mizuno Monarcida", kịch bản lấy từ Dự án video, cảnh trám ở `Footage\2026-12-01 - Giay Mizuno mornacida tro lai\Canh tram`.
- **Kết quả**: video 108 giây, gồm 10 đoạn người nói (53 giây) và 10 đoạn trám.
- **Chi phí**: 3,72 USD = HeyGen 2,26 (có 0,33 làm lại 2 đoạn) + Claude 1,46.
- Code (bản dev): `cong-cu/avatar.py` với các bước `ke-hoach`, `giong`, `nguoi-noi`, `nen`, `phu-kin`. Bộ não `nao.py` đọc thêm luật gốc Cơ bản và `doan-avatar.md`.
- **Bài học**:
  - Look đứng cạnh thùng hàng có đôi Kelme đặt ngay cạnh. AI mô tả look nay phải ghi **mọi đôi giày lọt khung**, không chỉ giày đang cầm.
  - Clip nền phải **mã hóa lại khi ghép** (khung mốc mỗi 1 giây). Ghép kiểu copy làm lệch giờ, đoạn trám lộ hình avatar.
  - Bước `phu-kin`: máy tự đo và lấp chỗ hở trong đoạn trám.

**Góp ý bản A3 (2026-12-09), đã sửa**:
- Lóe avatar 1 khung ở mọi chỗ nối 2 cảnh trám. Nguyên nhân: `dung.py` làm tròn giờ nên cảnh sau hiện trễ 1 khung (lỗi này có cả ở Cơ bản). Sửa: lùi nửa khung + giữ khung cuối.
- `phu-kin` nay lấp cả khe 1 khung, và chạy trong `dung.py` nên mọi lần dựng (kể cả sửa góp ý) đều qua.
- "1600k" bị đọc thành "một nghìn sáu trăm nghìn". `doc_so()` đổi sang "1 triệu 6" trước khi đưa HeyGen đọc.
- Sửa lời 1 đoạn: máy chỉ đọc lại đoạn đó rồi ghép vào. Clip người nói khóa theo nguồn tiếng (`tieng_id`), không theo mốc giờ, nên không làm lại.
- Chủ shop thấy hiệu ứng còn ít. A4 (kho hiệu ứng) để sau; khi có kho hiệu ứng thì sửa lại.

**A5 xong code 2026-12-09** (bản dev + app, chưa đẩy). Chủ shop chốt: trần 5 USD/video (quá thì phải tích đồng ý), chỉ admin duyệt cổng 1, thử hết trên bản dev rồi đẩy một lần.
- **Migration 0033**: loại video `avatar`, cổng 1 chỉ admin duyệt, hàm `video_avatar_ve_cong_1`.
- **Worker**: `ViecAvatar`. Luồng: kế hoạch đoạn → cổng 1 → giọng + người nói + nền → bộ não Cơ bản (kho cảnh, dàn ý, cảnh trám, thẻ) → duyệt thẻ → dựng → bản nháp. Máy rảnh thì cứ 10 phút hỏi HeyGen look mới.
- **App**:
  - Form Avatar: chọn thư mục footage, sản phẩm, lời lấy từ đâu (dự án / dán / ý tưởng), kiểu chữ.
  - Cổng 1: bấm ảnh để đổi look, đổi người nói ↔ trám, sửa lời, ước tính tiền tự tính lại.
  - Bản nháp có nút "Sửa lời / đổi look (về cổng 1)".
  - Kho → tab Avatar: sửa mô tả / giày trong khung, ẩn look. App ghi `avatar/sua-tay.json`, tách khỏi `look.json` của máy để không đè nhau.

**Lưu ý look**: nhiều look đang cầm một đôi giày cụ thể (Kelme vàng chanh, F50 xanh ngọc, Mizuno hồng). Chỉ dùng các look đó khi video nói đúng đôi ấy. Video về giày khác thì dùng look tay không.

Video mẫu: `D:\SCS Video Studio\Phong cach rieng\Avatar\mau\`
- "Ai nên mang Kelme K-fighting" (85 giây)
- "Đôi giày top end đáng chơi nhất" (129 giây)

## Phong cách này là gì

Video review / tư vấn giày, người nói là **avatar HeyGen** làm từ ảnh chụp chủ shop. Không cần đứng quay nói, chỉ cần quay cảnh trám.

| Thành phần | Mô tả (rút từ 2 video mẫu) |
|---|---|
| **Người nói** | Chiếm khoảng 35–40% thời lượng. Mở bài, nêu từng ý, kết bài. Nhiều **look** (đứng trong shop, ngồi studio, cầm giày, trước kệ bóng) để đổi bối cảnh giữa các ý. |
| **Cảnh trám** | 60–65% còn lại: cận giày, sờ chất liệu, lưỡi gà, đế, xỏ chân, chạm bóng, cảnh sân cỏ, so sánh 2 đôi. Gồm video quay thật và ảnh. |
| **Ảnh giày tách nền** | Đặt lơ lửng trước người nói (mở bài mẫu 1), hoặc trên nền video mờ (mẫu 2). |
| **Chữ** | 2 kiểu, chọn theo bài:<br>• **Từ khóa lớn** (mẫu 1): chữ vàng / trắng viền đen, chỉ hiện ý chính ("1. MÊ CẢM GIÁC DA THẬT").<br>• **Phụ đề hộp** (mẫu 2): chữ trắng nhỏ trong hộp đen, chạy theo lời. Mở bài có tiêu đề vàng. |
| **Hiệu ứng** | Thanh tìm kiếm tự gõ chữ, mặt phóng méo kiểu meme, tiếng chuyển cảnh, âm thanh theo nghĩa. |
| **Khung kịch bản** | Mở bài có người nói. Rồi xen kẽ "người nói nêu ý" và "cảnh trám minh họa ý đó". Kết bằng người nói kêu gọi ghé Soccer Store. |
| **Nhịp** | Mẫu 1 cắt nhanh, khoảng 3 giây một cảnh. Mẫu 2 chậm hơn: đoạn nói 5–15 giây, cảnh trám 2–6 giây. |

## Chủ shop đã chốt (2026-12-09)

1. **Giọng**: dùng giọng HeyGen đã tự clone lúc chủ shop train avatar. Lấy qua API "chỉ đọc thành tiếng" của HeyGen, kèm mốc thời gian từng chữ.
2. **Chữ**: làm cả 2 kiểu (từ khóa lớn / phụ đề hộp), chọn khi tạo video.
3. **Render**: chỉ các đoạn **có mặt người nói** mới gửi HeyGen làm hình, để đỡ tiền. App tự chia đoạn, HeyGen chỉ làm hình người nói.
4. **Cảnh trám**: theo cách phong cách Cơ bản. Tìm trong `Du an\<video>\Canh tram\` trước, rồi `Kho canh tram\`. Kiểu đặt `toan-man` / `khung` / `chia-doi`, slow motion, tiếng gốc.
5. **Hiệu ứng**: làm luôn, dạng **kho hiệu ứng** thêm dần được về sau.

## Cách máy làm 1 video

```
Kịch bản ──► AI chia đoạn (người nói / cảnh trám, look, chữ, hiệu ứng)
         ──► 🔵 Cổng 1: duyệt kế hoạch (CHƯA tốn tiền HeyGen)
         ──► HeyGen đọc CẢ BÀI bằng giọng chủ shop → 1 file tiếng + mốc từng chữ
         ──► Cắt tiếng các đoạn người nói → gửi HeyGen (look đã chọn) → tải về các clip người nói
         ──► Dựng bằng bộ máy Cơ bản (dung.py) → 🔵 Cổng 2: xem bản nháp, góp ý / chốt
         ──► 📣 Tạo bài đăng
```

### Mẹo để dùng lại nguyên bộ máy Cơ bản

Bộ máy Cơ bản dựng từ "clip có người nói + lời đã chép" rồi phủ cảnh trám lên. Phong cách Avatar tạo ra đúng loại đầu vào đó:
- **Đoạn người nói**: clip HeyGen trả về, kèm mốc chữ (thay cho bước chép lời).
- **Đoạn chỉ có cảnh trám**: máy tự làm một "clip giả" bằng ảnh tĩnh của look kèm khúc tiếng tương ứng, không tốn tiền HeyGen. Kế hoạch bắt buộc phủ kín đoạn này bằng cảnh trám, nên người xem không bao giờ thấy ảnh tĩnh.

Nhờ vậy những gì Cơ bản đang có đều dùng được ngay:
- zoom rộng / cận;
- sticker tự tránh mặt;
- âm thanh theo nghĩa;
- thẻ đồ họa hiện dần;
- slow motion, tiếng gốc cảnh trám;
- nhạc nền, logo, màn kết.

## Kho look (người nói)

- Chủ shop chụp ảnh, tạo các look trên web HeyGen. Đó là phần duy nhất làm ngoài app.
- App có tab **"Avatar"** trong Kho. Mỗi look gồm:
  - ảnh;
  - mã look HeyGen;
  - tên;
  - mô tả để AI chọn đúng look, ví dụ "đứng trong shop, tay cầm giày, hợp mở bài";
  - nhãn: mở bài / nêu ý / kết.
- Nếu API cho đọc danh sách look riêng thì máy tự đồng bộ. Không thì chủ shop dán mã look một lần.
- Luật chọn look:
  - Đổi look khi đổi ý lớn. Hai đoạn người nói liền nhau thì không dùng cùng look nếu cách nhau dưới 10 giây.
  - Mở bài và kết dùng look "đứng cầm giày".

## Kho hiệu ứng

Mỗi hiệu ứng là một mẫu nằm trong thư mục riêng, gồm:
- tên;
- **mô tả lúc nào dùng** (AI đọc mô tả này để chọn);
- thông số chỉnh được (chữ, màu, độ dài);
- tiếng đi kèm.

Muốn thêm hiệu ứng: chủ shop gửi đoạn video mẫu, Claude làm thành mẫu mới bỏ vào kho. Không phải sửa máy dựng. Các phong cách khác (Cơ bản…) cũng dùng chung kho này được.

Đợt đầu có 4 hiệu ứng:

| Hiệu ứng | Dùng khi | Nguồn mẫu |
|---|---|---|
| **Thanh tìm kiếm** | Nêu câu hỏi khách hay hỏi ("Đôi này có bóp chân không?"). Thanh trắng bo tròn, chữ gõ từng ký tự, con trỏ bấm, kèm tiếng gõ phím + click. Xếp chồng 2–3 câu được. | Mẫu 1, 38–41 giây |
| **Mặt meme** | Câu đùa, phản ứng phóng đại. Phóng méo vùng mặt (dùng nhận diện mặt của `mat.py`), ám màu cam, khoảng 1–2 giây, kèm tiếng hài. | Mẫu 1, 41–43 giây |
| **Giày lơ lửng** | Nhắc tên sản phẩm. Ảnh tách nền (lấy từ web soccerstore.vn hoặc thư mục cảnh trám) trôi nhẹ trước người nói hoặc trên nền video mờ, có bóng đổ. | Mẫu 1 mở bài, mẫu 2 giây 20–47 |
| **Tiêu đề lớn** | Mở bài và mở từng ý ("3. NGƯỜI CHƠI HỆ ĐƠN GIẢN, HIỆU QUẢ"). Chữ vàng / trắng viền đen, bật lên kèm tiếng đùng. | Cả 2 mẫu |

**Đã làm (2026-12-10, chủ shop bảo "làm đủ hết")**: 4 hiệu ứng trên và thêm 3 hiệu ứng: **thẻ giá** (giá cũ gạch ngang, giá mới vàng nảy lên, tiếng xu), **khoanh / mũi tên** (vòng đỏ hoặc mũi tên chỉ chi tiết trên cảnh trám, có chữ nhãn), **zoom giật** (phóng nhanh vào khung rồi trả lại).
- Kho nằm ở `Hieu ung/<mã>/` trong repo máy dựng: `hieu-ung.json` (AI đọc để chọn) + `xem.mp4` (clip xem trước). Code vẽ nằm trong `cong-cu/hieu_ung.py`.
- **Bật sẵn cho mọi phong cách** dùng máy dựng chung: Cơ bản, Avatar và phong cách làm sau này (chủ shop chốt 2026-12-10). Muốn tắt cho 1 phong cách thì ghi `"hieu_ung": false` vào `thong-so.json`. **Đồ họa đang tắt**, vì phong cách này có máy dựng riêng và không có người thật. Bộ não đặt hiệu ứng vào mảng `hieu_ung` của kế hoạch dựng, khoảng 4–8 cái mỗi video. Máy kiểm tra để 2 hiệu ứng không chồng nhau.
- Thẻ giá, thanh tìm kiếm và giày lơ lửng **tự đặt ngay dưới mặt người nói**, không che mặt. Mặt meme chỉ dùng ở đoạn người nói.
- Ảnh giày lơ lửng: máy tự tìm ảnh sản phẩm trên web soccerstore.vn rồi tách nền.
- App: Kho Đồ họa có thêm tab **Hiệu ứng**, chỉ để xem clip mẫu và đọc lúc nào dùng. Muốn chỉ định hiệu ứng thì ghi vào ghi chú lúc tạo video hoặc vào góp ý.

## Engine HeyGen (chốt 2026-12-10)

Đã đo thật cùng 1 câu 4,6 giây: **Avatar IV** 0,036 USD/giây (mặc định), **Avatar 6** ~0,086, **Avatar V** ~0,104. Cả 3 đều ra 1080x1920, 25 hình/giây, mỗi clip ~2 phút.
- Cổng 1 có ô **Engine HeyGen**. Danh sách engine máy tự hỏi HeyGen, nên HeyGen thêm engine mới thì ô chọn tự có, không cần sửa code. Engine cũ (`engine_bo` trong `thong-so.json`, hiện là `avatar_iii`) không hiện.
- Engine mới chưa biết giá: tạm ước theo engine đắt nhất. Lần dùng đầu, máy so số dư ví HeyGen trước và sau để đo giá thật, ghi vào kho (`avatar/gia-engine.json`).
- Đổi engine thì phải làm lại **tất cả** đoạn người nói. Tiền ước tính tự tính lại; quá trần 5 USD thì phải tích đồng ý.

## Giai đoạn làm

| Giai đoạn | Việc | Ai làm | Xong khi |
|---|---|---|---|
| **A1 – Kết nối HeyGen** | • Chủ shop tạo khóa API, nạp ví API (tối thiểu 5 USD), dán khóa vào `.env` máy dựng.<br>• Claude viết `cong-cu/heygen.py`: liệt kê giọng riêng, liệt kê look, đọc thành tiếng (có mốc chữ), tải file lên, tạo video, chờ xong rồi tải về, ghi chi phí vào `chi-phi.jsonl`.<br>• **Thử**: đọc 1 câu 10 giây bằng giọng clone, rồi làm 1 clip người nói 10 giây. | Chủ shop: khóa, tiền<br>Claude: code, thử | Chủ shop nghe giọng và xem khớp miệng tiếng Việt, thấy ổn |
| **A2 – Look + luật phong cách** | • Chủ shop tạo 4–6 look đầu tiên.<br>• Claude viết `Phong cach/Avatar/` gồm `thong-so.json`, `luat-dung.md`, `dinh-dang-ke-hoach.md`, lấy từ Cơ bản và thêm phần người nói, look, 2 kiểu chữ.<br>• Thêm kiểu chữ "phụ đề hộp" vào `dung.py`. Kiểu "từ khóa lớn" thì Cơ bản đã gần có. | Cả hai | Có đủ look và luật |
| **A3 – Máy dựng Avatar** | • `nao-avatar.py`: AI lập kế hoạch đoạn từ kịch bản (lời, look, chữ, hiệu ứng).<br>• Đọc thành tiếng cả bài → cắt tiếng → gửi HeyGen các đoạn người nói → tải clip.<br>• Làm "clip giả" cho đoạn chỉ có cảnh trám → chép mốc chữ → bộ não Cơ bản đặt cảnh trám, sticker, tiếng → `dung.py` dựng.<br>• **Thử**: dựng lại video Kelme theo kiểu mẫu 1, so với mẫu. | Claude | Video thử giống mẫu, chủ shop duyệt |
| **A4 – Kho hiệu ứng** | Cấu trúc kho, cách AI chọn hiệu ứng, 4 hiệu ứng đầu (bảng trên). `dung.py` đọc mục `hieu_ung` trong kế hoạch. | Claude | 4 hiệu ứng chạy trong video thử |
| **A5 – App** | • Màn Tạo video, phong cách Avatar. **Lời** lấy từ Dự án video, dán kịch bản, hoặc gõ ý tưởng cho AI viết. Chọn **kiểu chữ**. Chọn **thư mục cảnh trám**.<br>• **Cổng 1**: duyệt kế hoạch. Từng đoạn hiện ảnh look, lời, cảnh trám dự kiến. Đổi look được bằng cách bấm chọn. Có **ước tính tiền HeyGen** trước khi duyệt.<br>• **Cổng 2**: bản nháp, góp ý / chốt / cover / 📣 Tạo bài đăng, giống Video editor.<br>• Tab **Avatar** trong Kho: xem, thêm, sửa mô tả, xóa look.<br>• Khóa HeyGen thêm vào GitHub secret nếu máy chạy trên mạng cần dùng. | Claude, chủ shop chạy migration | Tạo được video từ app |
| **A6 – Chạy thật** | Làm 5 video thật, sửa luật theo góp ý. Đặt mốc `video-v5-avatar`. | Cả hai | 5 video đăng được |

**Góp ý ở bản nháp** mà cần làm lại hình người nói (đổi look, sửa lời) thì máy chỉ gửi HeyGen lại **đúng đoạn bị sửa**, các đoạn khác giữ nguyên. Sửa chữ, cảnh trám, tiếng thì không tốn tiền HeyGen.

## Chi phí ước tính mỗi video 90 giây

| Khoản | Ước tính |
|---|---|
| HeyGen làm hình người nói (khoảng 35 giây, 2,3–4 USD/phút tùy loại) | **1,3–2,3 USD** |
| HeyGen đọc thành tiếng cả bài | Chưa có giá rõ, A1 sẽ đo bằng `POST /v3/pricing/estimate` |
| AI lập kế hoạch + chọn cảnh trám (Claude) | khoảng 0,3–0,5 USD |
| **Tổng** | **khoảng 2–3 USD** |

Mỗi lần sửa một đoạn người nói tốn thêm khoảng 0,2–0,5 USD. Giá HeyGen lấy từ trang tổng hợp; A1 sẽ đối chiếu với giá thật trong tài khoản.

## Phần kỹ thuật (API HeyGen v3, khóa `HEYGEN_API_KEY`)

| Việc | Cách gọi |
|---|---|
| Giọng riêng | `GET /v3/models/audio/voices?type=private`, mỗi giọng có `voice_id`, `name`, `mode` (instant/professional) |
| Đọc thành tiếng | `POST /v3/models/audio/tts` gồm `voice_id`, `text`, `with_timestamps: true`. Trả về `audio_url`, `duration`, `original_words` (mốc từng chữ) |
| Tải file lên | `POST /v3/assets`, trả về `asset_id` |
| Làm hình người nói | `POST /v3/videos` gồm `type: "avatar"`, `avatar_id` (mã look), `audio_asset_id`, `aspect_ratio: "9:16"`, `resolution: "1080p"`, `engine` (mặc định Avatar IV), `callback_url` (tùy) |
| Chờ xong | `GET /v3/videos/{video_id}` đến khi `status` = `completed`, rồi tải `video_url` |
| Ước tính giá | `POST /v3/pricing/estimate` |

## Rủi ro và cách xử lý

- **Khớp miệng tiếng Việt kém**: A1 thử trước, chỉ tốn khoảng 0,5 USD. Nếu kém, đổi loại avatar (Avatar V / Avatar 6) rồi thử lại.
- **Không tìm thấy giọng clone qua API**: liệt kê giọng riêng để chủ shop nhận. Nếu giọng chỉ gắn với avatar video, dùng cách "gửi lời + mã avatar, không ghi giọng" để HeyGen tự dùng giọng mặc định. Khi đó tiếng các đoạn trám lấy từ một avatar video làm riêng (đắt hơn), nên báo chủ shop trước khi làm.
- **Chỗ nối tiếng giữa các đoạn bị lệch**: vì tiếng cả bài đọc một lần rồi mới cắt, các đoạn nối khít. Hình HeyGen chỉ khớp miệng theo khúc tiếng đó, không đổi tiếng.
- **Look trông giả khi đứng lâu**: giữ mỗi đoạn người nói ≤ 8–10 giây; dài hơn thì chèn cảnh trám hoặc đổi zoom.
- **Đạo đức / tin cậy**: avatar là chính chủ shop, giọng của chính chủ shop. Nên ghi "video có sử dụng AI" ở caption nếu nền tảng yêu cầu (TikTok có nhãn nội dung AI).
- **Khóa API**: chủ shop tự dán vào `.env`, không dán vào chat.

# Kế hoạch: phong cách video "Đồ họa"

**Đã chốt 2026-12-07.** Đ0 xong phần luật (còn khóa Gemini ở máy dựng). Đ1, Đ2, Đ3 xong code trên bản dev (chưa đẩy lên; Đ3 chờ chạy migration 0031 + thử thật trên app). Video thử Đ2: `thu-nghiem\thu-TF-tu-y-tuong.mp4` (từ ý tưởng, tốn $1,88 kể cả thử tư thế mới và 1 lần sửa).

Bản thử đã duyệt: `D:\SCS Video Studio\Phong cach rieng\Do Hoa\thu-nghiem\thu-FG-hay-AG-lan6.mp4`.

## Phong cách này là gì

Video dài theo kịch bản, phổ biến 45–60 giây, **không cần quay**. Mọi thứ đều là hình vẽ:
- nền giấy kẻ dòng;
- băng tiêu đề nghiêng;
- hình minh họa do AI vẽ, có thể vẽ lại từ ảnh giày thật;
- chữ viết tay hiện ra theo lời đọc;
- mũi tên, khoanh tròn, dấu ✓;
- nhân vật tư vấn viên dí dỏm, xuất hiện ở các ý chính;
- âm thanh theo nghĩa;
- màn kết có logo.

Khác biệt lớn với Video editor hiện tại: **không có footage**. Máy dựng làm từ **kịch bản → giọng đọc → hình**, thay cho cắt ghép footage.

## Đã chốt qua 6 lần thử

| # | Nội dung |
|---|---|
| 1 | **Giọng đọc**: giọng AI tiếng Việt (ElevenLabs). Tạm dùng giọng số 4 (Huy Le), sau này đổi sang giọng clone của chủ shop. **Hoặc** tải file ghi âm lên. |
| 2 | **Hình**: AI vẽ bằng Google Gemini. Mỗi lần vẽ kèm hình mẫu để giữ cùng nét. Vẽ lại được từ **ảnh giày thật** của shop, giữ màu gần giống. |
| 3 | **Nhân vật**: tư vấn viên dí dỏm, vẽ từ ảnh thật của chủ shop.<br>• Đồ thể thao: áo đen, quần short, tất bóng đá.<br>• Logo soccerstore.vn thật do máy dán lên áo, nên chữ luôn đúng.<br>• Có biểu cảm: miệng mấp máy theo giọng, chớp mắt, ngón tay nhịp, nháy mắt, kêu đau…<br>• Xuất hiện **2–3 giây ở mỗi ý chính**, khoảng **60–70%** video. Ẩn đi khi cần xem kỹ thông tin. |
| 4 | **Chữ viết tay**: hiện **theo nhịp lời đọc**, nói tới đâu hiện tới đó. **Không** có bàn tay cầm bút.<br>Màu chữ theo nghĩa: đỏ = xấu, xanh lá = tốt, xanh dương = giải thích, màu theo sản phẩm cho tên loại giày. |
| 5 | **Hiệu ứng**:<br>• Hình trượt hoặc bật vào, kèm tiếng xoẹt.<br>• Mũi tên phát sáng, ví dụ đinh cắm xuống rồi nhả lên.<br>• Đinh nhấp nháy sáng, khoanh tròn, vòng xoay, dấu ✓. |
| 6 | **Âm thanh**: theo **luật âm thanh theo nghĩa** đang dùng ở các phong cách khác: meme, tiếng tốt, tiếng xấu, lực…<br>• Tiếng vút thay vòng, không lặp một tiếng.<br>• Tiếng dồn trước màn kết.<br>• Nhạc nền nhỏ hơn lời khoảng 16 dB. |

## Luồng làm 1 video

1. **Tạo video**: chọn phong cách "Đồ họa" và nhập:
   - **Lời đọc**: lấy từ **Dự án video** (kịch bản đã viết), gõ ý tưởng ngắn để AI viết, hoặc dán thẳng kịch bản có sẵn.
   - **Giọng**: giọng AI, hoặc **tải file ghi âm**.
   - **Ảnh sản phẩm thật** (không bắt buộc), ví dụ ảnh đôi giày muốn vẽ lại.
2. **Máy lập "kế hoạch cảnh"**. AI chia video thành từng cảnh theo câu nói. Mỗi cảnh ghi rõ:
   - dùng khuôn bố cục nào;
   - hình nào (lấy trong kho hay vẽ mới, vẽ gì);
   - chữ viết tay gì, màu gì;
   - hiệu ứng gì;
   - nhân vật có xuất hiện không, tư thế nào;
   - tiếng gì.
   - 🔵 **Cổng duyệt 1, duyệt kế hoạch cảnh**: duyệt **lời đọc** và nội dung từng cảnh. Lời đọc chốt ở đây vì giọng được tạo sau bước này.
3. **Máy làm giọng và hình**:
   - tạo giọng đọc (hoặc lấy mốc thời gian từng chữ từ file ghi âm);
   - lấy hình có sẵn trong kho;
   - **vẽ hình còn thiếu**;
   - AI **tự soi lại hình**: bị cắt cụt, có chữ lạ, sai màu thì tự vẽ lại, tối đa 2 lần.
   - 🔵 **Cổng duyệt 2, duyệt hình**: bảng các hình **mới vẽ**, mỗi hình có nút "Đạt" và "Vẽ lại + góp ý". Hình đạt vào **kho**, video sau dùng lại.
     - Nếu video chỉ dùng hình đã có trong kho thì **bỏ qua cổng này**.
4. **Máy dựng bản nháp**, giống bản thử lần 6.
   - 🔵 **Cổng duyệt 3, xem bản nháp**: góp ý hoặc chốt, giống Video editor hiện tại.
   - Góp ý được về: chữ, tiếng, một hình cần vẽ lại, tư thế nhân vật, tốc độ đọc.
5. **Chốt**: file đặt tên theo dự án, bấm **📣 Tạo bài đăng** để sang module Đăng bài.

## Kho dùng chung, để video sau nhanh và rẻ hơn

- **Kho hình minh họa**:
  - **lưu trên mạng** (Supabase) để mọi máy dựng cùng dùng;
  - mỗi hình có tên, nhãn (FG, AG, đế, sân cỏ, cổ chân…) và sản phẩm nếu vẽ từ giày thật;
  - lưu kèm **điểm neo**: vị trí đinh, cổ chân, mũi giày… AI đánh dấu khi duyệt, để máy đặt mũi tên và khoanh tròn đúng chỗ.
- **Kho nhân vật**:
  - gồm tờ hồ sơ, các tư thế và các bản biểu cảm của từng tư thế;
  - kịch bản cần tư thế mới (cầm giày, khoanh tay, ngạc nhiên…) thì máy vẽ thêm rồi đưa vào cổng duyệt hình.
- **Cố định theo phong cách**: nền giấy, băng tiêu đề, font viết tay, màn kết, bảng màu chữ.

## Khuôn bố cục (AI chỉ chọn, không tự xếp)

Có 6 khuôn. Khuôn nào cũng chừa góc phải dưới cho nhân vật.

1. **Một hình giữa** + chữ trên / dưới.
2. **So sánh trên – dưới**: 2 hình kèm nhãn bên trái, ví dụ FG / AG.
3. **Hình trái – chữ phải**, ví dụ cảnh chân đi giày.
4. **Hình lớn + chú thích có mũi tên** chỉ vào điểm neo.
5. **Danh sách**: 3 hình nhỏ thành hàng ngang + chữ dưới mỗi hình.
6. **Câu chốt lớn**: chữ to giữa màn hình, nhân vật bên cạnh.

## Giai đoạn làm

| Giai đoạn | Việc | Ai làm |
|---|---|---|
| **Đ0 – Chuẩn bị** | Dán khóa `GEMINI_API_KEY` vào `.env` **máy dựng** (hiện mới có ở Content APP).<br>Chốt giọng.<br>Viết lại `luat-dung.md` + `thong-so.json` của Đồ họa (hiện đang là bản chép của review-tren-san). | Chủ shop: khóa, giọng<br>Claude: luật |
| **Đ1 – Máy dựng theo kế hoạch cảnh** ✅ code xong 2026-12-07 (`cong-cu/dung-do-hoa.py`, ví dụ kế hoạch: `Do Hoa/vi-du-ke-hoach-canh.json`) | Biến code thử thành công cụ chung: khuôn bố cục, chữ theo lời, hiệu ứng, nhân vật cử động, âm thanh theo nghĩa, màn kết.<br>Thử: dựng lại video FG/AG từ một file kế hoạch phải ra giống lần 6. | Claude |
| **Đ2 – Bộ não** ✅ code xong 2026-12-07 (`cong-cu/nao-do-hoa.py`, `kho_do_hoa.py`; kho hình tạm ở `Do Hoa/kho-hinh/`) | AI lập kế hoạch cảnh từ kịch bản; tìm hình trong kho; vẽ hình thiếu; tự soi hình; đánh dấu điểm neo; vẽ tư thế nhân vật mới. | Claude |
| **Đ3 – App** ✅ code xong 2026-12-07 (migration 0031, màn Tạo video + 3 cổng duyệt, `worker.py` lớp `ViecDoHoa`) | Tạo video Đồ họa (không cần footage, máy nào có phong cách này đều nhận được).<br>Cổng duyệt cảnh, cổng duyệt hình (nút vẽ lại), xem nháp / góp ý.<br>Tải file ghi âm, tải ảnh giày thật. | Claude |
| **Đ4 – Kho + chạy thật** | Trang Kho hình và Kho nhân vật trên app: xem, gắn nhãn, xóa.<br>Chạy thật 5 video, sửa luật theo góp ý. | Cả hai |

## Thiết kế Đ3 (chủ shop chốt 2026-12-07: dùng Footage, không thư mục → máy nào có Đồ họa, kéo neo + kho lên mạng để Đ4)

### Màn "Tạo video" khi chọn phong cách Đồ họa
Ô "Thư mục footage" đổi thành **"Thư mục chuẩn bị sẵn trên máy dựng (không bắt buộc)"**. Thư mục đặt chung chỗ với footage:

```
Footage\2026-12-08_giay-tf\
   adidas-f50-fg.jpg     ← ảnh giày thật (jpg/png). Đặt TÊN FILE = TÊN SẢN PHẨM để AI biết là giày gì
   ghi-am.m4a            ← (tùy) file ghi âm: dùng giọng này thay giọng AI (mp3 / m4a / wav)
   kich-ban.txt          ← (tùy) lời đọc / kịch bản
```

| Mục trên màn | Lựa chọn |
|---|---|
| **Lời đọc** | Lấy từ Dự án video (khi bấm tạo từ dự án) · Dán kịch bản · Gõ ý tưởng cho AI viết · Theo file `kich-ban.txt` trong thư mục · Theo file ghi âm (lời = đúng những gì nói trong file) |
| **Giọng** | Giọng AI (Huy Le) · File ghi âm (trong thư mục hoặc tải lên) |
| **Tải lên trực tiếp** (khi không vào được máy dựng) | Ảnh giày thật, file ghi âm. Mỗi file ≤ 50MB. Bấm "Tạo video" → app tải file lên xong mới giao việc cho máy |

- Thư mục và file tải lên **gộp chung** được. Trùng nhau thì ưu tiên: lời gõ trong app > `kich-ban.txt`; ghi âm tải lên > ghi âm trong thư mục.
- **Giao máy**: chọn thư mục → máy đang chứa thư mục đó. Không chọn → máy nào có phong cách Đồ họa và đang bật.

### Trang video: 3 cổng duyệt
1. **Kế hoạch cảnh**: hiện lời đọc + từng trang (hình gì, chữ gì, nhân vật, tiếng). Nút **Duyệt** hoặc **Làm lại theo góp ý**.
2. **Hình mới**: tự bỏ qua nếu không có hình mới.
   - Lưới ảnh, mỗi ảnh có chấm điểm neo.
   - Mỗi ảnh có ô góp ý + nút **Vẽ lại** (góp ý điểm neo lệch cũng ghi vào đây, máy đánh dấu lại).
   - Nút chung **Duyệt hình → dựng**: hình đạt vào kho.
3. **Bản nháp**: giống Video editor hiện tại: góp ý / chốt / cover / 📣 Tạo bài đăng.

### Phần kỹ thuật
- Migration 0031: video không cần footage, ghi loại video (footage / đồ họa), các bước duyệt mới. Chủ shop chạy 1 lần.
- Không cần cài lại phần "cổng" Supabase: file tải lên đi chung đường với cảnh trám.
- Để Đ4: kéo thả điểm neo, trang Kho hình, kho hình lên mạng.

## Chi phí ước tính mỗi video 30–45 giây

| Khoản | Lúc kho còn trống | Khi kho đã nhiều hình |
|---|---|---|
| AI lập kế hoạch cảnh + soi hình (Claude) | ~$0,2–0,3 | ~$0,2–0,3 |
| Giọng AI (ElevenLabs) | vài cent | vài cent |
| Vẽ hình (Gemini, ~$0,07/hình) | 10–15 hình ≈ $0,7–1,0 | 2–5 hình ≈ $0,15–0,35 |
| Tư thế nhân vật mới (gốc + biểu cảm) | ~$0,3 mỗi tư thế | thường không cần |
| **Tổng** | **~$1–1,5** | **~$0,4–0,7** |

Máy dựng mất khoảng 3–6 phút mỗi video, chưa tính thời gian duyệt.

## Rủi ro và cách xử lý

- **Mũi tên / khoanh lệch chỗ** (AI đánh dấu điểm neo sai): ở cổng duyệt hình có xem trước vị trí điểm neo, sai thì kéo lại hoặc bấm đánh dấu lại.
- **Nhân vật lệch nét** qua thời gian:
  - luôn dùng tờ hồ sơ làm mẫu;
  - ưu tiên tư thế có sẵn trong kho;
  - các bản biểu cảm do AI sửa từ đúng hình gốc (đã thử: khớp từng điểm ảnh).
- **AI viết sai chữ trong hình**: không bao giờ nhờ AI viết chữ. Chữ do máy viết; logo áo do máy dán logo thật.
- **Google đổi loại AI vẽ**: hình trong kho vẫn dùng được. Đổi loại thì vẽ lại tờ hồ sơ nhân vật và thử lại.
- **Bản quyền**:
  - không vẽ giống cầu thủ nổi tiếng;
  - logo hãng chỉ giữ khi vẽ đúng sản phẩm thật shop bán;
  - âm thanh Mario có thể bị YouTube báo bản quyền, theo luật đang có.
- **Clone giọng chủ shop**: tài khoản ElevenLabs đang dùng **3/3 chỗ giọng**. Muốn clone thì xóa một giọng cũ hoặc nâng gói. Cần chủ shop thu 1–3 phút giọng mẫu.

## Chủ shop đã chốt (2026-12-07)

1. **Lời đọc** có 3 cách:
   - mặc định lấy từ **Dự án video**;
   - gõ ý tưởng để AI viết;
   - **dán thẳng kịch bản có sẵn**.
2. **3 cổng duyệt** (cảnh → hình → nháp). Cổng hình tự bỏ qua khi không có hình mới.
3. **Kho hình đặt trên mạng** (Supabase), mọi máy dùng chung.
4. **Độ dài không cố định**, theo kịch bản, miễn nói hết ý.
   - Phổ biến 45–60 giây, có thể dài hơn.
   - Chi phí ở bảng trên tính cho video 30–45 giây. Video 60 giây tốn khoảng gấp 1,3–1,5 lần.
5. **Clone giọng**: làm sau. Tạm dùng giọng số 4 (Huy Le).
6. **Màn kết**: giữ như bản thử (nền đen, logo, "GIÀY BÓNG ĐÁ CHÍNH HÃNG").

## Hình tự vẽ + mô hình vẽ (chốt 2026-12-11)
- **Hình chủ shop tự vẽ** (góp ý "dùng nguyên file X"): máy dùng thẳng file, không vẽ. Khi chuyển sang bước dựng, hình được cất vào kho như hình AI vẽ.
  - Lúc nhận hình, AI **nhìn hình** rồi viết mô tả, nhãn và dòng **"dùng khi"** (~0,01 USD/hình) để video sau chọn đúng ngữ cảnh.
  - Trang Kho có ô **"Dùng khi"** để chủ shop sửa tay.
- Góp ý nhắc tên file mà máy không tìm thấy trong thư mục Footage của video thì máy **dừng và báo rõ**, không tự vẽ thay.
  - Lỗi 2026-12-11: file nằm nhầm thư mục, máy tự vẽ lại hết, mất ~2 USD.
- **Mô hình vẽ** chọn ở Cài đặt → Mô hình vẽ hình, riêng cho từng việc: vẽ hình minh họa, vẽ tư thế nhân vật, sửa chi tiết / biểu cảm.
  - Có: Gemini Flash / Pro, GPT Image (2, 2.6 Flare, 1.5, 1 Mini) và Seedream (ghi mã mô hình BytePlus).
  - Khóa trong `.env` máy dựng: `GEMINI_API_KEY`, `OPENAI_API_KEY`, `ARK_API_KEY`.
  - Cấu hình nằm trong `settings.mo_hinh_ai._ve`, chép vào video lúc tạo. Áp cho video Đồ họa tạo sau khi lưu.
  - GPT Image và Seedream đã viết code nhưng **chưa thử thật** (chưa có khóa).
  - Tài liệu Seedream của BytePlus không đọc được tự động, nên code theo mẫu API chuẩn (`/api/v3/images/generations`); lần đầu dùng có thể phải chỉnh.

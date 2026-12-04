/** Hướng dẫn chuẩn bị cảnh trám + ghi chú cho nhân viên (một chỗ chuẩn: Footage/<thư mục>/Canh tram/). */
export function HuongDanCanhTram({ footage, mo = false }: { footage: string; mo?: boolean }) {
  const thuMuc = `Footage\\${footage}\\Canh tram`;
  return (
    <details className="huong-dan" open={mo}>
      <summary><strong>📋 Cách chuẩn bị cảnh trám + ghi chú (đọc trước khi chuẩn bị)</strong></summary>

      <h3>1. Để file ở đâu</h3>
      <ul>
        <li>
          <strong>Chỗ chuẩn duy nhất:</strong> trên máy dựng, thư mục <code>{thuMuc}</code> (chưa có thì tạo, đúng tên{' '}
          <code>Canh tram</code>). Máy tự lấy hết, kể cả trong <strong>thư mục con</strong>.
        </li>
        <li>Nhiều file thì chia thư mục con theo chủ đề, vd <code>Canh tram\Anh san pham\</code>, <code>Canh tram\Video da bong\</code>.</li>
        <li>Không vào được máy dựng: tải lên ở ô bên dưới (mỗi file ≤ 50MB, máy tự chép về).</li>
        <li>File hoặc thư mục có tên bắt đầu bằng <code>_</code> thì máy <strong>bỏ qua</strong> (dùng để cất file nháp).</li>
      </ul>

      <h3>2. File và tên file</h3>
      <ul>
        <li><strong>Ảnh:</strong> .jpg .png .webp. Ảnh PNG đã tách nền thì máy đặt thành thẻ ảnh nhỏ trên người nói.</li>
        <li><strong>Video:</strong> .mp4 .mov, quay dọc là tốt nhất (ngang vẫn dùng được, máy đặt giữa trên nền mờ). Mỗi video 3–15 giây là đủ.</li>
        <li>
          <strong>Tên file nói lên nội dung</strong>, viết không dấu, nối bằng gạch ngang. Vd <code>de-tf-dinh-dam.jpg</code>,{' '}
          <code>sut-bong-cham-xa.mp4</code>, <code>hop-giay-kelme.jpg</code>. Tránh tên kiểu <code>IMG_1234.jpg</code>.
        </li>
        <li>Không đặt 2 file trùng tên ở 2 thư mục con khác nhau.</li>
      </ul>

      <h3>3. Ghi chú cho máy đọc</h3>
      <p>
        Tạo file <code>ghi-chu.txt</code> trong <code>Canh tram</code> (hoặc trong từng thư mục con). Soạn bằng Notepad, lưu bình thường.
        <strong> Mỗi dòng 1 file</strong>, theo mẫu:
      </p>
      <pre className="run-log">{`<tên file> : <dùng lúc nói gì / câu nào> ; <lưu ý thêm>`}</pre>
      <p>Ví dụ:</p>
      <pre className="run-log">{`de-tf-dinh-dam.jpg : lúc nói về đế TF, đinh dăm bám sân ; ảnh chính hãng
sut-bong-cham-xa.mp4 : đoạn "sút thử thấy bóng đi rất căng" ; chỉ dùng giây 3–6, giữ tiếng sút
poron.png : lúc nói "đệm Poron hấp thụ lực" ; ảnh tách nền
hop-giay-kelme.jpg : đầu video, lúc giới thiệu sản phẩm
logo-cu.png : KHÔNG dùng
* : ảnh trong thư mục này là ảnh chính hãng, dùng khi nói tổng quan về giày`}</pre>
      <ul>
        <li><strong>Ghi câu nói hoặc ý cụ thể</strong> ("lúc nói đệm Poron") thay vì vị trí chung chung ("đoạn giữa video").</li>
        <li>Với video: <strong>ghi giây dùng được</strong> nếu chỉ một khúc đẹp ("chỉ dùng giây 3–6"), và "giữ tiếng" nếu muốn nghe tiếng thật.</li>
        <li>File nào <strong>không được dùng</strong> thì ghi rõ "KHÔNG dùng".</li>
        <li>Dòng bắt đầu bằng <code>*</code> = lưu ý chung cho cả thư mục đó.</li>
        <li>Không có ghi chú máy vẫn tự chọn theo tên file và nội dung ảnh, nhưng có ghi chú thì đặt đúng chỗ hơn hẳn.</li>
      </ul>

      <h3>4. Ghi chú chung cho cả video (không riêng cảnh trám)</h3>
      <ul>
        <li><code>Footage\{footage}\Key.txt</code>: chữ chính của video (máy dùng cho hook và chữ cover).</li>
        <li><code>Footage\{footage}\Ghi chu.txt</code>: lưu ý khi dựng, vd "C17 bỏ, coi như nằm trong C16", "chữ cover: KELME V-MACH | NHẸ 257 GRAM".</li>
      </ul>

      <h3>5. Xong</h3>
      <p>Bỏ đủ file + ghi chú rồi bấm <strong>"✓ Xong cảnh trám"</strong>. Bỏ thêm file sau đó vẫn được: lúc gửi góp ý bản nháp máy tự lấy file mới.</p>
    </details>
  );
}

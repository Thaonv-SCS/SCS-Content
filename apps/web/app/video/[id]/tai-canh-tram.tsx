'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { tenAnToan } from '@/lib/video';

const TOI_DA_MB = 50; // giới hạn 1 file của Supabase gói miễn phí

export function TaiCanhTram({ job, daCo, doHoa }: { job: string; daCo: string[]; doHoa?: boolean }) {
  const router = useRouter();
  const [dang, setDang] = useState(false);
  const [log, setLog] = useState<string[]>([]);

  async function tai(files: FileList | null) {
    if (!files?.length) return;
    setDang(true);
    const sb = supabaseBrowser();
    const ghi: string[] = [];
    for (const f of Array.from(files)) {
      if (f.size > TOI_DA_MB * 1024 * 1024) {
        ghi.push(`✗ ${f.name}: nặng ${(f.size / 1048576).toFixed(0)}MB > ${TOI_DA_MB}MB — chép bằng USB vào ${doHoa ? 'thư mục chuẩn bị sẵn trên máy dựng' : 'thư mục "Canh tram" trong thư mục footage'}`);
        continue;
      }
      const { error } = await sb.storage.from('video-xem').upload(`${job}/canh-tram/${tenAnToan(f.name)}`, f, { upsert: true });
      ghi.push(error ? `✗ ${f.name}: ${error.message}` : `✓ ${f.name}`);
      setLog([...ghi]);
    }
    setLog(ghi);
    setDang(false);
    router.refresh();
  }

  return (
    <div className="settings wide">
      {doHoa ? (
        <label>
          <strong>Tải ảnh giày thật / file ghi âm / kich-ban.txt</strong>
          <span className="meta">Đặt tên ảnh = tên sản phẩm (vd <code>adidas-f50-tf.jpg</code>). Mỗi file ≤ {TOI_DA_MB}MB.</span>
          <input type="file" multiple accept="image/*,audio/*,.txt,.m4a,.mp3,.wav" disabled={dang} onChange={(e) => tai(e.currentTarget.files)} />
        </label>
      ) : (
        <label>
          <strong>Tải ảnh / video cảnh trám</strong>
          <span className="meta">
            Chỉ dùng khi không vào được máy dựng. Đặt tên file nói lên nội dung (vd <code>da-bong-troi-mua.jpg</code>). Mỗi file ≤ {TOI_DA_MB}MB;
            video nặng hơn thì chép bằng USB vào thư mục <code>Canh tram</code> trong thư mục footage trên máy dựng (chỗ chuẩn).
            Ghi chú cho file tải lên: ghi vào ô "Ghi chú về cảnh trám" bên dưới, cùng mẫu <code>tên file : dùng lúc nói gì ; lưu ý</code>.
          </span>
          <input type="file" multiple accept="image/*,video/*" disabled={dang} onChange={(e) => tai(e.currentTarget.files)} />
        </label>
      )}
      {dang && <span className="meta">Đang tải…</span>}
      {!!log.length && <pre className="run-log">{log.join('\n')}</pre>}
      {!!daCo.length && <div className="meta">Đã có trên kho: {daCo.join(', ')}</div>}
    </div>
  );
}

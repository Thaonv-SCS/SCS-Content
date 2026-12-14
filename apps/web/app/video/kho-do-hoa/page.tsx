import Link from 'next/link';
import { requireVideo } from '@/lib/auth';
import { docHieuUng, docKho, docLook, LoiKho } from '@/lib/kho-do-hoa';
import { TheLook } from './the-look';
import { TheHinh, TheTuThe } from './the-kho';

/** Kho Đồ họa (Đ4): hình minh họa + nhân vật dùng chung mọi máy dựng (nằm trên GitHub, nhánh kho-do-hoa). */
export default async function KhoDoHoa({ searchParams }: { searchParams: Promise<{ tab?: string; nhan?: string; q?: string }> }) {
  const me = await requireVideo();
  const sp = await searchParams;
  const tab = sp.tab === 'nhan-vat' ? 'nhan-vat' : sp.tab === 'avatar' ? 'avatar' : sp.tab === 'hieu-ung' ? 'hieu-ung' : 'hinh';
  const sua = me.role === 'admin' || me.videoQuyen.includes('lam');

  let kho: Awaited<ReturnType<typeof docKho>> | null = null;
  let look: Awaited<ReturnType<typeof docLook>> | null = null;
  let hieuUng: Awaited<ReturnType<typeof docHieuUng>> | null = null;
  let loi: string | null = null;
  try {
    [kho, look, hieuUng] = await Promise.all([docKho(), tab === 'avatar' ? docLook() : Promise.resolve(null),
      tab === 'hieu-ung' ? docHieuUng() : Promise.resolve(null)]);
  } catch (e) {
    loi = e instanceof LoiKho ? e.message : `Lỗi đọc kho: ${(e as Error).message}`;
  }

  const q = (sp.q ?? '').trim().toLowerCase();
  const tatCaNhan = [...new Set((kho?.hinh ?? []).flatMap((h) => h.nhan))].sort((a, b) => a.localeCompare(b, 'vi'));
  const hinh = (kho?.hinh ?? []).filter((h) => (!sp.nhan || h.nhan.includes(sp.nhan))
    && (!q || `${h.ten} ${h.mo_ta} ${h.nhan.join(' ')} ${h.san_pham}`.toLowerCase().includes(q)));
  const link = (o: Record<string, string | undefined>) => {
    const u = new URLSearchParams(Object.entries({ tab, nhan: sp.nhan, q: sp.q, ...o }).filter(([, v]) => v) as [string, string][]);
    return `/video/kho-do-hoa?${u}`;
  };

  return (
    <>
      <p><Link href="/video">← Video editor</Link></p>
      <h1>Kho Đồ họa</h1>
      <p className="meta">
        Hình minh họa + nhân vật dùng chung cho video phong cách Đồ họa. Hình được duyệt ở bước duyệt hình tự vào kho; video sau
        dùng lại không tốn tiền vẽ. Sửa / xóa ở đây thì máy dựng nhận trong khoảng 10 phút.
      </p>
      <div className="inline wrap">
        <Link href={link({ tab: 'hinh' })} className={`chip ${tab === 'hinh' ? 'active' : ''}`}>Hình ({kho?.hinh.length ?? '…'})</Link>
        <Link href={link({ tab: 'nhan-vat' })} className={`chip ${tab === 'nhan-vat' ? 'active' : ''}`}>Nhân vật ({kho?.tuThe.length ?? '…'} tư thế)</Link>
        <Link href={link({ tab: 'avatar' })} className={`chip ${tab === 'avatar' ? 'active' : ''}`}>Avatar (look người nói)</Link>
        <Link href={link({ tab: 'hieu-ung' })} className={`chip ${tab === 'hieu-ung' ? 'active' : ''}`}>Hiệu ứng</Link>
      </div>
      {loi && <p className="warn">⚠ {loi}</p>}

      {kho && tab === 'hinh' && (
        <>
          <form className="inline wrap" action="/video/kho-do-hoa">
            <input type="hidden" name="tab" value="hinh" />
            {sp.nhan && <input type="hidden" name="nhan" value={sp.nhan} />}
            <input name="q" defaultValue={sp.q ?? ''} placeholder="Tìm tên, mô tả, nhãn…" style={{ marginTop: 0, minWidth: 240 }} />
            <button type="submit" className="ghost">Tìm</button>
          </form>
          <div className="inline wrap">
            <Link href={link({ nhan: undefined })} className={`chip ${!sp.nhan ? 'active' : ''}`}>Tất cả nhãn</Link>
            {tatCaNhan.map((n) => <Link key={n} href={link({ nhan: n })} className={`chip ${sp.nhan === n ? 'active' : ''}`}>{n}</Link>)}
          </div>
          {!hinh.length && <p className="muted">Không có hình nào khớp.</p>}
          <div className="luoi-hinh">
            {hinh.map((h) => <TheHinh key={h.ten} h={h} sua={sua} />)}
          </div>
          <p className="meta">Chấm hồng = điểm neo (chỗ máy khoanh tròn / chỉ mũi tên). Bấm ảnh để xem bản gốc.</p>
        </>
      )}

      {look && tab === 'avatar' && (
        <>
          <p className="meta">
            Look người nói của video phong cách Avatar. <strong>Thêm look mới</strong>: tạo trên web HeyGen (Avatar → thêm look) — máy dựng
            tự thấy trong khoảng 10 phút, AI xem ảnh và viết mô tả. Look xóa trên HeyGen thì tự biến mất ở đây.
            Mô tả sai (nhất là <strong>giày trong khung</strong>) thì bấm Sửa — máy chọn look theo mô tả này.
            {look.capNhat && <> Máy cập nhật lần cuối: {look.capNhat}.</>}
          </p>
          {!look.look.length && <p className="muted">Chưa có look nào trên kho (máy dựng có phong cách Avatar chưa đẩy kho lên).</p>}
          <div className="luoi-hinh">
            {look.look.map((l) => <TheLook key={l.id} l={l} sua={sua} />)}
          </div>
        </>
      )}

      {hieuUng && tab === 'hieu-ung' && (
        <>
          <p className="meta">
            Máy tự chọn hiệu ứng hợp với lời khi lập kế hoạch. Muốn hiệu ứng nào ở chỗ nào thì <strong>gọi đúng tên</strong> trong ghi chú
            khi tạo video hoặc góp ý, ví dụ: “trang 6 dùng hiệu ứng Ô che nắng khi nói không phơi nắng”, “chỗ nói giá làm thẻ giá”.
            Hiệu ứng chưa có trong kho thì bộ não tạm dùng cái gần nhất và ghi lại trong “Bộ não ghi chú” — nhắn Claude làm thêm.
          </p>
          {!hieuUng.length && <p className="muted">Chưa có hiệu ứng nào (máy dựng chưa đẩy thư mục Hieu ung lên).</p>}
          {[['', 'Dùng chung (Cơ bản, Avatar…)'], ['Do Hoa', 'Phong cách Đồ họa']].map(([pc, tieuDe]) => {
            const ds = hieuUng!.filter((h) => h.phong_cach === pc);
            if (!ds.length) return null;
            return (
              <section key={pc}>
                <h2 style={{ marginTop: 18 }}>{tieuDe} <span className="muted">({ds.length})</span></h2>
                <div className="luoi-hinh">
                  {ds.map((h) => (
                    <div key={h.ma} className="card">
                      {h.co_xem && (
                        <video src={`/video/kho-do-hoa/anh?p=${encodeURIComponent(`Hieu ung/${h.ma}/xem.mp4`)}&v=${h.sha_xem.slice(0, 8)}`}
                          controls loop muted playsInline preload="metadata" style={{ width: '100%', borderRadius: 8, background: '#000' }} />
                      )}
                      <strong>{h.ten}</strong> <span className="muted">({h.ma})</span>
                      <p className="meta">Dùng khi: {h.dung_khi}</p>
                      {Object.keys(h.tham_so).length > 0 && (
                        <details>
                          <summary className="meta">Tham số</summary>
                          <ul className="meta">{Object.entries(h.tham_so).map(([k, v]) => <li key={k}><code>{k}</code>: {String(v)}</li>)}</ul>
                        </details>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </>
      )}

      {kho && tab === 'nhan-vat' && (
        <>
          <div className="luoi-hinh">
            {kho.tuThe.map((t) => <TheTuThe key={t.ten} t={t} sua={sua} />)}
          </div>
          <p className="meta">
            Ảnh đầu = tư thế chính, các ảnh sau = biểu cảm (miệng mở, nhắm mắt…) máy dùng để nhân vật nói / chớp mắt.
            4 tư thế gốc (chỉ tay, dang tay, like, đau) không xóa được; tư thế máy vẽ thêm khi làm video thì xóa được.
          </p>
        </>
      )}
    </>
  );
}

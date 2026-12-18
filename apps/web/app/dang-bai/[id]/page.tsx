import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireQuyen } from '@/lib/auth';
import { formatDateTime } from '@/lib/format';
import { supabaseServer } from '@/lib/supabase';
import { KHO_ANH, type AnhBai } from '@app/dang-bai';
import type { AnhHien } from '../anh-bai';
import { TuLamMoi } from '../../video/tu-lam-moi';
import { SO_LIEU, TEN_KENH, trangThaiKenh } from '../chung';
import { FormBai } from '../form-bai';
import { DangTayForm, ThuLaiForm, XoaBaiForm } from '../kenh-nut';

type Kenh = {
  id: string; kenh: string; kieu: string | null; trang_thai: string; gio_dang: string | null; tre: boolean;
  da_dang_luc: string | null; link: string | null; loi: string | null;
  so_lieu: Record<string, number> | null; so_lieu_moc: Record<string, Record<string, number>>; so_lieu_luc: string | null;
};

const so = (v: number | undefined, ma: string) =>
  v == null ? '—' : ma === 'engagementRate' ? `${Number(v).toFixed(1)}%` : Math.round(Number(v)).toLocaleString('vi-VN');

const TEN_NGUON_ANH: Record<string, string> = {
  'anh-that': 'Ảnh thật — máy dựng chọn + chỉnh', feedback: 'Feedback — máy dựng làm khung', 'anh-mang': 'Ảnh mạng — máy dựng ghép',
};

export default async function BaiDang({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ kq?: string }> }) {
  const { id } = await params;
  const { kq } = await searchParams;
  await requireQuyen('dang-bai');
  const supabase = await supabaseServer();
  const { data: b } = await supabase.from('dang_bai').select('*, dang_bai_kenh(*)').eq('id', id).maybeSingle();
  if (!b) notFound();
  const { data: v } = b.video_job_id
    ? await supabase.from('video_jobs').select('id, ten, ket_qua').eq('id', b.video_job_id).maybeSingle()
    : { data: null };
  const kenh = ((b.dang_bai_kenh ?? []) as Kenh[]).sort((x, y) => x.kenh.localeCompare(y.kenh));
  const dangChay = b.viec === 'dang-chay' || kenh.some((k) => k.trang_thai === 'cho-chuan-bi');
  const fileChot = (v?.ket_qua as { file?: string } | null)?.file ?? null;
  const coSoLieu = kenh.some((k) => k.so_lieu);
  const daDang = kenh.some((k) => k.trang_thai === 'da-dang' || k.trang_thai === 'dang-tay');
  const laAnh = b.loai === 'anh';
  // bài ảnh: link xem ảnh trong kho (ký tạm 1 giờ)
  const anhGoc = (laAnh ? b.anh ?? [] : []) as AnhBai[];
  const duGoc = (laAnh ? b.anh_du ?? [] : []) as AnhBai[];
  const tatCa = [...anhGoc, ...duGoc];
  const { data: links } = tatCa.length
    ? await supabase.storage.from(KHO_ANH).createSignedUrls(tatCa.map((a) => a.p), 3600)
    : { data: [] as { signedUrl: string }[] };
  const hien = (a: AnhBai, i: number): AnhHien => ({ p: a.p, w: a.w, h: a.h, ten: a.ten, url: links?.[i]?.signedUrl ?? '' });
  const anh = anhGoc.map((a, i) => hien(a, i));
  const anhDu = duGoc.map((a, i) => hien(a, anhGoc.length + i));
  const daLenBuffer = anhGoc.filter((a) => a.buffer_id).length;

  return (
    <>
      <TuLamMoi bat={dangChay} giay={10} />
      <p><Link href="/dang-bai">← Đăng bài</Link></p>
      <div className="inline title-row">
        <h1>{b.ten}</h1>
        <span className="badge">{daDang ? '✅ Đã đăng' : b.trang_thai === 'soan' ? 'Đang soạn' : b.trang_thai === 'da-duyet' ? 'Đã duyệt' : 'Đã hủy'}</span>
        {b.trang_thai !== 'huy' && !daDang && <XoaBaiForm id={b.id} />}
        <Link href="/dang-bai/moi" className="button ghost">＋ Tạo bài khác</Link>
      </div>
      <p className="meta">
        {laAnh ? `${TEN_NGUON_ANH[b.nguon] ?? 'Bài ảnh'} · ${anhGoc.length} ảnh${daLenBuffer ? ` (${daLenBuffer} đã có trên Buffer)` : ''}${b.thu_muc ? ` · thư mục gốc: ${b.thu_muc}` : ''}`
          : b.nguon === 'video' && v ? <>Từ Video editor: <Link href={`/video/${v.id}`}>{v.ten}</Link></> : 'Video dựng tay'}
        {b.dai_giay ? ` · dài ${Math.round(Number(b.dai_giay))}s` : ''}
        {b.dung_luong ? ` · ${(Number(b.dung_luong) / 1048576).toFixed(0)} MB` : ''}
        {b.buffer_asset_id ? ' · video đã có trên Buffer' : ''}
        {b.duyet_luc ? ` · duyệt lúc ${formatDateTime(b.duyet_luc)}` : ''}
      </p>
      {b.viec === 'dang-chay' && <p className="meta">⏳ Đang chạy (tải {laAnh ? 'ảnh' : 'video'} lên Buffer / AI viết caption)… trang tự cập nhật.</p>}
      {b.loi && <p className="warn">⚠ {b.loi}</p>}

      {!!kenh.length && (
        <div className="card">
          <h2 className="md-h">Từng kênh</h2>
          <table>
            <tbody>
              {kenh.map((k) => {
                const tt = trangThaiKenh(k.trang_thai);
                return (
                  <tr key={k.id}>
                    <td><strong>{TEN_KENH[k.kenh]}</strong>{k.kieu && <div className="meta">{k.kieu === 'post' ? 'bài video thường' : k.kieu === 'anh' ? 'bài ảnh' : k.kieu}</div>}</td>
                    <td>
                      <span className={tt.lop}>{tt.ten}</span>
                      {k.gio_dang && <div className="meta">{k.trang_thai === 'da-dang' || k.trang_thai === 'dang-tay' ? 'đăng' : 'giờ đăng'} {formatDateTime(k.da_dang_luc ?? k.gio_dang)}{k.tre ? ' (trễ giờ hẹn vì Buffer hết chỗ)' : ''}</div>}
                      {k.loi && <div className="warn">{k.loi}</div>}
                    </td>
                    <td>{k.link ? <a href={k.link} target="_blank" rel="noreferrer">Xem bài trên {TEN_KENH[k.kenh]} ↗</a> : (k.trang_thai === 'da-dang' || k.trang_thai === 'dang-tay') && <span className="meta">chưa có link</span>}</td>
                    <td>
                      {k.trang_thai === 'loi' && (
                        <div className="settings">
                          <ThuLaiForm kenhId={k.id} />
                          <DangTayForm kenhId={k.id} />
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {coSoLieu && (
        <div className="card scroll">
          <h2 className="md-h">Số liệu sau đăng</h2>
          <table>
            <thead>
              <tr><th>Kênh</th><th>Mốc</th>{SO_LIEU.map((m) => <th key={m.ma}>{m.ten}</th>)}</tr>
            </thead>
            <tbody>
              {kenh.filter((k) => k.so_lieu).flatMap((k) => {
                const dong: [string, Record<string, number>][] = [
                  ...(['1d', '7d', '30d'] as const).filter((m) => k.so_lieu_moc?.[m]).map((m) => [`sau ${m.replace('d', ' ngày')}`, k.so_lieu_moc[m]] as [string, Record<string, number>]),
                  ['mới nhất', k.so_lieu!],
                ];
                return dong.map(([moc, sl], i) => (
                  <tr key={`${k.id}-${moc}`}>
                    <td>{i === 0 ? TEN_KENH[k.kenh] : ''}</td>
                    <td className="meta">{moc}</td>
                    {SO_LIEU.map((m) => <td key={m.ma}>{so(sl[m.ma], m.ma)}</td>)}
                  </tr>
                ));
              })}
            </tbody>
          </table>
          <p className="meta">App chỉ lấy số liệu 1 lần khi bài tròn 7 ngày (tiết kiệm lượt gọi Buffer) — số liệu mới nhất xem trên nền tảng.</p>
        </div>
      )}

      {kq && <p className={kq.startsWith('✓') ? 'on' : 'warn'}>{kq.startsWith('✓') ? kq : `Đã tạo bài nhưng chưa lên lịch được: ${kq}`}</p>}
      <FormBai
        fileChot={fileChot}
        bai={{
          id: b.id, ten: b.ten, nguon: b.nguon, loai: laAnh ? 'anh' : 'video', anh, anh_du: anhDu, link_drive: b.link_drive, san_pham: b.san_pham, ghi_chu: b.ghi_chu,
          caption: b.caption ?? '', tieu_de: b.tieu_de ?? null, kenh: b.kenh ?? [], gio_dang: b.gio_dang, trang_thai: b.trang_thai, dang_chay: b.viec === 'dang-chay', da_dang: daDang,
          caption_ai: !!b.caption_ai,
        }}
      />

    </>
  );
}

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { co, requireVideo } from '@/lib/auth';
import { TaoTuVideoForm } from '../../dang-bai/kenh-nut';
import { formatDateTime } from '@/lib/format';
import { supabaseServer } from '@/lib/supabase';
import {
  KIEU_CHU_AVATAR, mayDangLam, NGUON_LOI, NGUON_LOI_AVATAR, nhanTrangThai, TAO_COVER, usd,
  type Cong1Avatar, type KieuChuAvatar, type NguonLoi, type NguonLoiAvatar,
} from '@/lib/video';
import { Markdown } from '../markdown';
import { TuLamMoi } from '../tu-lam-moi';
import { AdminChayLai, AdminChuyenMay, BatDau, DuyetDanY, DuyetHinh, DuyetThe, GopYChot, HuyViec, TaoCover, XongCanhTram } from './khung-duyet';
import { CongAvatar, VeCong1 } from './cong-avatar';
import { HuongDanCanhTram } from './huong-dan-canh-tram';
import { TaiCanhTram } from './tai-canh-tram';

type SuKien = { id: number; loai: string; noi_dung: Record<string, any>; nguoi: string | null; created_at: string };

const NHAN_SU_KIEN: Record<string, string> = {
  'dan-y': '📝 Máy nộp dàn ý', 'the': '🎴 Máy nộp thẻ đồ họa', 'nhap': '🎬 Máy nộp bản nháp', 'duyet': '✓ Duyệt',
  'gop-y': '💬 Góp ý', 'chot': '🏁 Chốt', 'huy': '✕ Hủy', 'loi': '⚠ Lỗi', 'thong-bao': 'ℹ Admin',
  'doan-avatar': '🧑 Máy nộp kế hoạch đoạn',
};

/** Ghi chú duyệt cổng 1 video Avatar là JSON → câu ngắn cho bảng lịch sử. */
function tomTatGhiChu(gc: unknown): string {
  if (typeof gc !== 'string' || !gc.startsWith('{')) return typeof gc === 'string' ? gc : '';
  try {
    const j = JSON.parse(gc) as { sua?: Record<string, unknown>; ghi_chu?: string; uoc_usd?: number };
    return [j.ghi_chu, j.sua && Object.keys(j.sua).length ? `sửa ${Object.keys(j.sua).length} đoạn` : '',
      j.uoc_usd != null ? `ước tính HeyGen $${Number(j.uoc_usd).toFixed(2)}` : ''].filter(Boolean).join(' · ');
  } catch { return gc; }
}

export default async function VideoChiTiet({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireVideo();
  const supabase = await supabaseServer();
  const [{ data: v }, { data: sk }, { data: nguoi }] = await Promise.all([
    supabase.from('video_jobs').select('*').eq('id', id).maybeSingle(),
    supabase.from('video_su_kien').select('id,loai,noi_dung,nguoi,created_at').eq('job_id', id).order('id'),
    supabase.rpc('video_ten_nguoi'),
  ]);
  if (!v) notFound();
  const suKien = (sk ?? []) as SuKien[];
  const ten = new Map(((nguoi ?? []) as { user_id: string; ten: string }[]).map((n) => [n.user_id, n.ten]));
  const cuoi = (loai: string) => [...suKien].reverse().find((s) => s.loai === loai)?.noi_dung;
  const danY = cuoi('dan-y');
  const the = cuoi('the');
  const nhap = cuoi('nhap');
  const loi = cuoi('loi');
  const lam = me.videoQuyen.includes('lam');
  const duyet = me.videoQuyen.includes('duyet');
  const admin = me.role === 'admin';
  const doHoa = v.loai === 'do-hoa';
  const avatar = v.loai === 'avatar';
  const congAv = cuoi('doan-avatar') as Cong1Avatar | undefined;
  const nguon = (v.nguon ?? {}) as { loai_loi?: NguonLoi; noi_dung?: string; kieu_chu?: KieuChuAvatar; san_pham?: string };

  const kho = supabase.storage.from('video-xem');
  const link = async (p?: string) => (p ? (await kho.createSignedUrl(p, 3600)).data?.signedUrl ?? null : null);
  const [anhThe, xemNhap, anhCover, taiCover, canhTram] = await Promise.all([
    link(the?.anh_duyet),
    link(nhap?.xem),
    link(nhap?.cover),
    nhap?.cover
      ? kho.createSignedUrl(nhap.cover, 3600, { download: `cover-${String(v.ten).replace(/[^\p{L}\p{N}]+/gu, '-')}.jpg` })
        .then((r) => r.data?.signedUrl ?? null)
      : Promise.resolve(null),
    ['cho-canh-tram', 'cho-tai-len', ...(doHoa || avatar ? ['cho-duyet-dan-y', 'cho-duyet-the'] : [])].includes(v.trang_thai) ? kho.list(`${id}/canh-tram`, { limit: 200 }) : Promise.resolve({ data: [] }),
  ]);
  // cổng duyệt hình (Đồ họa): link xem từng hình máy vẽ
  type HinhMoi = {
    ten: string; loai: string; anh?: string; mo_ta?: string; van_de?: string; dat_soi?: boolean; lan_ve?: number;
    anh_sach?: string; neo?: Record<string, [number, number]>; neo_mo_ta?: Record<string, string>;
  };
  const hinhMoi: (HinhMoi & { url: string | null; url_sach: string | null })[] = doHoa && v.trang_thai === 'cho-duyet-the' && the?.hinh
    ? await Promise.all((the.hinh as HinhMoi[]).map(async (h) => ({ ...h, url: await link(h.anh), url_sach: h.anh_sach ? await link(h.anh_sach) : null })))
    : [];
  // admin: máy nào làm + chi phí AI của video này
  const [{ data: may }, { data: chiPhi }] = admin
    ? await Promise.all([
      v.worker_id ? supabase.from('video_workers').select('ten').eq('id', v.worker_id).maybeSingle() : Promise.resolve({ data: null }),
      supabase.from('llm_calls').select('purpose,model,cost_usd').eq('job_id', id),
    ])
    : [{ data: null }, { data: null }];
  const tongChiPhi = (chiPhi ?? []).reduce((t, r) => t + Number(r.cost_usd), 0);
  // admin: máy khác đang hoạt động + có footage này (để chuyển máy khi máy đang làm hỏng)
  const { data: mayKhac } = admin
    ? await supabase.from('video_workers').select('id,ten,footage,phong_cach').eq('trang_thai', 'hoat-dong')
    : { data: null };
  const chuyenDuoc = ((mayKhac ?? []) as { id: string; ten: string; footage: string[]; phong_cach: { ten: string }[] }[])
    .filter((m) => m.id !== v.worker_id && (v.footage ? m.footage.includes(v.footage) : m.phong_cach.some((p) => p.ten === v.phong_cach))).map(({ id: mid, ten: mten }) => ({ id: mid, ten: mten }));

  return (
    <>
      <TuLamMoi bat={mayDangLam(v.trang_thai)} />
      <p><Link href="/video">← Video editor</Link></p>
      <div className="inline title-row">
        <h1>{v.ten}</h1>
        <span className={`badge ${v.trang_thai === 'loi' ? 'warn' : ''}`}>{nhanTrangThai(v.trang_thai, v.loai)}</span>
      </div>
      <p className="meta">
        {v.footage ?? (doHoa ? 'không dùng thư mục' : '')} · phong cách {v.phong_cach}
        {doHoa && nguon.loai_loi && <> · lời: {NGUON_LOI[nguon.loai_loi] ?? nguon.loai_loi}</>}
        {avatar && nguon.loai_loi && <> · lời: {NGUON_LOI_AVATAR[nguon.loai_loi as NguonLoiAvatar] ?? nguon.loai_loi}
          {nguon.kieu_chu && <> · chữ: {KIEU_CHU_AVATAR[nguon.kieu_chu] ?? nguon.kieu_chu}</>}{nguon.san_pham && <> · sản phẩm: {nguon.san_pham}</>}</>} · tạo bởi {ten.get(v.tao_boi) ?? '—'} lúc {formatDateTime(v.created_at)}
        {admin && <> · máy <strong>{may?.ten ?? '—'}</strong> · chi phí AI <strong>{usd(tongChiPhi)}</strong></>}
        {v.du_an_id && <> · 🎬 dựng theo kịch bản của <a href={`/du-an/${v.du_an_id}`}>{(v.kich_ban as { du_an?: string } | null)?.du_an ?? 'dự án'}</a></>}
      </p>
      {v.thong_bao && <p className={v.trang_thai === 'loi' ? 'warn' : 'meta'}>{mayDangLam(v.trang_thai) ? '⏳ ' : ''}{v.thong_bao}</p>}

      {/* ───── Bước hiện tại ───── */}
      {(doHoa || avatar) && nguon.noi_dung && (
        <details className="card"><summary className="meta">{(avatar ? NGUON_LOI_AVATAR[nguon.loai_loi as NguonLoiAvatar] : NGUON_LOI[nguon.loai_loi ?? 'y-tuong']) ?? nguon.loai_loi}: nội dung đã nhập</summary>
          <pre className="run-log" style={{ whiteSpace: 'pre-wrap' }}>{nguon.noi_dung}</pre>
        </details>
      )}

      {v.trang_thai === 'cho-tai-len' && (
        <div className="card settings wide">
          <h2 className="md-h">Tải file lên</h2>
          <p className="meta">Video chưa giao cho máy: tải nốt file (ảnh giày thật, ghi âm, kich-ban.txt) rồi bấm Bắt đầu.</p>
          {lam ? (
            <>
              <TaiCanhTram job={id} doHoa daCo={(canhTram.data ?? []).filter((f) => f.id).map((f) => f.name)} />
              <BatDau job={id} />
            </>
          ) : <p className="meta">Chờ người làm tải file.</p>}
        </div>
      )}

      {doHoa && v.trang_thai === 'cho-duyet-dan-y' && danY && (
        <div className="card settings wide">
          <h2 className="md-h">Kế hoạch cảnh</h2>
          <Markdown text={danY.dan_y_md ?? ''} />
          {lam && (
            <details className="card"><summary className="meta">🖌 Tải hình tự vẽ lên (khi không chép được vào thư mục trên máy dựng)</summary>
              <TaiCanhTram job={id} doHoa daCo={(canhTram.data ?? []).filter((f) => f.id).map((f) => f.name)} />
            </details>
          )}
          {lam ? <DuyetDanY job={id} coCauHoi={false} doHoa /> : <p className="meta">Chờ người làm duyệt.</p>}
        </div>
      )}

      {doHoa && v.trang_thai === 'cho-duyet-the' && the && (
        <div className="card settings wide">
          <h2 className="md-h">Hình mới ({hinhMoi.length})</h2>
          <p className="meta">Chấm hồng trên hình = điểm neo (chỗ máy đặt mũi tên / vòng tròn) — <strong>kéo chấm bằng chuột</strong> tới đúng chỗ (không tốn tiền). Hình vẽ sai thì ghi góp ý dưới hình đó.</p>
          {lam && (
            <details className="card"><summary className="meta">🖌 Tải hình tự vẽ lên (khi không chép được vào thư mục trên máy dựng)</summary>
              <TaiCanhTram job={id} doHoa daCo={(canhTram.data ?? []).filter((f) => f.id).map((f) => f.name)} />
            </details>
          )}
          {lam ? <DuyetHinh job={id} hinh={hinhMoi} /> : <p className="meta">Chờ người làm duyệt hình.</p>}
        </div>
      )}

      {avatar && v.trang_thai === 'cho-duyet-dan-y' && congAv && (
        <div className="card settings wide">
          <h2 className="md-h">Cổng 1 — kế hoạch đoạn</h2>
          <CongAvatar job={id} c={congAv} admin={admin} lam={lam || admin} />
          {lam && (
            <details className="card"><summary className="meta">🎞 Tải thêm cảnh trám lên (khi không chép được vào thư mục Canh tram trên máy dựng)</summary>
              <TaiCanhTram job={id} daCo={(canhTram.data ?? []).filter((f) => f.id).map((f) => f.name)} />
            </details>
          )}
        </div>
      )}

      {!doHoa && !avatar && v.trang_thai === 'cho-duyet-dan-y' && danY && (
        <div className="card settings wide">
          <h2 className="md-h">Dàn ý</h2>
          <Markdown text={danY.dan_y_md ?? ''} />
          {!!danY.cau_hoi?.length && (
            <div className="verify"><strong>Câu hỏi cần trả lời</strong><ol>{danY.cau_hoi.map((c: string, i: number) => <li key={i}>{c}</li>)}</ol></div>
          )}
          <details><summary><strong>Cảnh trám cần chuẩn bị</strong></summary><Markdown text={danY.can_tram_md ?? ''} /></details>
          <HuongDanCanhTram footage={v.footage} />
          {lam ? <DuyetDanY job={id} coCauHoi={!!danY.cau_hoi?.length} /> : <p className="meta">Chờ người làm duyệt.</p>}
        </div>
      )}

      {v.trang_thai === 'cho-canh-tram' && (
        <div className="card settings wide">
          <h2 className="md-h">Cảnh trám</h2>
          {danY?.can_tram_md && <Markdown text={danY.can_tram_md} />}
          <HuongDanCanhTram footage={v.footage} mo />
          {lam ? (
            <>
              <TaiCanhTram job={id} daCo={(canhTram.data ?? []).filter((f) => f.id).map((f) => f.name)} />
              <XongCanhTram job={id} />
            </>
          ) : <p className="meta">Chờ người làm chuẩn bị cảnh trám.</p>}
        </div>
      )}

      {!doHoa && v.trang_thai === 'cho-duyet-the' && the && (
        <div className="card settings wide">
          <h2 className="md-h">Thẻ đồ họa + chỗ đặt cảnh trám</h2>
          {anhThe && <img src={anhThe} alt="Các thẻ đồ họa, có đánh số" className="the-duyet" />}
          <Markdown text={the.dat_canh_tram_md ?? ''} />
          {lam ? <DuyetThe job={id} /> : <p className="meta">Chờ người làm duyệt thẻ.</p>}
        </div>
      )}

      {(v.trang_thai === 'cho-xem-nhap' || v.trang_thai === 'xong') && nhap && (
        <div className="card settings wide">
          <h2 className="md-h">{v.trang_thai === 'xong' ? 'Bản cuối' : `Bản nháp lần ${nhap.lan ?? 1}`} · {nhap.dai}s</h2>
          <div className="nhap-va-cover">
            {xemNhap ? <video src={xemNhap} controls playsInline className="video-xem" /> : <p className="meta">Bản xem thử đã hết hạn lưu trên mạng.</p>}
            {anhCover ? (
              <figure className="cover-xem">
                <img src={anhCover} alt={`Ảnh cover: ${nhap.cover_chu ?? ''}`} />
                <figcaption className="meta">
                  Cover (đã đóng vào vài khung hình đầu video){taiCover && <> · <a href={taiCover}>⬇ Tải ảnh cover</a></>}
                </figcaption>
                {v.trang_thai === 'cho-xem-nhap' && duyet && <TaoCover job={id} daCo />}
              </figure>
            ) : v.trang_thai === 'cho-xem-nhap' && (
              <div className="cover-xem">
                <p className="meta">Bản nháp này chưa có cover.</p>
                {nhap.cover_loi && <p className="warn">Lần trước máy không làm được cover: {nhap.cover_loi}</p>}
                {duyet ? <TaoCover job={id} daCo={false} /> : <p className="meta">Người duyệt bấm "Tạo cover" để máy làm.</p>}
              </div>
            )}
          </div>
          <p className="meta">{v.trang_thai === 'xong' ? 'File chốt (tải lên Drive để đăng)' : 'File đầy đủ trên máy dựng'}: <code>{nhap.file}</code>{nhap.cover_file && <> · cover: <code>{nhap.cover_file}</code></>}</p>
          {!!nhap.loi_nghi_ngo?.length && (
            <details><summary className="warn">Máy nghi ngờ {nhap.loi_nghi_ngo.length} chỗ (xem lại giúp)</summary>
              <ul>{nhap.loi_nghi_ngo.map((l: any, i: number) => <li key={i}>giây {Number(l.giay).toFixed(1)} — {l.muc}: {l.mo_ta}</li>)}</ul>
            </details>
          )}
          {v.trang_thai === 'xong'
            ? <div className="inline wrap">
                <p className="on">Đã chốt{v.phut_cong != null ? ` · ${v.phut_cong} phút công người` : ''} · {v.dung_duoc === 'co' ? 'dùng được' : v.dung_duoc === 'sua-nhieu' ? 'phải sửa nhiều' : 'không dùng được'}</p>
                {co(me, 'dang-bai') && <TaoTuVideoForm video={id} />}
              </div>
            : duyet ? <GopYChot job={id} doHoa={doHoa} /> : <p className="meta">Chờ người duyệt xem.</p>}
          {avatar && v.trang_thai === 'cho-xem-nhap' && lam && <VeCong1 job={id} />}
        </div>
      )}

      {v.trang_thai === 'loi' && (
        <div className="card settings wide">
          <strong className="warn">Máy gặp lỗi{loi?.buoc ? ` ở bước "${nhanTrangThai(loi.buoc, v.loai)}"` : ''}</strong>
          {admin ? (
            <>
              {loi?.chi_tiet && <pre className="run-log">{String(loi.chi_tiet).slice(-1500)}</pre>}
              <AdminChayLai job={id} doHoa={doHoa} avatar={avatar} />
              {avatar && <VeCong1 job={id} />}
              {!!chuyenDuoc.length && <><span className="meta">Hoặc chuyển sang máy khác có footage này:</span><AdminChuyenMay job={id} may={chuyenDuoc} /></>}
            </>
          ) : <p className="meta">Báo admin xem giúp.</p>}
        </div>
      )}

      {v.trang_thai === 'huy' && <p className="off">Video đã hủy — máy không làm tiếp.{admin ? ' Admin mở lại được bằng "đặt lại bước" bên dưới.' : ''}</p>}

      {lam && v.trang_thai !== 'xong' && v.trang_thai !== 'huy' && (
        <details className="card"><summary className="meta">Không làm video này nữa?</summary><HuyViec job={id} /></details>
      )}

      {admin && v.trang_thai !== 'loi' && (
        <details className="card"><summary className="meta">Admin: đặt lại bước / chuyển máy</summary>
          <div className="settings wide">
            <AdminChayLai job={id} doHoa={doHoa} avatar={avatar} />
            {chuyenDuoc.length
              ? <><span className="meta">Chuyển sang máy khác có footage này (làm lại từ dàn ý):</span><AdminChuyenMay job={id} may={chuyenDuoc} /></>
              : <span className="meta">Không máy nào khác {v.footage ? `có thư mục footage "${v.footage}"` : `có phong cách "${v.phong_cach}"`} để chuyển.</span>}
          </div>
        </details>
      )}

      {/* ───── Lịch sử ───── */}
      <h2>Lịch sử</h2>
      <div className="card scroll">
        <table>
          <tbody>
            {suKien.map((s) => (
              <tr key={s.id}>
                <td className="meta" style={{ whiteSpace: 'nowrap' }}>{formatDateTime(s.created_at)}</td>
                <td>{NHAN_SU_KIEN[s.loai] ?? s.loai}{s.nguoi ? ` · ${ten.get(s.nguoi) ?? ''}` : ''}</td>
                <td>
                  {tomTatGhiChu(s.noi_dung?.ghi_chu)
                    || (s.loai === 'gop-y' ? [s.noi_dung?.gop_y, s.noi_dung?.gop_y_cover && (s.noi_dung.gop_y_cover === TAO_COVER ? 'bấm Tạo cover' : `cover: ${s.noi_dung.gop_y_cover}`)].filter(Boolean).join(' · ') : '')
                    || s.noi_dung?.ly_do || (s.loai === 'chot' ? [s.noi_dung.phut != null && `${s.noi_dung.phut} phút`, s.noi_dung.dung_duoc].filter(Boolean).join(' · ') : '')
                    || (s.loai === 'nhap' ? `lần ${s.noi_dung.lan} · ${s.noi_dung.dai}s` : '') || (s.loai === 'thong-bao' ? `${s.noi_dung.admin_dat}: ${s.noi_dung.ly_do}` : '')}
                </td>
              </tr>
            ))}
            {!suKien.length && <tr><td className="muted">Chưa có gì — máy chưa nhận việc.</td></tr>}
          </tbody>
        </table>
      </div>
      {admin && !!chiPhi?.length && (
        <details className="card"><summary className="meta">Chi phí AI từng bước ({usd(tongChiPhi)})</summary>
          <table><tbody>{chiPhi.map((c, i) => <tr key={i}><td>{c.purpose}</td><td className="meta">{c.model}</td><td>{usd(Number(c.cost_usd))}</td></tr>)}</tbody></table>
        </details>
      )}
    </>
  );
}

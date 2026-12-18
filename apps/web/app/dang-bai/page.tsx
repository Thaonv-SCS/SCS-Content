import Link from 'next/link';
import { laAdmin, requireQuyen } from '@/lib/auth';
import { formatDateTime } from '@/lib/format';
import { supabaseServer } from '@/lib/supabase';
import { TuLamMoi } from '../video/tu-lam-moi';
import { type BaiKenh } from '@app/dang-bai';
import { bieuTuongKenh, congNgay, dauNgayISO, dauTuan, gioPhutVN, KY_HIEU_KENH, ngayVN, TEN_KENH, thuNgayVN, trangThaiKenh } from './chung';
import { DangTayForm, XoaBaiForm } from './kenh-nut';

type Kenh = { id: string; kenh: string; trang_thai: string; gio_dang: string | null; tre: boolean; loi: string | null; link: string | null; buffer_post_id?: string | null };
type Bai = { id: string; ten: string; loai?: string; trang_thai: string; gio_dang: string | null; viec: string; loi: string | null; kenh: string[] | null; dang_bai_kenh: Kenh[] };

/** Kênh để hiện trên lịch: bài đang soạn chưa có dòng kênh → lấy kênh đã chọn, coi là nháp. */
const kenhHien = (b: Bai): Kenh[] =>
  b.dang_bai_kenh.length ? b.dang_bai_kenh
    : (b.kenh ?? []).map((k) => ({ id: k, kenh: k, trang_thai: 'soan', gio_dang: null, tre: false, loi: null, link: null }));
const tenTT = (t: string) => (t === 'soan' ? 'Đang soạn (chưa lên lịch)' : trangThaiKenh(t).ten);

function TheBai({ b, gio = true }: { b: Bai; gio?: boolean }) {
  const ks = [...kenhHien(b)].sort((x, y) => x.kenh.localeCompare(y.kenh));
  return (
    <Link href={`/dang-bai/${b.id}`} className={`lich-bai ${b.trang_thai === 'soan' ? 'lich-soan' : ''}`}>
      <span className="meta">{gio && b.gio_dang ? gioPhutVN(b.gio_dang) : ''}{b.trang_thai === 'soan' ? ' · đang soạn' : ''}</span>
      <strong>{b.loai === 'anh' ? '🖼 ' : ''}{b.ten}</strong>
      <span className="lich-kenh">
        {ks.map((k) => (
          <span key={k.kenh} className={`chip ${trangThaiKenh(k.trang_thai).lop}`} title={`${TEN_KENH[k.kenh]}: ${tenTT(k.trang_thai)}${k.tre ? ' (trễ giờ hẹn vì Buffer hết chỗ)' : ''}`}>
            {KY_HIEU_KENH[k.kenh]} {bieuTuongKenh(k.trang_thai)}
          </span>
        ))}
        {b.viec === 'dang-chay' && <span className="meta">⏳</span>}
        {b.loi && <span className="warn">⚠</span>}
      </span>
    </Link>
  );
}

/** Bài ngoài app (đăng tay trên nền tảng / tạo tay trong Buffer): cùng caption, cùng ngày, cách nhau ≤ 90 phút → gộp 1 thẻ. */
type NhomNgoai = { luc: string; chu: string; ds: BaiKenh[] };
function gopNgoai(ds: BaiKenh[]): NhomNgoai[] {
  const nhom: NhomNgoai[] = [];
  for (const b of ds) {
    const chu = b.chu.trim().slice(0, 80);
    const g = nhom.find((x) => x.chu === chu && ngayVN(x.luc) === ngayVN(b.luc) && Math.abs(+new Date(x.luc) - +new Date(b.luc)) <= 90 * 60_000
      && !x.ds.some((y) => y.kenh === b.kenh));
    if (g) g.ds.push(b);
    else nhom.push({ luc: b.luc, chu, ds: [b] });
  }
  return nhom;
}
const LOAI_BAI: Record<BaiKenh['loai'], string> = { video: '🎬', anh: '🖼', 'nhieu-anh': '🖼', chu: '📝' };
const TT_NGOAI: Record<string, string> = { sent: '✅', scheduled: '⏰', sending: '⏳', error: '❌' };
const tenLoai = (b: BaiKenh) =>
  b.loai === 'video' ? (b.kieu === 'reel' ? 'reel' : 'video') : b.loai === 'nhieu-anh' ? `${b.soAnh} ảnh` : b.loai === 'anh' ? 'ảnh' : 'chữ';

function TheNgoai({ g, gio = true }: { g: NhomNgoai; gio?: boolean }) {
  const dong = (g.chu.split('\n')[0] ?? '').slice(0, 70) || '(không có chữ)';
  return (
    <div className="lich-bai lich-ngoai" title={g.ds[0]!.chu}>
      <span className="meta">{gio ? `${gioPhutVN(g.luc)} · ` : ''}{g.ds.some((b) => b.tay) ? 'đăng tay' : 'tạo trong Buffer'}</span>
      <span>{dong}</span>
      <span className="lich-kenh">
        {[...g.ds].sort((x, y) => x.kenh.localeCompare(y.kenh)).map((b) => {
          const nd = <>{KY_HIEU_KENH[b.kenh]} {LOAI_BAI[b.loai]}{b.loai === 'nhieu-anh' ? `×${b.soAnh}` : ''} {TT_NGOAI[b.trangThai] ?? ''}</>;
          const tt = `${TEN_KENH[b.kenh]}: ${tenLoai(b)}${b.tay ? ' — đăng tay trên nền tảng' : ' — tạo trong Buffer'}`;
          return b.link
            ? <a key={b.id} href={b.link} target="_blank" className="chip" title={tt}>{nd}</a>
            : <span key={b.id} className="chip" title={tt}>{nd}</span>;
        })}
      </span>
    </div>
  );
}

/** Bảng khung giờ: mỗi giờ (giờ VN) mỗi kênh đã đăng bao nhiêu bài trong 4 tuần. */
function KhungGio({ ds }: { ds: BaiKenh[] }) {
  const dem: Record<number, Record<string, number>> = {};
  for (const b of ds) {
    const h = Number(new Date(b.luc).toLocaleString('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', hour12: false })) % 24;
    (dem[h] ??= {})[b.kenh] = (dem[h][b.kenh] ?? 0) + 1;
  }
  const gio = Object.keys(dem).map(Number).sort((a, b) => a - b);
  const kenh = ['facebook', 'tiktok', 'instagram'];
  const max = Math.max(1, ...gio.flatMap((h) => kenh.map((k) => dem[h]![k] ?? 0)));
  const o = (n: number) => (n ? { background: `color-mix(in srgb, var(--accent) ${Math.round(12 + (n / max) * 50)}%, transparent)` } : undefined);
  if (!gio.length) return <p className="muted">Chưa có bài nào.</p>;
  return (
    <table className="khung-gio">
      <thead><tr><th>Giờ</th>{kenh.map((k) => <th key={k}>{TEN_KENH[k]}</th>)}<th>Tổng</th></tr></thead>
      <tbody>
        {gio.map((h) => {
          const tong = kenh.reduce((t, k) => t + (dem[h]![k] ?? 0), 0);
          return (
            <tr key={h}>
              <td>{String(h).padStart(2, '0')}:00–{String(h).padStart(2, '0')}:59</td>
              {kenh.map((k) => <td key={k} style={o(dem[h]![k] ?? 0)}>{dem[h]![k] || ''}</td>)}
              <td><strong>{tong}</strong></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export default async function DangBai({ searchParams }: { searchParams: Promise<{ xem?: string; ngay?: string; ngoai?: string }> }) {
  const me = await requireQuyen('dang-bai');
  const sp = await searchParams;
  const xem = sp.xem === 'ngay' ? 'ngay' : 'tuan';
  const homNay = ngayVN(new Date());
  const ngay = /^\d{4}-\d{2}-\d{2}$/.test(sp.ngay ?? '') ? sp.ngay! : homNay;
  const tu = xem === 'tuan' ? dauTuan(ngay) : ngay;
  const soNgay = xem === 'tuan' ? 7 : 1;
  const den = congNgay(tu, soNgay);
  const hienNgoai = sp.ngoai !== '0';

  const supabase = await supabaseServer();
  const chon = 'id, ten, loai, trang_thai, gio_dang, viec, loi, kenh, dang_bai_kenh(id, kenh, trang_thai, gio_dang, tre, loi, link, buffer_post_id)';
  const [{ data: trongKy }, { data: soan }, { data: loiKenh }, { count: choSlot }, lanChay] = await Promise.all([
    supabase.from('dang_bai').select(chon).neq('trang_thai', 'huy').gte('gio_dang', dauNgayISO(tu)).lt('gio_dang', dauNgayISO(den)).order('gio_dang'),
    supabase.from('dang_bai').select(chon).eq('trang_thai', 'soan').order('updated_at', { ascending: false }).limit(50),
    supabase.from('dang_bai_kenh').select('id, kenh, loi, gio_dang, dang_bai!inner(id, ten, trang_thai, link_drive)').eq('trang_thai', 'loi').neq('dang_bai.trang_thai', 'huy').order('gio_dang'),
    supabase.from('dang_bai_kenh').select('id', { count: 'exact', head: true }).in('trang_thai', ['cho-chuan-bi', 'nhap-buffer']),
    laAdmin(me) ? supabase.from('settings').select('value').eq('key', 'dang_bai_lan_chay').maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const bai = (trongKy ?? []) as unknown as Bai[];
  const dangSoan = ((soan ?? []) as unknown as Bai[]).filter((b) => !b.gio_dang || b.gio_dang < dauNgayISO(tu) || b.gio_dang >= dauNgayISO(den));
  const canTay = (loiKenh ?? []) as unknown as { id: string; kenh: string; loi: string | null; gio_dang: string | null; dang_bai: { id: string; ten: string; link_drive: string | null } }[];
  const lan = lanChay.data?.value as { luc?: string; loi?: string[]; nhat_ky?: string[] } | undefined;
  const dangChay = bai.some((b) => b.viec === 'dang-chay') || dangSoan.some((b) => b.viec === 'dang-chay');

  // Bài ngoài app (Buffer chép về cả bài đăng tay trên nền tảng). Story FB/IG bỏ: phần lớn là reel tự chia sẻ lại.
  let ngoai: NhomNgoai[] = [];
  let bonTuan: BaiKenh[] = [];
  let loiNgoai = '';
  let ghiChuNgoai = '';
  if (hienNgoai) {
    try {
      // Bản lưu do hàng chờ làm mới 4 giờ / lần ban ngày (4 tuần qua → 8 ngày tới) — mở trang KHÔNG gọi Buffer (tiết kiệm lượt gọi)
      const { data: luu, error: loiLuu } = await supabase.rpc('dang_bai_buffer', { k: 'dang_bai_buffer_bai' });
      if (loiLuu) throw new Error(loiLuu.message);
      const banLuu = luu as { luc: string; tu: string; den: string; ds: BaiKenh[] } | null;
      if (!banLuu) throw new Error('chưa có bản lưu — hàng chờ ban ngày sẽ lấy về.');
      const tuISO = dauNgayISO(tu);
      const denISO = dauNgayISO(den);
      const trongTam = (b: BaiKenh, a: string, z: string) => b.luc >= a && b.luc < z;
      const tuan = banLuu.ds.filter((b) => trongTam(b, tuISO, denISO));
      const bon = banLuu.ds.filter((b) => trongTam(b, dauNgayISO(congNgay(homNay, -27)), dauNgayISO(congNgay(homNay, 1))));
      ghiChuNgoai = tuISO < banLuu.tu || denISO > banLuu.den
        ? `Bài đăng tay chỉ lưu từ ${ngayVN(banLuu.tu)} đến ${ngayVN(banLuu.den)} — ngoài khoảng này không hiện.`
        : `Bài đăng tay cập nhật lúc ${gioPhutVN(banLuu.luc)} ${ngayVN(banLuu.luc)} (4 giờ / lần ban ngày).`;
      const hien = tuan.filter((b) => b.kieu !== 'story');
      const ids = hien.map((b) => b.id);
      const { data: cuaApp } = ids.length
        ? await supabase.from('dang_bai_kenh').select('buffer_post_id').in('buffer_post_id', ids)
        : { data: [] as { buffer_post_id: string }[] };
      const biet = new Set((cuaApp ?? []).map((x) => x.buffer_post_id));
      ngoai = gopNgoai(hien.filter((b) => !biet.has(b.id)));
      bonTuan = bon.filter((b) => b.kieu !== 'story' && b.trangThai === 'sent');
    } catch (e) {
      loiNgoai = `Không có bài đăng ngoài app: ${(e as Error).message}`;
    }
  }
  /** Số bài từng kênh trong 1 ngày: kênh của bài app (trừ bỏ / đang soạn) + bài ngoài app. */
  const demNgay = (n: string) => {
    const d: Record<string, number> = {};
    for (const b of bai) for (const k of b.dang_bai_kenh) {
      const g = k.gio_dang ?? b.gio_dang;
      if (k.trang_thai !== 'huy' && b.trang_thai !== 'soan' && g && ngayVN(g) === n) d[k.kenh] = (d[k.kenh] ?? 0) + 1;
    }
    for (const g of ngoai) for (const b of g.ds) if (ngayVN(b.luc) === n) d[b.kenh] = (d[b.kenh] ?? 0) + 1;
    return ['facebook', 'tiktok', 'instagram'].filter((k) => d[k]).map((k) => `${KY_HIEU_KENH[k]} ${d[k]}`).join(' · ');
  };

  const cacNgay = Array.from({ length: soNgay }, (_, i) => congNgay(tu, i));
  const link = (x: string, n: string, ng = hienNgoai) => `/dang-bai?xem=${x}&ngay=${n}${ng ? '' : '&ngoai=0'}`;

  return (
    <>
      <TuLamMoi bat={dangChay} giay={15} />
      <div className="inline title-row">
        <h1>Đăng bài</h1>
        <Link href="/dang-bai/moi" className="button">+ Bài video (dựng tay)</Link>
        <Link href="/dang-bai/moi?loai=anh" className="button">+ Bài ảnh</Link>
      </div>
      <p className="meta">
        Video từ Video editor: mở video đã chốt → bấm "📣 Tạo bài đăng". Duyệt xong app tự tải video lên Buffer và tự lên lịch khi tới giờ
        (gói Buffer miễn phí giữ tối đa 10 bài lên lịch; app kiểm mỗi 2 giờ).
        {!!choSlot && <> · <strong>{choSlot}</strong> kênh đang chờ lên lịch.</>}
      </p>

      {!!canTay.length && (
        <div className="card">
          <h2 className="md-h warn">⚠ Cần đăng tay ({canTay.length})</h2>
          <table>
            <tbody>
              {canTay.map((k) => (
                <tr key={k.id}>
                  <td><Link href={`/dang-bai/${k.dang_bai.id}`}>{k.dang_bai.ten}</Link><div className="meta">{TEN_KENH[k.kenh]}{k.gio_dang ? ` · hẹn ${formatDateTime(k.gio_dang)}` : ''}</div></td>
                  <td className="warn">{k.loi ?? 'Lỗi'}</td>
                  <td>{k.dang_bai.link_drive && <a href={k.dang_bai.link_drive} target="_blank">Tải video</a>}</td>
                  <td><DangTayForm kenhId={k.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="inline wrap lich-dieu-huong">
        <span className="inline">
          <Link href={link('tuan', ngay)} className={`chip ${xem === 'tuan' ? 'active' : ''}`}>Tuần</Link>
          <Link href={link('ngay', ngay)} className={`chip ${xem === 'ngay' ? 'active' : ''}`}>Ngày</Link>
        </span>
        <Link href={link(xem, congNgay(tu, -soNgay))}>← {xem === 'tuan' ? 'Tuần trước' : 'Hôm trước'}</Link>
        <Link href={link(xem, homNay)}>Hôm nay</Link>
        <Link href={link(xem, congNgay(tu, soNgay))}>{xem === 'tuan' ? 'Tuần sau' : 'Hôm sau'} →</Link>
        <strong>{xem === 'tuan' ? `${thuNgayVN(dauNgayISO(tu))} – ${thuNgayVN(dauNgayISO(congNgay(tu, 6)))}` : thuNgayVN(dauNgayISO(tu))}</strong>
        <Link href={link(xem, ngay, !hienNgoai)} className={`chip ${hienNgoai ? 'active' : ''}`}
          title="Bài đăng tay thẳng trên Facebook / TikTok / Instagram hoặc tạo tay trong Buffer (Buffer tự chép về, có thể trễ vài chục phút)">
          {hienNgoai ? '✓ ' : ''}Hiện bài đăng tay
        </Link>
      </div>
      {loiNgoai && <p className="warn">{loiNgoai}</p>}
      {ghiChuNgoai && <p className="meta">{ghiChuNgoai}</p>}

      {xem === 'tuan' ? (
        <div className="lich-tuan">
          {cacNgay.map((n) => {
            const trong = [
              ...bai.filter((b) => b.gio_dang && ngayVN(b.gio_dang) === n).map((b) => ({ luc: b.gio_dang!, el: <TheBai key={b.id} b={b} /> })),
              ...ngoai.filter((g) => ngayVN(g.luc) === n).map((g) => ({ luc: g.luc, el: <TheNgoai key={g.ds[0]!.id} g={g} /> })),
            ].sort((x, y) => x.luc.localeCompare(y.luc));
            const dem = demNgay(n);
            return (
              <div key={n} className={`lich-ngay ${n === homNay ? 'lich-hom-nay' : ''}`}>
                <Link href={link('ngay', n)} className="lich-ngay-ten">{thuNgayVN(dauNgayISO(n))}</Link>
                {dem && <span className="meta lich-dem">{dem}</span>}
                {trong.map((x) => x.el)}
                {!trong.length && <span className="muted">—</span>}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card">
          {!bai.length && !ngoai.length && <p className="muted">Ngày này chưa có bài nào.</p>}
          {demNgay(tu) && <p className="meta">Trong ngày: {demNgay(tu)}</p>}
          {[
            ...bai.map((b) => ({ luc: b.gio_dang ?? '', b, g: null as NhomNgoai | null })),
            ...ngoai.map((g) => ({ luc: g.luc, b: null as Bai | null, g })),
          ].sort((x, y) => x.luc.localeCompare(y.luc)).map(({ b, g }) => g ? (
            <div key={g.ds[0]!.id} className="lich-dong">
              <strong className="lich-gio">{gioPhutVN(g.luc)}</strong>
              <TheNgoai g={g} gio={false} />
            </div>
          ) : b && (
            <div key={b.id} className="lich-dong">
              <strong className="lich-gio">{b.gio_dang ? gioPhutVN(b.gio_dang) : ''}</strong>
              <div>
                <Link href={`/dang-bai/${b.id}`}><strong>{b.loai === 'anh' ? '🖼 ' : ''}{b.ten}</strong></Link>
                {b.trang_thai === 'soan' && <><span className="meta"> · đang soạn (chưa lên lịch) </span><XoaBaiForm id={b.id} gon /></>}
                {b.loi && <div className="warn">{b.loi}</div>}
                <div className="inline wrap">
                  {[...kenhHien(b)].sort((x, y) => x.kenh.localeCompare(y.kenh)).map((k) => (
                    <span key={k.kenh} className={`chip ${trangThaiKenh(k.trang_thai).lop}`}>
                      {bieuTuongKenh(k.trang_thai)} {TEN_KENH[k.kenh]}: {tenTT(k.trang_thai)}
                      {k.gio_dang && k.gio_dang !== b.gio_dang ? ` (${gioPhutVN(k.gio_dang)})` : ''}
                      {k.link && <> · <a href={k.link} target="_blank">xem bài</a></>}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {hienNgoai && !loiNgoai && (
        <details className="card">
          <summary><strong>Khung giờ đã đăng — 4 tuần gần nhất</strong> <span className="meta">({bonTuan.length} bài đã đăng, gồm cả đăng tay; không tính story)</span></summary>
          <p className="meta">Mỗi ô = số bài đã đăng trong khung giờ đó (giờ Việt Nam). Ô đậm = giờ đang dày bài, ô trống = giờ còn trống.</p>
          <KhungGio ds={bonTuan} />
        </details>
      )}

      {!!dangSoan.length && (
        <>
          <h2>Đang soạn</h2>
          <div className="card">
            {dangSoan.map((b) => (
              <div key={b.id} className="lich-dong">
                <span className="lich-gio meta">{b.gio_dang ? formatDateTime(b.gio_dang) : 'chưa chọn giờ'}</span>
                <Link href={`/dang-bai/${b.id}`}>{b.ten}</Link>
                <XoaBaiForm id={b.id} gon />
              </div>
            ))}
          </div>
        </>
      )}

      {laAdmin(me) && (
        <details className="card">
          <summary className="meta">Admin: lần chạy hàng chờ gần nhất {lan?.luc ? `— ${formatDateTime(lan.luc)}` : '— chưa chạy lần nào'}{lan?.loi?.length ? ' ⚠' : ''}</summary>
          {!!lan?.loi?.length && <ul className="warn">{lan.loi.map((l, i) => <li key={i}>{l}</li>)}</ul>}
          {!!lan?.nhat_ky?.length && <pre className="run-log">{lan.nhat_ky.join('\n')}</pre>}
          <p className="meta">Chạy tự động mỗi 2 giờ trên GitHub (Actions → "Dang bai"). Muốn chạy ngay: vào đó bấm "Run workflow".</p>
        </details>
      )}
    </>
  );
}

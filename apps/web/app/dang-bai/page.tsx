import Link from 'next/link';
import { laAdmin, requireQuyen } from '@/lib/auth';
import { formatDateTime } from '@/lib/format';
import { supabaseServer } from '@/lib/supabase';
import { TuLamMoi } from '../video/tu-lam-moi';
import { bieuTuongKenh, congNgay, dauNgayISO, dauTuan, gioPhutVN, KY_HIEU_KENH, ngayVN, TEN_KENH, thuNgayVN, trangThaiKenh } from './chung';
import { DangTayForm, XoaBaiForm } from './kenh-nut';

type Kenh = { id: string; kenh: string; trang_thai: string; gio_dang: string | null; tre: boolean; loi: string | null; link: string | null };
type Bai = { id: string; ten: string; trang_thai: string; gio_dang: string | null; viec: string; loi: string | null; kenh: string[] | null; dang_bai_kenh: Kenh[] };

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
      <strong>{b.ten}</strong>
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

export default async function DangBai({ searchParams }: { searchParams: Promise<{ xem?: string; ngay?: string }> }) {
  const me = await requireQuyen('dang-bai');
  const sp = await searchParams;
  const xem = sp.xem === 'ngay' ? 'ngay' : 'tuan';
  const homNay = ngayVN(new Date());
  const ngay = /^\d{4}-\d{2}-\d{2}$/.test(sp.ngay ?? '') ? sp.ngay! : homNay;
  const tu = xem === 'tuan' ? dauTuan(ngay) : ngay;
  const soNgay = xem === 'tuan' ? 7 : 1;
  const den = congNgay(tu, soNgay);

  const supabase = await supabaseServer();
  const chon = 'id, ten, trang_thai, gio_dang, viec, loi, kenh, dang_bai_kenh(id, kenh, trang_thai, gio_dang, tre, loi, link)';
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
  const dangChay = bai.some((b) => b.viec === 'dang-chay');

  const cacNgay = Array.from({ length: soNgay }, (_, i) => congNgay(tu, i));
  const link = (x: string, n: string) => `/dang-bai?xem=${x}&ngay=${n}`;

  return (
    <>
      <TuLamMoi bat={dangChay} giay={15} />
      <div className="inline title-row">
        <h1>Đăng bài</h1>
        <Link href="/dang-bai/moi" className="button">+ Bài đăng mới (video dựng tay)</Link>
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
      </div>

      {xem === 'tuan' ? (
        <div className="lich-tuan">
          {cacNgay.map((n) => {
            const trong = bai.filter((b) => b.gio_dang && ngayVN(b.gio_dang) === n);
            return (
              <div key={n} className={`lich-ngay ${n === homNay ? 'lich-hom-nay' : ''}`}>
                <Link href={link('ngay', n)} className="lich-ngay-ten">{thuNgayVN(dauNgayISO(n))}</Link>
                {trong.map((b) => <TheBai key={b.id} b={b} />)}
                {!trong.length && <span className="muted">—</span>}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card">
          {!bai.length && <p className="muted">Ngày này chưa có bài nào.</p>}
          {bai.map((b) => (
            <div key={b.id} className="lich-dong">
              <strong className="lich-gio">{b.gio_dang ? gioPhutVN(b.gio_dang) : ''}</strong>
              <div>
                <Link href={`/dang-bai/${b.id}`}><strong>{b.ten}</strong></Link>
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

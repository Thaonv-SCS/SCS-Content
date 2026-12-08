'use server';

import { revalidatePath } from 'next/cache';
import { currentUser } from '@/lib/auth';
import { LoiKho, suaHinh, xoaHinh, xoaTuThe } from '@/lib/kho-do-hoa';

const s = (f: FormData, k: string) => String(f.get(k) ?? '').trim();

/** Người làm video (hoặc admin) mới sửa / xóa được kho. Trả [tên người, lỗi]. */
async function quyen(): Promise<[string, string | null]> {
  const me = await currentUser();
  if (!me) return ['', 'Phiên đăng nhập hết hạn — đăng nhập lại.'];
  if (me.role !== 'admin' && !me.videoQuyen.includes('lam')) return ['', 'Chỉ người làm video / admin sửa được kho.'];
  return [me.email?.split('@')[0] ?? 'người dùng', null];
}

async function lam(viec: () => Promise<void>, xong: string): Promise<string | null> {
  try {
    await viec();
  } catch (e) {
    return e instanceof LoiKho ? e.message : `Lỗi: ${(e as Error).message}`;
  }
  revalidatePath('/video/kho-do-hoa');
  return xong;
}

export async function suaHinhKho(_: string | null, f: FormData): Promise<string | null> {
  const [ai, loi] = await quyen();
  if (loi) return loi;
  const nhan = s(f, 'nhan').split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
  return lam(() => suaHinh(s(f, 'ten'), { mo_ta: s(f, 'mo_ta'), nhan, san_pham: s(f, 'san_pham') }, ai),
    '✓ Đã lưu — máy dựng nhận trong ~10 phút.');
}

export async function xoaHinhKho(_: string | null, f: FormData): Promise<string | null> {
  const [ai, loi] = await quyen();
  if (loi) return loi;
  return lam(() => xoaHinh(s(f, 'ten'), s(f, 'sha_png'), s(f, 'sha_json') || null, ai), '✓ Đã xóa.');
}

export async function xoaTuTheKho(_: string | null, f: FormData): Promise<string | null> {
  const [ai, loi] = await quyen();
  if (loi) return loi;
  return lam(() => xoaTuThe(s(f, 'ten'), ai), '✓ Đã xóa tư thế.');
}

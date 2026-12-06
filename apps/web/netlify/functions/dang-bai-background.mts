/**
 * Netlify Background Function cho Đăng bài: trả 202 ngay, chạy nền tối đa 15 phút.
 *   chuan-bi: kiểm link Drive → Buffer tải video → tạo bài nháp mỗi kênh (bấm "Duyệt")
 *   caption : AI viết caption (bấm "Viết caption")
 * Bảo mật: chỉ chạy khi kèm access token hợp lệ; mọi đọc / ghi qua RLS với quyền của chính người bấm.
 * Cần biến môi trường BUFFER_API_KEY (khóa Buffer) và ANTHROPIC_API_KEY trên Netlify.
 */
import { chuanBi, vietCaption } from '@app/dang-bai';
import { userClient } from '@app/du-an';

export default async (req: Request) => {
  const { token, viec, id, yeuCau } = (await req.json().catch(() => ({}))) as { token?: string; viec?: string; id?: string; yeuCau?: string };
  if (!token || !id || !['chuan-bi', 'caption'].includes(viec ?? '')) return;
  const db = userClient(token);
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return;
  if (viec === 'chuan-bi') await chuanBi(db, id);
  else await vietCaption(db, id, yeuCau ?? '');
};

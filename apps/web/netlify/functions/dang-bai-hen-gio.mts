/**
 * Netlify Scheduled Function: 2 giờ / lần bấm "Run workflow" cho hàng chờ Đăng bài (.github/workflows/dang-bai.yml).
 * Lý do (chủ shop chốt 2026-12-07): hẹn giờ miễn phí của GitHub hay bỏ lượt (cả ngày chỉ chạy 2 lần);
 * lệnh chạy tay qua API thì GitHub chạy ngay. Dùng GITHUB_TOKEN / GITHUB_REPO sẵn có trên Netlify
 * (cùng khóa nút "Chạy" ở Cài đặt) — không cần khóa quản trị Supabase trên Netlify.
 * Giờ UTC: :20 mỗi giờ chẵn = 7:20, 9:20 … giờ VN. Hàng chờ tự biết ban đêm (21h–8h không gọi Buffer) và lượt 9:20
 * lấy số liệu bài tròn 7 ngày (packages/pipeline/src/dang-bai.ts) — ở đây không cần báo gì thêm.
 */

export default async () => {
  // chìa mới (GITHUB_KHO_TOKEN, cần quyền Actions: ghi) ưu tiên; GITHUB_TOKEN cũ hết hạn 2026-12 làm hàng chờ ngừng chạy
  const token = (process.env.GITHUB_KHO_TOKEN || process.env.GITHUB_TOKEN)?.trim();
  const repo = process.env.GITHUB_REPO?.trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/\/+$/, '');
  if (!token || !repo) {
    console.error('dang-bai-hen-gio: thiếu GITHUB_TOKEN / GITHUB_REPO trên Netlify');
    return;
  }
  const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/dang-bai.yml/dispatches`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
    body: JSON.stringify({ ref: process.env.GITHUB_REF?.trim() || 'main', inputs: { so_lieu: 'false' } }),
  });
  if (!res.ok) console.error(`dang-bai-hen-gio: GitHub từ chối HTTP ${res.status} ${await res.text().catch(() => '')}`);
  else console.log('dang-bai-hen-gio: đã gọi hàng chờ');
};

export const config = { schedule: '20 */2 * * *' };

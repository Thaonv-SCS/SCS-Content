/**
 * Nút "Viết caption (tốn phí AI)": admin tự viết là chính, chỉ bấm khi cần (chủ shop chốt 2026-12-06).
 * Caption dùng chung Facebook / TikTok / Instagram. Đọc: kịch bản video (nếu từ Video editor), thông tin thương hiệu,
 * vài caption admin đã viết gần đây (học giọng). Ghi chi phí purpose "dang-bai:caption".
 */
import Anthropic from '@anthropic-ai/sdk';
import type { SupabaseClient } from '@supabase/supabase-js';
import { costOf, moHinhCho } from '@app/core';
import { thuongHieuChoAI, type TraLoiThuongHieu } from '@app/du-an/src/thuong-hieu.ts';
import { KHO_ANH, type AnhBai } from './xu-ly.ts';

/** Bài ảnh: AI xem tối đa 5 ảnh đầu (link ký tạm 10 phút). */
const ANH_CHO_AI = 5;

const HUONG_DAN = `Bạn viết caption đăng video ngắn hoặc bài ảnh cho Soccerstore.vn (shop giày bóng đá chính hãng) — DÙNG CHUNG cho các kênh được đăng.
Yêu cầu:
- Tiếng Việt, đúng giọng thương hiệu trong phần "Thông tin thương hiệu" (xưng hô, từ nên / cấm, CTA).
- Dòng đầu là câu mở thu hút (≤ 90 ký tự, hiện trước chữ "xem thêm"), bám đúng hook / nội dung video.
- 2–5 dòng ngắn: ý chính của video, thông tin sản phẩm có trong dữ liệu (KHÔNG bịa giá, thông số, chính sách).
- 1 dòng kêu gọi hành động theo thương hiệu (inbox / ghé shop / link...).
- Cuối: 4–8 hashtag liên quan (thương hiệu giày, dòng giày, #giaybongda, #soccerstore...).
- Nếu có "Caption admin viết gần đây": bắt chước độ dài, cách xuống dòng, emoji, hashtag quen dùng.
- Bài ẢNH (có ảnh đính kèm): bám đúng thứ nhìn thấy trong ảnh (mẫu giày, màu, bối cảnh), không nhắc "video"; không đoán tên người trong ảnh.
Chỉ trả về đúng caption, không giải thích.`;

const cat = (s: unknown, n: number) => {
  const t = typeof s === 'string' ? s : JSON.stringify(s ?? '');
  return t.length > n ? `${t.slice(0, n)}…` : t;
};

export async function vietCaption(db: SupabaseClient, id: string, yeuCau = ''): Promise<void> {
  const { data: bai, error } = await db.from('dang_bai').select('*').eq('id', id).single();
  if (error || !bai) throw new Error(error?.message ?? 'Không thấy bài đăng');
  await db.from('dang_bai').update({ viec: 'dang-chay', viec_luc: new Date().toISOString(), loi: null }).eq('id', id);
  try {
    const [{ data: video }, { data: th }, { data: mau }, { data: caiDat }] = await Promise.all([
      bai.video_job_id
        ? db.from('video_jobs').select('ten, hook_goi_y, kich_ban, ket_qua').eq('id', bai.video_job_id).maybeSingle()
        : Promise.resolve({ data: null }),
      db.from('du_an_kien_thuc').select('noi_dung').eq('muc', 'thuong-hieu').maybeSingle(),
      db.from('dang_bai').select('caption').neq('id', id).neq('caption', '').order('created_at', { ascending: false }).limit(6),
      db.rpc('mo_hinh_ai'),
    ]);
    const traLoi = ((th?.noi_dung as { tra_loi?: TraLoiThuongHieu } | null)?.tra_loi ?? {}) as TraLoiThuongHieu;
    const phan = [
      `## Thông tin thương hiệu\n${thuongHieuChoAI(traLoi) || '(chưa điền)'}`,
      `## ${bai.loai === 'anh' ? `Bài ảnh (${(bai.anh ?? []).length} ảnh, xem ảnh đính kèm)` : 'Video'}\nTên: ${bai.ten}${bai.san_pham ? `\nSản phẩm: ${bai.san_pham}` : ''}${bai.ghi_chu ? `\nÝ chính: ${bai.ghi_chu}` : ''}` +
        (bai.dai_giay ? `\nDài: ${Math.round(bai.dai_giay)} giây` : ''),
    ];
    if (video) {
      phan.push(`## Từ Video editor\nHook gợi ý: ${video.hook_goi_y ?? ''}\nChữ trên cover: ${(video.ket_qua as any)?.cover_chu ?? ''}`);
      if (video.kich_ban) phan.push(`## Kịch bản + shotlist (bản chụp lúc dựng)\n${cat(video.kich_ban, 12000)}`);
    }
    if (mau?.length) phan.push(`## Caption admin viết gần đây\n${mau.map((m, i) => `--- ${i + 1}\n${cat(m.caption, 1500)}`).join('\n')}`);
    if (bai.caption?.trim()) phan.push(`## Caption hiện tại (admin đang viết dở — giữ ý, viết lại cho hay hơn)\n${bai.caption}`);
    if (yeuCau.trim()) phan.push(`## Yêu cầu của admin (BẮT BUỘC làm theo)\n${yeuCau.trim()}`);

    const anh: Anthropic.ImageBlockParam[] = [];
    if (bai.loai === 'anh') {
      for (const a of ((bai.anh ?? []) as AnhBai[]).slice(0, ANH_CHO_AI)) {
        const { data } = await db.storage.from(KHO_ANH).createSignedUrl(a.p, 600);
        if (data) anh.push({ type: 'image', source: { type: 'url', url: data.signedUrl } });
      }
    }

    const mh = moHinhCho('dang-bai:caption', caiDat);
    const ai = new Anthropic();
    const res = await ai.messages.create({
      model: mh.model,
      max_tokens: 2000,
      output_config: { effort: mh.effort },
      system: HUONG_DAN,
      messages: [{ role: 'user', content: [...anh, { type: 'text', text: `${phan.join('\n\n')}\n\nViết caption.` }] }],
    });
    await db.from('llm_calls').insert({
      purpose: 'dang-bai:caption',
      dang_bai_id: id,
      model: res.model,
      tokens_in: res.usage.input_tokens + (res.usage.cache_creation_input_tokens ?? 0) + (res.usage.cache_read_input_tokens ?? 0),
      tokens_out: res.usage.output_tokens,
      cost_usd: costOf(res.model, res.usage),
    });
    const caption = res.content.filter((b): b is Anthropic.TextBlock => b.type === 'text').map((b) => b.text).join('').trim();
    if (!caption) throw new Error('AI không trả về caption — thử lại.');
    await db.from('dang_bai').update({ caption, caption_ai: true, updated_at: new Date().toISOString() }).eq('id', id);
  } catch (e) {
    await db.from('dang_bai').update({ loi: `Viết caption lỗi: ${(e as Error).message}`.slice(0, 500) }).eq('id', id);
  } finally {
    await db.from('dang_bai').update({ viec: 'idle' }).eq('id', id);
  }
}

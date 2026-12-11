import { DS_CHAT_LUONG_VE, DS_MO_HINH_VE, moHinhVe, VIEC_VE } from '@app/core';
import { luuMoHinhVe } from './actions';

/** Cài đặt → Mô hình vẽ hình (phong cách Đồ họa): chọn mô hình cho từng việc vẽ. Áp cho video Đồ họa tạo SAU khi lưu. */
export function MoHinhVe({ caiDat }: { caiDat: unknown }) {
  const c = moHinhVe(caiDat);
  return (
    <form action={luuMoHinhVe} className="card settings wide">
      <p className="meta" style={{ margin: 0 }}>
        Mô hình AI vẽ hình cho video phong cách Đồ họa. Áp cho video tạo <strong>sau</strong> khi lưu. Mỗi hãng cần khóa API riêng
        trong file <code>.env</code> của máy dựng: Gemini <code>GEMINI_API_KEY</code>, OpenAI <code>OPENAI_API_KEY</code>,
        Seedream <code>ARK_API_KEY</code> (BytePlus ModelArk). Thiếu khóa thì máy báo lỗi ở bước vẽ. Mỗi hãng vẽ một nét khác nhau —
        đổi mô hình thì hình mới có thể lệch nét với kho cũ, nên thử vài video trước.
      </p>
      <div className="scroll">
        <table>
          <thead><tr><th>Việc</th><th>Mô hình</th></tr></thead>
          <tbody>
            {VIEC_VE.map((v) => {
              const cur = c[v.ma];
              return (
                <tr key={v.ma}>
                  <td>{v.ten}<div className="meta">{v.ghiChu}</div></td>
                  <td>
                    <select name={`ve_${v.ma}`} defaultValue={cur.startsWith('seedream:') ? 'seedream' : cur}>
                      {DS_MO_HINH_VE.map((m) => <option key={m.ma} value={m.ma}>{m.ten} — {m.gia}</option>)}
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <label>
        <strong>Chất lượng (chỉ GPT Image)</strong>
        <select name="chat_luong" defaultValue={c.chat_luong} style={{ width: 'auto' }}>
          {DS_CHAT_LUONG_VE.map((x) => <option key={x.ma} value={x.ma}>{x.ten}</option>)}
        </select>
      </label>
      <label>
        <strong>Mã mô hình Seedream</strong>
        <span className="meta">Lấy trong BytePlus console → ModelArk → danh sách mô hình (vd dạng <code>seedream-…-25xxxx</code>). Để trống mà chọn Seedream thì giữ mặc định.</span>
        <input name="seedream_model" defaultValue={c.seedream_model} placeholder="seedream-…" />
      </label>
      <div><button type="submit">Lưu mô hình vẽ</button></div>
    </form>
  );
}

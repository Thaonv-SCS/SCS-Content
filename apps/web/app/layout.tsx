import type { Metadata } from 'next';
import Link from 'next/link';
import { currentUser, menuCua, trangDau } from '@/lib/auth';
import { signOut } from './auth-actions';
import { Suspense } from 'react';
import { NavLinks } from './nav-links';
import { ThanhTai } from './thanh-tai';
import './globals.css';

export const metadata: Metadata = {
  title: 'SCS Content Center',
  description: 'Bản tin ý tưởng content và viết nội dung sản phẩm',
};


export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const me = await currentUser();

  return (
    <html lang="vi">
      <body>
        <Suspense fallback={null}><ThanhTai /></Suspense>
        <header>
          {/* logo + tên → trang chủ (trang đầu tiên người này được vào) */}
          <Link href={me ? trangDau(me) : '/'} className="thuong-hieu">
            <img src="/logo-soccerstore.png" alt="soccerstore.vn" width={68} height={36} />
            <strong>SCS Content Center</strong>
          </Link>
          <NavLinks links={menuCua(me)} />
          {me && (
            <form action={signOut} className="spacer">
              <span className="meta">{me.email} </span>
              <button type="submit" className="link">Đăng xuất</button>
            </form>
          )}
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}

import { ClerkProvider, UserButton } from '@clerk/nextjs';
import Link from 'next/link';
import { missingConfig } from '../lib/config.js';
import './globals.css';

export const metadata = { title: 'House of Jewelux HQ Staff', icons: { icon: '/House-of-Jewelux-JX-Black.webp' } };
export const dynamic = 'force-dynamic';

export default function RootLayout({ children }) {
  const ready = !missingConfig().length;
  const page = (
    <html lang="en">
      <body>
        <header>
          <Link href="/" aria-label="House of Jewelux HQ Staff"><picture><source media="(prefers-color-scheme: dark)" srcSet="/House-of-Jewelux-Horizontal-White.webp" /><img src="/House-of-Jewelux-Horizontal-Black.webp" alt="House of Jewelux HQ Staff" width="165" /></picture></Link>
          <nav><Link prefetch={false} href="/">Dashboard</Link><Link prefetch={false} href="/orders">Orders</Link><Link prefetch={false} href="/returns">Returns</Link><Link prefetch={false} href="/invoices">GST bills</Link><Link prefetch={false} href="/products">Products</Link><Link prefetch={false} href="/r/variants">Variants</Link><Link prefetch={false} href="/stock">Stock</Link><Link prefetch={false} href="/r/customers">Customers</Link><Link prefetch={false} href="/r/enquiries">Custom jewellery</Link><Link prefetch={false} href="/r/projects">Projects</Link><Link prefetch={false} href="/r/tasks">Tasks</Link><Link prefetch={false} href="/r/expenses">Expenses</Link><Link prefetch={false} href="/r/suppliers">Suppliers</Link><Link prefetch={false} href="/purchase">Purchase orders</Link><Link prefetch={false} href="/publish">Publish</Link><Link prefetch={false} href="/search">Search</Link><Link prefetch={false} href="/settings">Settings</Link><Link prefetch={false} href="/staff">Staff</Link><Link prefetch={false} href="/audit">Audit log</Link></nav>
          {ready && <UserButton />}
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
  return ready ? <ClerkProvider localization={{ signIn: { start: { title: 'Sign in to House of Jewelux HQ Staff', titleCombined: 'Sign in to House of Jewelux HQ Staff' } }, signUp: { start: { title: 'Join House of Jewelux HQ Staff' } } }}>{page}</ClerkProvider> : page;
}

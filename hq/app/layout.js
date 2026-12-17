import { ClerkProvider, UserButton } from '@clerk/nextjs';
import Link from 'next/link';
import { missingConfig } from '../lib/config.js';
import './globals.css';

export const metadata = { title: 'RIVANE HQ' };
export const dynamic = 'force-dynamic';

export default function RootLayout({ children }) {
  const ready = !missingConfig().length;
  const page = (
    <html lang="en">
      <body>
        <header>
          <strong>RIVANE HQ</strong>
          <nav><Link href="/">Dashboard</Link><Link href="/orders">Orders</Link><Link href="/returns">Returns</Link><Link href="/r/products">Products</Link><Link href="/r/variants">Variants</Link><Link href="/stock">Stock</Link><Link href="/r/customers">Customers</Link><Link href="/r/enquiries">Custom jewellery</Link><Link href="/r/projects">Projects</Link><Link href="/r/tasks">Tasks</Link><Link href="/r/expenses">Expenses</Link><Link href="/r/suppliers">Suppliers</Link><Link href="/purchase">Purchase orders</Link><Link href="/publish">Publish</Link><Link href="/search">Search</Link><Link href="/settings">Settings</Link><Link href="/staff">Staff</Link><Link href="/audit">Audit log</Link></nav>
          {ready && <UserButton />}
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
  return ready ? <ClerkProvider>{page}</ClerkProvider> : page;
}

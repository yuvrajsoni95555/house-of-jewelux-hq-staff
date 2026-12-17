import { db } from '../../../lib/db.js';
import { requireStaff } from '../../../lib/session.js';
import { AccessError } from '../../../lib/access.js';
import { toCsv } from '../../../lib/records.js';
import { EXPORT, exportRows, listDocuments } from '../../../lib/invoices.js';

export async function GET(request) {
  const month = new URL(request.url).searchParams.get('month') ?? '';
  try {
    const rows = exportRows(await listDocuments(db(), (await requireStaff()).id, month));
    return new Response('﻿' + toCsv(EXPORT, rows), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="gst-${month}.csv"`, 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof AccessError) return new Response(error.message, { status: 403 });
    throw error;
  }
}

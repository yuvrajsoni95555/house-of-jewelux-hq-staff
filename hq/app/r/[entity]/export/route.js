import { db } from '../../../../lib/db.js';
import { requireStaff } from '../../../../lib/session.js';
import { AccessError } from '../../../../lib/access.js';
import { entity, list, toCsv } from '../../../../lib/records.js';

export async function GET(request, { params }) {
  try {
    const page = entity((await params).entity);
    const rows = await list(db(), (await requireStaff()).id, page.key, '', 10000);
    return new Response('﻿' + toCsv(page, rows), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${page.key}.csv"`, 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof AccessError) return new Response(error.message, { status: 403 });
    throw error;
  }
}

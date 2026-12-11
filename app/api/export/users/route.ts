import { getAuthUser } from '@/lib/auth';
import { assertPermission } from '@/lib/auth/permissions';
import { prisma } from '@/lib/prisma';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export async function GET() {
  try {
    const auth = await getAuthUser(['SUPER_ADMIN']);
    if (!auth) {
      return new Response('Forbidden', { status: 403 });
    }
    assertPermission(auth, 'export:all_users');

  const users = await prisma.user.findMany({
    select: {
      name: true,
      email: true,
      role: true,
      institution: {
        select: {
          name: true,
        },
      },
      programme: {
        select: {
          name: true,
        },
      },
      year: true,
      period: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  const doc = new jsPDF({ orientation: 'landscape' });

  // Title
  doc.setFontSize(18);
  doc.setTextColor(40, 40, 40);
  doc.text('A+ Mentality — Users Report', 14, 15);

  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 22);
  doc.text(`Total Users: ${users.length}`, 14, 28);

  // Table
  const tableData = users.map((user) => [
    user.name || '—',
    user.email,
    user.role,
    user.institution?.name || '—',
    user.programme?.name || '—',
    user.year?.toString() || '—',
    user.period || '—',
    new Date(user.createdAt).toLocaleDateString(),
  ]);

  autoTable(doc, {
    startY: 34,
    head: [['Name', 'Email', 'Role', 'Institution', 'Programme', 'Year', 'Period', 'Joined']],
    body: tableData,
    theme: 'grid',
    headStyles: {
      fillColor: [49, 51, 63],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: { fillColor: [245, 247, 250] },
    styles: { fontSize: 8 },
  });

  const pdfBuffer = Buffer.from(doc.output('arraybuffer'));
  return new Response(pdfBuffer, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="users-report.pdf"',
    },
  });
  } catch (error) {
    console.error('[Users Export] PDF generation error:', error);
    return new Response(JSON.stringify({ error: 'Failed to generate PDF' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

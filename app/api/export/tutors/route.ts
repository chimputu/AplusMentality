import { getAuthUser } from '@/lib/auth';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';
import { prisma } from '@/lib/prisma';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { writeSecurityAuditEvent } from '@/lib/security/audit';

export async function GET() {
  try {
    // Institution-wide tutor rosters are admin-only exports.
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
    if (!auth) {
      return new Response('Forbidden', { status: 403 });
    }
    const { role, user } = auth;

    let scopedInstitutionId: string | null;
    try {
      scopedInstitutionId = assertTenantScope(user);
    } catch (err) {
      if (err instanceof TenantScopeError) {
        return new Response((err instanceof Error ? err.message : String(err)), { status: 403 });
      }
      throw err;
    }

    const scope = {
      institutionId: scopedInstitutionId,
      institutionName: user.institution?.name || (role === 'SUPER_ADMIN' ? 'All Institutions' : 'Unknown'),
      shortName: user.institution?.shortName || (role === 'SUPER_ADMIN' ? 'ALL' : 'UNI'),
      isSuperAdmin: role === 'SUPER_ADMIN',
    };

    // Fetch institution shortName
    let shortName = scope.shortName;
    if (!shortName && scope.institutionId) {
      const inst = await prisma.university.findUnique({
        where: { id: scope.institutionId },
        select: { shortName: true, name: true },
      });
      shortName = inst?.shortName || inst?.name || 'UNI';
    }

  // For Tutor model, we need to map institutionId to universityId
  // The Tutor uses institutionId which links to University model
  // We need to find tutors associated with this institution
  let tutors: Array<{ fullName: string; email: string; isActive?: boolean; isVerified?: boolean; specialties: Array<{ course: { code: string } }>; institution?: { name?: string | null } | null }> = [];

  if (scope.isSuperAdmin) {
    // SUPER_ADMIN can see all tutors
    tutors = await prisma.tutor.findMany({
      include: {
        specialties: { include: { course: { select: { code: true, title: true } } } },
        institution: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  } else {
    // ADMIN: scope to their institution
    // Tutors have institutionId, match by institution
    tutors = await prisma.tutor.findMany({
      where: {
        institutionId: scope.institutionId!,
      },
      include: {
        specialties: { include: { course: { select: { code: true, title: true } } } },
        institution: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // Bulk PII exports must leave an audit trail.
  await writeSecurityAuditEvent(prisma, {
    actorId: user.id,
    tenantId: scopedInstitutionId,
    action: 'export.tutors',
    entityType: 'export',
    entityId: null,
  }).catch(() => {});

  const doc = new jsPDF({ orientation: 'landscape' });

  // Header bar
  doc.setFillColor(49, 51, 63);
  doc.rect(0, 0, 297, 35, 'F');

  // Title
  doc.setFontSize(20);
  doc.setTextColor(255, 255, 255);
  doc.text(`A+ Mentality — ${scope.institutionName}`, 14, 15);

  doc.setFontSize(12);
  doc.setTextColor(200, 200, 200);
  doc.text('Tutor Roster', 14, 23);

  // Date and count
  doc.setFontSize(10);
  doc.setTextColor(150, 150, 150);
  const dateStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
  doc.text(`Generated: ${dateStr}`, 14, 30);
  doc.text(`Total Tutors: ${tutors.length}`, 230, 30);

  // Table
  const tableData: string[][] = tutors.map((tutor) => {
    const courses = tutor.specialties
      .map((s) => s.course.code)
      .join(', ');
    return [
      tutor.fullName,
      tutor.email,
      courses || '—',
      tutor.isActive ? 'Active' : 'Inactive',
      tutor.isVerified ? 'Verified' : 'Pending',
      tutor.institution?.name || '—',
    ];
  });

  autoTable(doc, {
    startY: 42,
    head: [['Name', 'Email', 'Assigned Courses', 'Status', 'Verified', 'University']],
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

  // Footer
  const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  doc.text(`A+ Mentality © ${new Date().getFullYear()} — ${scope.institutionName} Tutor Roster`, 14, finalY);

  // Dynamic filename
  const filenameShort = shortName.replace(/[^a-zA-Z0-9]/g, '_');
  const dateFile = new Date().toISOString().split('T')[0];
  const filename = `${filenameShort}_Tutors_Report_${dateFile}.pdf`;

  const pdfBuffer = Buffer.from(doc.output('arraybuffer'));
  return new Response(pdfBuffer, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
  } catch (error) {
    console.error('[Tutors Export] PDF generation error:', error);
    return new Response(JSON.stringify({ error: 'Failed to generate PDF' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

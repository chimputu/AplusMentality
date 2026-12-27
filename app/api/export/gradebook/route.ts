import { getAuthUser } from '@/lib/auth';
import { checkCourseManageAccess } from '@/lib/auth/course-access';
import { assertTenantScope, isUserAuthorizedForCourse, TenantScopeError } from '@/lib/auth/scope';
import { gradeForPercent, toPercent } from '@/lib/grading/mu-scale';
import { selectCountingAttempts } from '@/lib/grading/gradebook';
import { prisma } from '@/lib/prisma';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

function escapeCsv(value: string | number | null): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(request: Request) {
  try {
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN', 'LECTURER', 'TUTOR']);
    if (!auth) {
      return new Response('Forbidden', { status: 403 });
    }
    const { role, user } = auth;

    const { searchParams } = new URL(request.url);
    const assignmentId = searchParams.get('assignmentId');
    const assessmentId = searchParams.get('assessmentId');
    const format = searchParams.get('format') === 'csv' ? 'csv' : 'pdf';

    if (!assignmentId && !assessmentId) {
      return new Response('Missing assignmentId or assessmentId parameter', { status: 400 });
    }

    // ── Native Assessment Gradebook Export ──
    if (assessmentId) {
      const assessment = await prisma.assessment.findUnique({
        where: { id: assessmentId },
        include: {
          course: {
            select: {
              id: true,
              code: true,
              title: true,
              programme: { select: { institutionId: true } },
            },
          },
          questions: {
            select: { points: true },
          },
        },
      });

      if (!assessment) {
        return new Response('Assessment not found', { status: 404 });
      }

      try {
        assertTenantScope(user, assessment.course?.programme?.institutionId ?? null);
      } catch (err) {
        if (err instanceof TenantScopeError) {
          return new Response(err.message, { status: 403 });
        }
        throw err;
      }

      if (assessment.courseId) {
        const access = await checkCourseManageAccess(auth, assessment.courseId);
        if (!access.allowed) {
          return new Response('Forbidden: You are not assigned to this course', { status: 403 });
        }
      } else if (role !== 'SUPER_ADMIN') {
        return new Response('Forbidden', { status: 403 });
      }

      const attempts = await prisma.assessmentAttempt.findMany({
        where: { assessmentId, submittedAt: { not: null } },
        include: {
          user: {
            select: { name: true, firstName: true, email: true },
          },
        },
        orderBy: { submittedAt: 'desc' },
      });

      const defaultTotal = assessment.questions.reduce((sum, q) => sum + q.points, 0);
      const rows = selectCountingAttempts(
        attempts,
        defaultTotal,
        assessment.passMarkOverride,
        assessment.passingScore,
        assessment.keepBestScore,
      );

      const courseCode = assessment.course?.code || 'UNK';
      const courseName = assessment.course?.title || 'Unknown Course';
      const safeTitle = assessment.title.replace(/[^a-zA-Z0-9]/g, '_');
      const dateFile = new Date().toISOString().split('T')[0];

      if (format === 'csv') {
        const header = ['Student Name', 'Email', 'Attempt #', 'Score', 'Total Marks', 'Percentage', 'Grade', 'Points', 'Status'];
        const csvLines = [
          header.join(','),
          ...rows.map((r) =>
            [
              escapeCsv(r.studentName),
              escapeCsv(r.studentEmail),
              escapeCsv(r.attemptNumber),
              escapeCsv(r.score ?? 'Pending'),
              escapeCsv(r.totalPoints ?? ''),
              escapeCsv(r.percentage !== null ? `${r.percentage}%` : 'Pending'),
              escapeCsv(r.gradeLetter ?? 'Pending'),
              escapeCsv(r.gradePoints ?? 'Pending'),
              escapeCsv(r.statusLabel),
            ].join(','),
          ),
        ];

        return new Response(csvLines.join('\n'), {
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="${courseCode}_Gradebook_${safeTitle}_${dateFile}.csv"`,
          },
        });
      }

      const doc = new jsPDF({ orientation: 'landscape' });
      doc.setFillColor(49, 51, 63);
      doc.rect(0, 0, 297, 35, 'F');
      doc.setFontSize(20);
      doc.setTextColor(255, 255, 255);
      doc.text(`A+ Mentality — ${courseName}`, 14, 15);
      doc.setFontSize(12);
      doc.setTextColor(200, 200, 200);
      doc.text(
        `${assessment.title} — Gradebook (${assessment.keepBestScore ? 'Best Graded Attempt' : 'Latest Graded Attempt'})`,
        14,
        23,
      );
      doc.setFontSize(10);
      doc.setTextColor(150, 150, 150);
      const dateStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
      doc.text(`Generated: ${dateStr}`, 14, 30);
      doc.text(`Total Students: ${rows.length}`, 230, 30);

      const gradedRows = rows.filter((r) => r.percentage !== null);
      const classAverage =
        gradedRows.length > 0
          ? Math.floor(
              gradedRows.reduce((sum, r) => sum + (r.percentage ?? 0), 0) / gradedRows.length + 0.5,
            )
          : 0;

      autoTable(doc, {
        startY: 42,
        head: [['Student Name', 'Attempt #', 'Score', 'Total', 'Percentage', 'Grade', 'Points', 'Status']],
        body: rows.map((r) => [
          r.studentName,
          `#${r.attemptNumber}`,
          r.score !== null ? String(r.score) : 'Pending',
          r.totalPoints !== null ? String(r.totalPoints) : '—',
          r.percentage !== null ? `${r.percentage}%` : '—',
          r.gradeLetter ?? '—',
          r.gradePoints !== null ? String(r.gradePoints) : '—',
          r.statusLabel,
        ]),
        theme: 'grid',
        headStyles: { fillColor: [49, 51, 63], textColor: [255, 255, 255], fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [245, 247, 250] },
        styles: { fontSize: 8 },
      });

      const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
      doc.setFontSize(10);
      doc.setTextColor(49, 51, 63);
      doc.text(`Class Average (graded): ${gradedRows.length > 0 ? `${classAverage}%` : '—'}`, 14, finalY);
      doc.setFontSize(8);
      doc.setTextColor(100, 100, 100);
      doc.text(`A+ Mentality © ${new Date().getFullYear()} — ${courseCode} Gradebook`, 14, finalY + 7);

      const pdfBuffer = Buffer.from(doc.output('arraybuffer'));
      return new Response(pdfBuffer, {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${courseCode}_Gradebook_${safeTitle}_${dateFile}.pdf"`,
        },
      });
    }

    // ── Legacy Assignment Gradebook Export (upgraded to MU scale) ──
    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId! },
      include: {
        course: {
          select: {
            id: true,
            code: true,
            title: true,
            tutorId: true,
            createdBy: true,
            year: true,
            period: true,
            programme: { select: { institutionId: true } },
          },
        },
      },
    });

    if (!assignment) {
      return new Response('Assignment not found', { status: 404 });
    }

    try {
      assertTenantScope(user, assignment.course?.programme?.institutionId ?? null);
    } catch (err) {
      if (err instanceof TenantScopeError) {
        return new Response(err instanceof Error ? err.message : String(err), { status: 403 });
      }
      throw err;
    }

    if (role === 'TUTOR' || role === 'LECTURER') {
      const authorized = await isUserAuthorizedForCourse(user, assignment.course);
      if (!authorized) {
        return new Response('Forbidden: You are not assigned to this course', { status: 403 });
      }
    }

    const submissions = await prisma.assignmentSubmission.findMany({
      where: { assignmentId: assignmentId! },
      include: {
        user: { select: { name: true, email: true } },
      },
      orderBy: { submittedAt: 'asc' },
    });

    const course = assignment.course;
    const courseName = course?.title || 'Unknown Course';
    const courseCode = course?.code || 'UNK';
    const assignmentTitle = assignment.title;
    const safeAssignmentTitle = assignmentTitle.replace(/[^a-zA-Z0-9]/g, '_');
    const dateFile = new Date().toISOString().split('T')[0];

    const tableRows = submissions.map((sub) => {
      const hasScore = sub.score !== null && sub.score !== undefined;
      const total = sub.total ?? assignment.maxScore ?? 100;
      const pct = hasScore && total > 0 ? toPercent(sub.score!, total) : null;
      const band = pct !== null ? gradeForPercent(pct) : null;
      return {
        name: sub.user.name || sub.user.email,
        email: sub.user.email,
        score: hasScore ? String(sub.score) : 'Pending',
        total: String(total),
        pct,
        grade: band?.grade ?? '—',
        points: band ? String(band.points) : '—',
        status: band ? (band.passed ? 'Passed' : 'Failed') : 'Pending review',
      };
    });

    if (format === 'csv') {
      const header = ['Student Name', 'Email', 'Assignment', 'Score', 'Max Marks', 'Percentage', 'Grade', 'Points', 'Status'];
      const lines = [
        header.join(','),
        ...tableRows.map((r) =>
          [
            escapeCsv(r.name),
            escapeCsv(r.email),
            escapeCsv(assignmentTitle),
            escapeCsv(r.score),
            escapeCsv(r.total),
            escapeCsv(r.pct !== null ? `${r.pct}%` : 'Pending'),
            escapeCsv(r.grade),
            escapeCsv(r.points),
            escapeCsv(r.status),
          ].join(','),
        ),
      ];
      return new Response(lines.join('\n'), {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${courseCode}_Gradebook_${safeAssignmentTitle}_${dateFile}.csv"`,
        },
      });
    }

    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFillColor(49, 51, 63);
    doc.rect(0, 0, 297, 35, 'F');
    doc.setFontSize(20);
    doc.setTextColor(255, 255, 255);
    doc.text(`A+ Mentality — ${courseName}`, 14, 15);
    doc.setFontSize(12);
    doc.setTextColor(200, 200, 200);
    doc.text(`${assignmentTitle} — Gradebook`, 14, 23);
    doc.setFontSize(10);
    doc.setTextColor(150, 150, 150);
    const dateStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
    doc.text(`Generated: ${dateStr}`, 14, 30);
    doc.text(`Total Submissions: ${submissions.length}`, 230, 30);

    const gradedRows = tableRows.filter((r) => r.pct !== null);
    const classAverage =
      gradedRows.length > 0
        ? Math.floor(gradedRows.reduce((sum, r) => sum + (r.pct ?? 0), 0) / gradedRows.length + 0.5)
        : 0;

    autoTable(doc, {
      startY: 42,
      head: [['Student Name', 'Assignment', 'Score', 'Max Marks', 'Percentage', 'Grade', 'Points', 'Status']],
      body: tableRows.map((r) => [
        r.name,
        assignmentTitle,
        r.score,
        r.total,
        r.pct !== null ? `${r.pct}%` : '—',
        r.grade,
        r.points,
        r.status,
      ]),
      theme: 'grid',
      headStyles: { fillColor: [49, 51, 63], textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [245, 247, 250] },
      styles: { fontSize: 8 },
    });

    const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
    doc.setFontSize(10);
    doc.setTextColor(49, 51, 63);
    doc.text(`Class Average: ${gradedRows.length > 0 ? `${classAverage}%` : '—'}`, 14, finalY);
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 100);
    doc.text(`A+ Mentality © ${new Date().getFullYear()} — ${courseCode} Gradebook`, 14, finalY + 7);

    const pdfBuffer = Buffer.from(doc.output('arraybuffer'));
    return new Response(pdfBuffer, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${courseCode}_Gradebook_${safeAssignmentTitle}_${dateFile}.pdf"`,
      },
    });
  } catch (error) {
    console.error('[Gradebook Export] Generation error:', error);
    return new Response(JSON.stringify({ error: 'Failed to generate gradebook export' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

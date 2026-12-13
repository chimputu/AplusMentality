/**
 * Seed BlogPost rows for /blog (HELSB, HEA, university-tagged, and platform
 * update posts). Idempotent: upserts by slug, so it is safe to re-run.
 * Run with: npx tsx scripts/seed-blog-posts.ts
 */
import { config } from 'dotenv';
config({ path: '.env.local', quiet: true });
config({ quiet: true });

import { prisma } from '@/lib/prisma';
import { OFFICIAL_BLOG_SOURCES } from '@/lib/blog';

type SeedPost = {
  slug: string;
  title: string;
  summary: string;
  content: string;
  // Optional cover image; null renders the category gradient fallback.
  imageUrl?: string | null;
  category: string;
  universityNameContains?: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string;
};

const POSTS: SeedPost[] = [
  {
    slug: 'helsb-2026-2027-student-loan-award-lists',
    title: '2026/2027 Student Loan Award Lists: How to Check Your Status',
    summary:
      'HELSB has published the award lists for the 2026/2027 student loan cycle. Here is how to check your name, what the list markings mean, and where to go if your name is missing.',
    content: `The Higher Education Loans and Scholarships Board (HELSB) has released the student loan award lists for the 2026/2027 cycle on its official website.

Students who applied for loans for the upcoming academic year can check the published lists on the HELSB award-lists page. If your name appears on the list, follow the instructions given there to complete your loan agreement and registration requirements at your institution.

If your name does not appear, do not panic — HELSB also publishes guidance on appeals and on later supplementary lists. Keep your application reference number safe, watch the HELSB news section for appeal windows, and make sure the contact details on your application are up to date so you do not miss any notice.

Always rely on the official HELSB pages linked below rather than screenshots shared on social media, which can be outdated or altered.`,
    category: 'HELSB',
    sourceName: 'HELSB — Loans Award Lists',
    sourceUrl: OFFICIAL_BLOG_SOURCES.helsbAwardLists,
    imageUrl: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=1200&q=80',
    publishedAt: '2026-11-18T09:00:00.000Z',
  },
  {
    slug: 'helsb-appeals-and-repayment-portal-2026',
    title: 'HELSB Appeals Updates and Repayment Portal Notices',
    summary:
      'Missed out on a loan award, or already repaying? HELSB’s latest notices cover appeals guidance and the online repayment portal for graduates.',
    content: `HELSB continues to publish updates for both prospective and graduated students through its news section.

For applicants: appeals are only considered within the windows HELSB announces, and they normally require supporting documents that explain why your circumstances have changed or why information on your application was incomplete. Read the official notice carefully before submitting anything.

For graduates already in repayment: use the official HELSB repayment portal details published on the HELSB website to check your balance and payment obligations, and keep proof of every payment.

A+ Mentality will keep mirroring these notices here as they are published, with links back to the official source.`,
    category: 'HELSB',
    sourceName: 'HELSB — News',
    sourceUrl: OFFICIAL_BLOG_SOURCES.helsbNews,
    imageUrl: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=1200&q=80',
    publishedAt: '2026-10-27T09:00:00.000Z',
  },
  {
    slug: 'helsb-scholarships-and-bursaries-announcements',
    title: 'HELSB Scholarship and Bursary Announcements Students Should Watch',
    summary:
      'Beyond loans, HELSB advertises scholarship and bursary opportunities during the year. We track the main announcement channels so you do not miss a deadline.',
    content: `Student financing in Zambia goes beyond the main loan scheme. HELSB periodically announces scholarships and bursaries for eligible students, and the deadlines are usually short.

The safest habit is to check the HELSB news page regularly and to enable email notifications in your A+ Mentality account, so award-list and scholarship notices land in your inbox.

When an opportunity is announced, note three things immediately: who is eligible, which documents are required, and the closing date. Most rejected applications fail on missing documents rather than merit.`,
    category: 'HELSB',
    sourceName: 'HELSB — News',
    sourceUrl: OFFICIAL_BLOG_SOURCES.helsbNews,
    imageUrl: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1200&q=80',
    publishedAt: '2026-09-30T09:00:00.000Z',
  },
  {
    slug: 'hea-gazette-213-registered-heis-2026',
    title: 'Official Gazette Lists 213 Registered Higher Education Institutions',
    summary:
      'The Higher Education Authority’s 2026 Official Gazette notice lists 213 registered higher education institutions in Zambia. Here is why the register matters when you choose where to study.',
    content: `The Higher Education Authority (HEA) has published its 2026 Official Gazette list of registered higher education institutions, covering 213 institutions across Zambia.

Registration status matters: it is the HEA’s register that confirms an institution is authorised to operate as a higher education provider. Before paying fees or accepting a loan for a particular institution, confirm that it appears on the current register.

A+ Mentality lists institutions and programmes for filtering courses and past papers. We encourage every student to cross-check any institution on the official HEA list linked below.`,
    category: 'HEA',
    sourceName: 'HEA — News',
    sourceUrl: OFFICIAL_BLOG_SOURCES.heaNews,
    imageUrl: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1200&q=80',
    publishedAt: '2026-11-05T09:00:00.000Z',
  },
  {
    slug: 'hea-accreditation-notices-quality-assurance-2026',
    title: 'HEA Accreditation Notices and Quality Assurance Updates',
    summary:
      'Accreditation decisions determine which programmes can enrol students. A roundup of recent HEA notices affecting institutions and programmes in Zambia.',
    content: `The HEA regularly publishes accreditation decisions and quality assurance notices affecting universities and colleges across Zambia.

For students, three questions are worth asking about any programme you are considering: Is the institution registered with the HEA? Is the specific programme accredited? And are there any conditions or interim arrangements attached to that accreditation?

We will continue to summarise major HEA accreditation notices here and link to the official announcements so you can verify details at the source.`,
    category: 'HEA',
    sourceName: 'HEA — News',
    sourceUrl: OFFICIAL_BLOG_SOURCES.heaNews,
    imageUrl: 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=1200&q=80',
    publishedAt: '2026-10-14T09:00:00.000Z',
  },
  {
    slug: 'hea-ai-in-higher-education-zambia',
    title: 'AI in Higher Education: How HEA Quality Assurance Is Adapting',
    summary:
      'Artificial intelligence is changing how students learn and how institutions teach. HEA’s quality assurance work is keeping pace — here is what it means for Zambian campuses.',
    content: `Artificial intelligence tools are now part of everyday study: summarising readings, generating practice questions, and helping students revise past-paper topics.

For regulators, the challenge is keeping quality assurance relevant — assessment integrity, academic honesty, and genuine learning outcomes all have to be protected while institutions adopt useful digital tools.

A+ Mentality’s own position is simple: use AI to study smarter — practice more, understand deeper — but always verify answers against your course materials and past papers.`,
    category: 'HEA',
    sourceName: 'HEA — News',
    sourceUrl: OFFICIAL_BLOG_SOURCES.heaNews,
    imageUrl: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1200&q=80',
    publishedAt: '2026-09-16T09:00:00.000Z',
  },
  {
    slug: 'mulungushi-university-student-updates',
    title: 'Mulungushi University: Student Updates Roundup',
    summary:
      'Registration, examination, and campus updates relevant to Mulungushi University students, gathered here with links to official sources.',
    content: `Mulungushi University students juggle registration deadlines, examination timetables, and programme notices across several channels.

This roundup collects university-tagged updates that affect MU students — from academic calendar changes to HELSB loan disbursement notices that reference the institution.

Always confirm critical dates on the university’s official channels, and use A+ Mentality to keep your course materials, past papers, and revision organised in one place.`,
    category: 'UNIVERSITIES',
    universityNameContains: 'Mulungushi',
    sourceName: 'Mulungushi University',
    sourceUrl: 'https://www.mu.ac.zm',
    imageUrl: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1200&q=80',
    publishedAt: '2026-11-25T09:00:00.000Z',
  },
  {
    slug: 'unza-student-updates-roundup',
    title: 'University of Zambia: Student Updates Roundup',
    summary:
      'Key notices for UNZA students — registration, examinations, and financing updates — with links to official university and regulator sources.',
    content: `As Zambia’s largest university, UNZA’s notices affect thousands of students each semester — from registration and examination schedules to HELSB loan lists referencing the institution.

We collect university-tagged updates here and link to official sources so UNZA students can verify details quickly and get back to studying.

Use the Universities filter above to follow only the institutions you care about.`,
    category: 'UNIVERSITIES',
    universityNameContains: 'Zambia',
    sourceName: 'University of Zambia',
    sourceUrl: 'https://www.unza.zm',
    imageUrl: 'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1200&q=80',
    publishedAt: '2026-11-11T09:00:00.000Z',
  },
  {
    slug: 'cbu-student-updates-roundup',
    title: 'Copperbelt University: Student Updates Roundup',
    summary:
      'Registration, examinations, and student financing notices for Copperbelt University students, with official source links.',
    content: `Copperbelt University students should watch for registration windows, examination timetables, and HELSB award notices that reference CBU programmes.

This tagged roundup gathers those updates in one place and links through to official university and regulator pages for the details that matter.

Filter the blog by university to follow CBU-only updates.`,
    category: 'UNIVERSITIES',
    universityNameContains: 'Copperbelt',
    sourceName: 'Copperbelt University',
    sourceUrl: 'https://www.cbu.ac.zm',
    imageUrl: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=1200&q=80',
    publishedAt: '2026-10-21T09:00:00.000Z',
  },
  {
    slug: 'aplus-mentality-course-videos-and-dashboard-refresh',
    title: 'A+ Mentality Update: Course Videos, a Cleaner Dashboard, and Faster Pages',
    summary:
      'Videos now live inside your courses, the sidebar is reorganised around how you study, and pages load faster. Everything in this release, in one place.',
    content: `This release brings course videos into the heart of A+ Mentality.

Lecturers, tutors, and admins can now add videos directly inside a course — upload a file or paste a YouTube/external link, attach it to a module, and students watch it in the course workspace with progress tracking. Dashboard cards now show video counts and, for students, how many videos you have watched in each course.

The dashboard sidebar has also been reorganised into collapsible sections — Courses expands to Uploads, Videos, Lecture Slides, and Past Papers, while Assessments groups Questions, Assignments, Quizzes, Tests, and Submissions.

Finally, look out for our new Blog & News section (you are reading it): HELSB loan award lists, HEA accreditation notices, and university-tagged updates in one feed.`,
    category: 'PLATFORM_UPDATES',
    sourceName: 'A+ Mentality',
    sourceUrl: '/blog',
    imageUrl: 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1200&q=80',
    publishedAt: '2026-12-10T09:00:00.000Z',
  },
];

async function main() {
  let created = 0;
  let updated = 0;
  for (const post of POSTS) {
    let universityId: string | null = null;
    if (post.universityNameContains) {
      const uni = await prisma.university.findFirst({
        where: { name: { contains: post.universityNameContains, mode: 'insensitive' } },
        select: { id: true },
      });
      universityId = uni?.id ?? null;
    }
    const data = {
      title: post.title,
      summary: post.summary,
      content: post.content,
      imageUrl: post.imageUrl ?? null,
      category: post.category,
      universityId,
      sourceName: post.sourceName,
      sourceUrl: post.sourceUrl,
      publishedAt: new Date(post.publishedAt),
      isPublished: true,
    };
    const existing = await prisma.blogPost.findUnique({
      where: { slug: post.slug },
      select: { id: true },
    });
    if (existing) {
      await prisma.blogPost.update({ where: { slug: post.slug }, data });
      updated += 1;
    } else {
      await prisma.blogPost.create({ data: { slug: post.slug, ...data } });
      created += 1;
    }
  }
  console.log(`Blog seed complete: ${created} created, ${updated} updated, ${POSTS.length} total.`);
}

main()
  .catch((err) => {
    console.error('Blog seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

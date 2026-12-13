'use server';

// BlogPost publishing actions. Platform Admins (SUPER_ADMIN) manage any
// post; University Admins (ADMIN) manage posts tagged to their own
// institution plus untagged roundups, and can never touch another
// institution's posts.
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { getAuthUser, type ApiAuthResult } from '@/lib/auth';
import { isBlogCategoryKey, slugifyBlogTitle, type BlogCategoryKey } from '@/lib/blog';

export interface BlogPostInput {
  title: string;
  summary: string;
  content: string;
  // Optional cover image: a Cloudinary URL from the upload pipeline or a
  // pasted absolute image URL. Empty/null clears the cover (gradient fallback).
  imageUrl?: string | null;
  category: BlogCategoryKey;
  universityId?: string | null;
  sourceName: string;
  sourceUrl: string;
  publishedAt?: string | null;
  isPublished: boolean;
}

function assertBlogManager(auth: ApiAuthResult): NonNullable<ApiAuthResult> {
  if (!auth || (auth.role !== 'SUPER_ADMIN' && auth.role !== 'ADMIN')) {
    throw new Error('Only platform and university administrators can manage blog posts.');
  }
  return auth;
}

function canManagePost(
  auth: NonNullable<ApiAuthResult>,
  post: { universityId: string | null },
): boolean {
  if (auth.role === 'SUPER_ADMIN') return true;
  return post.universityId === null || post.universityId === auth.user.institutionId;
}

function normalizeInput(auth: NonNullable<ApiAuthResult>, input: BlogPostInput) {
  const title = input.title?.trim();
  const summary = input.summary?.trim();
  const content = input.content?.trim();
  const sourceName = input.sourceName?.trim();
  const sourceUrl = input.sourceUrl?.trim();
  if (!title || !summary || !content || !sourceName || !sourceUrl) {
    throw new Error('Title, summary, content, source name, and source URL are all required.');
  }
  if (!isBlogCategoryKey(input.category)) {
    throw new Error('Please choose a valid category.');
  }
  try {
    new URL(sourceUrl);
  } catch {
    throw new Error('Source URL must be a valid absolute URL.');
  }

  const imageUrl = input.imageUrl?.trim() || null;
  if (imageUrl) {
    let parsed: URL;
    try {
      parsed = new URL(imageUrl);
    } catch {
      throw new Error('Cover image URL must be a valid absolute URL.');
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Cover image URL must be an http(s) URL.');
    }
  }

  // University Admins can only tag their own institution.
  let universityId: string | null = input.universityId || null;
  if (auth.role === 'ADMIN') {
    if (universityId && universityId !== auth.user.institutionId) {
      throw new Error('University Admins can only publish for their own institution.');
    }
    universityId = auth.user.institutionId ?? universityId;
  }

  const publishedAt = input.publishedAt ? new Date(input.publishedAt) : new Date();
  if (Number.isNaN(publishedAt.getTime())) {
    throw new Error('Publication date is invalid.');
  }

  return { title, summary, content, imageUrl, category: input.category, universityId, sourceName, sourceUrl, publishedAt, isPublished: input.isPublished };
}

async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
  const slug = slugifyBlogTitle(base) || 'post';
  let candidate = slug;
  let suffix = 2;
  for (;;) {
    const existing = await prisma.blogPost.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing || existing.id === excludeId) return candidate;
    candidate = `${slug}-${suffix}`;
    suffix += 1;
  }
}

export async function createBlogPost(input: BlogPostInput) {
  const auth = assertBlogManager(await getAuthUser());
  const data = normalizeInput(auth, input);
  const slug = await uniqueSlug(data.title);

  const post = await prisma.blogPost.create({
    data: { slug, ...data },
    select: { id: true, slug: true },
  });

  revalidatePath('/blog');
  revalidatePath(`/blog/${post.slug}`);
  revalidatePath('/admin/blog');
  revalidatePath('/');
  return post;
}

export async function updateBlogPost(id: string, input: BlogPostInput) {
  const auth = assertBlogManager(await getAuthUser());
  const existing = await prisma.blogPost.findUnique({
    where: { id },
    select: { id: true, slug: true, universityId: true },
  });
  if (!existing) throw new Error('Blog post not found.');
  if (!canManagePost(auth, existing)) {
    throw new Error('You can only edit posts for your own institution.');
  }

  const data = normalizeInput(auth, input);
  const post = await prisma.blogPost.update({
    where: { id },
    data,
    select: { id: true, slug: true },
  });

  revalidatePath('/blog');
  revalidatePath(`/blog/${post.slug}`);
  if (existing.slug !== post.slug) revalidatePath(`/blog/${existing.slug}`);
  revalidatePath('/admin/blog');
  revalidatePath('/');
  return post;
}

export async function deleteBlogPost(id: string) {
  const auth = assertBlogManager(await getAuthUser());
  const existing = await prisma.blogPost.findUnique({
    where: { id },
    select: { id: true, slug: true, universityId: true },
  });
  if (!existing) throw new Error('Blog post not found.');
  if (!canManagePost(auth, existing)) {
    throw new Error('You can only delete posts for your own institution.');
  }

  await prisma.blogPost.delete({ where: { id } });

  revalidatePath('/blog');
  revalidatePath(`/blog/${existing.slug}`);
  revalidatePath('/admin/blog');
  revalidatePath('/');
  return { id: existing.id, slug: existing.slug };
}

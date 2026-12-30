import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { Star, Users, MessageSquare, TrendingUp } from 'lucide-react';

export default async function TutorReviewsPage() {
  const { userId } = await requireAuth(['TUTOR', 'LECTURER']);

  // Fetch tutor profile
  let tutorProfile: Record<string, unknown> | null = null;
  try {
    const dbUser = await prisma.user.findUnique({
      where: { clerkId: userId },
      select: { id: true },
    });
    if (dbUser) {
      tutorProfile = await prisma.tutor.findFirst({
        where: { userId: dbUser.id },
      });
    }
  } catch (err) {
    console.error('[TutorReviews] Failed to fetch tutor profile:', err);
  }

  if (!tutorProfile) {
    return (
      <div className="max-w-page mx-auto">
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-12 text-center">
          <Star className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground">
            No tutor profile found
          </h3>
          <p className="text-muted-foreground text-sm mt-1">
            Your tutor profile is not yet set up.
          </p>
        </div>
      </div>
    );
  }

  // Fetch reviews/ratings for this tutor (via completed requests)
  const completedRequests = await prisma.tutorRequest.findMany({
    where: {
      tutorId: String(tutorProfile.id),
      status: 'COMPLETED',
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  }).catch((err: unknown) => {
    console.error('[TutorReviews] Failed to fetch reviews:', err);
    return [];
  });

  const reviews: Array<(typeof completedRequests)[number] extends infer T ? Omit<T, 'createdAt'> & { createdAt: string; rating?: number | null; feedback?: string | null } : never> =
    (Array.isArray(completedRequests) ? completedRequests : []).map((r) => ({
      ...r,
      createdAt: r.createdAt?.toISOString() ?? new Date().toISOString(),
    }));

  // Calculate average rating
  const ratedReviews = reviews.filter((r) => r.rating != null);
  const averageRating = ratedReviews.length
    ? ratedReviews.reduce((sum: number, r) => sum + (r.rating || 0), 0) / ratedReviews.length
    : 0;

  return (
    <div className="max-w-page mx-auto">
      <PageHeader title={<>Ratings & Reviews</>} description={<>See student feedback on your tutoring sessions</>} className="mb-6" />

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4 mb-6">
        <div className="bg-card rounded-xl border border-border p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Average Rating</p>
              <p className="text-2xl font-bold text-foreground mt-1">
                {averageRating.toFixed(1)}
              </p>
            </div>
            <div className="w-10 h-10 bg-yellow-50 dark:bg-yellow-900/20 text-yellow-600 rounded-lg flex items-center justify-center">
              <Star className="w-5 h-5" />
            </div>
          </div>
        </div>
        <div className="bg-card rounded-xl border border-border p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Total Reviews</p>
              <p className="text-2xl font-bold text-foreground mt-1">
                {reviews.length}
              </p>
            </div>
            <div className="w-10 h-10 bg-primary-light text-primary rounded-lg flex items-center justify-center">
              <MessageSquare className="w-5 h-5" />
            </div>
          </div>
        </div>
        <div className="bg-card rounded-xl border border-border p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Completed Sessions</p>
              <p className="text-2xl font-bold text-foreground mt-1">
                {reviews.length}
              </p>
            </div>
            <div className="w-10 h-10 bg-success-bg text-success rounded-lg flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>

      {/* Reviews List */}
      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border">
        {reviews.length === 0 ? (
          <div className="p-12 text-center">
            <Star className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground">
              No reviews yet
            </h3>
            <p className="text-muted-foreground text-sm mt-1">
              Student reviews will appear here after completed tutoring sessions
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            {reviews.map((review) => (
              <div
                key={review.id}
                className="p-6 hover:bg-muted dark:hover:bg-gray-900/50 transition"
              >
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-info-bg dark:bg-info-bg rounded-full flex items-center justify-center flex-shrink-0">
                    <Users className="w-5 h-5 text-primary dark:text-primary" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-foreground">
                        {review.studentName || 'Anonymous Student'}
                      </h3>
                      {review.rating && (
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`w-4 h-4 ${
                                star <= (review.rating ?? 0)
                                  ? 'text-warning fill-yellow-400'
                                  : 'text-muted-foreground'
                              }`}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                    {review.courseNeeded && (
                      <p className="text-sm text-muted-foreground mt-1">
                        Course: {review.courseNeeded}
                      </p>
                    )}
                    {review.feedback && (
                      <p className="text-sm text-muted-foreground dark:text-gray-300 mt-2">
                        {review.feedback}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground mt-2">
                      {new Date(review.createdAt).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

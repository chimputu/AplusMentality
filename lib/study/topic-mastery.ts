// lib/study/topic-mastery.ts
// Computes per-topic mastery from graded quiz/assessment answers and matches
// weak topics to recommended revision videos so students get actionable feedback
// such as: "You missed 3 questions on Thermodynamics — review these 2 videos".

export interface GradedQuestionOutcome {
  questionId: string;
  topic: string | null | undefined;
  isCorrect: boolean;
}

export interface StudyVideoResource {
  id: string;
  title: string;
  href: string;
  topicTags?: string[];
}

export interface TopicMasterySummary {
  topic: string;
  totalQuestions: number;
  correctCount: number;
  missedCount: number;
  masteryPercent: number;
  status: 'needs-revision' | 'improving' | 'mastered';
  recommendedVideos: StudyVideoResource[];
  guidanceMessage: string;
}

function normalizeTopic(topic: string | null | undefined): string {
  const cleaned = (topic ?? '').trim();
  return cleaned.length > 0 ? cleaned : 'General revision';
}

function matchVideosForTopic(
  topic: string,
  videos: ReadonlyArray<StudyVideoResource>,
  limit = 2,
): StudyVideoResource[] {
  const lower = topic.toLowerCase();
  const tokens = lower.split(/[^a-z0-9]+/).filter((t) => t.length >= 3);

  return videos
    .filter((video) => {
      const titleLower = video.title.toLowerCase();
      if (titleLower.includes(lower)) return true;
      if ((video.topicTags ?? []).some((tag) => tag.toLowerCase().includes(lower))) return true;
      return tokens.some((tok) => titleLower.includes(tok));
    })
    .slice(0, limit);
}

export function buildGuidanceMessage(
  topic: string,
  missedCount: number,
  recommendedVideos: ReadonlyArray<StudyVideoResource>,
): string {
  if (missedCount <= 0) {
    return `Great work on ${topic} — keep it fresh with a quick review.`;
  }
  const qLabel = missedCount === 1 ? 'question' : 'questions';
  if (recommendedVideos.length > 0) {
    const vLabel = recommendedVideos.length === 1 ? 'this 1 video' : `these ${recommendedVideos.length} videos`;
    return `You missed ${missedCount} ${qLabel} on ${topic} — review ${vLabel}.`;
  }
  return `You missed ${missedCount} ${qLabel} on ${topic} — review your notes and retry.`;
}

export function computeTopicMastery(
  outcomes: ReadonlyArray<GradedQuestionOutcome>,
  videos: ReadonlyArray<StudyVideoResource> = [],
): TopicMasterySummary[] {
  const buckets = new Map<string, { total: number; correct: number }>();

  for (const outcome of outcomes) {
    const topic = normalizeTopic(outcome.topic);
    const current = buckets.get(topic) ?? { total: 0, correct: 0 };
    current.total += 1;
    if (outcome.isCorrect) current.correct += 1;
    buckets.set(topic, current);
  }

  return Array.from(buckets.entries())
    .map(([topic, { total, correct }]) => {
      const missedCount = total - correct;
      const masteryPercent = total === 0 ? 0 : Math.round((correct / total) * 100);
      const status: TopicMasterySummary['status'] =
        masteryPercent >= 80
          ? 'mastered'
          : masteryPercent >= 50
            ? 'improving'
            : 'needs-revision';
      const recommendedVideos = missedCount > 0 ? matchVideosForTopic(topic, videos, 2) : [];

      return {
        topic,
        totalQuestions: total,
        correctCount: correct,
        missedCount,
        masteryPercent,
        status,
        recommendedVideos,
        guidanceMessage: buildGuidanceMessage(topic, missedCount, recommendedVideos),
      };
    })
    .sort((a, b) => a.masteryPercent - b.masteryPercent || b.missedCount - a.missedCount);
}

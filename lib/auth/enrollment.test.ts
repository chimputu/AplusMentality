import { describe, expect, it } from 'vitest';
import { findActiveRetakeWindow, resolveEffectiveAssessmentWindow } from './enrollment';

describe('retake window resolution', () => {
  const now = new Date('2026-12-26T12:00:00Z');
  const openAt = new Date('2026-12-26T10:00:00Z');
  const closeAt = new Date('2026-12-26T14:00:00Z');

  it('matches explicit studentIds within [openAt, closeAt]', () => {
    const win = findActiveRetakeWindow(
      [
        {
          id: 'w1',
          title: 'Group Retake',
          openAt,
          closeAt,
          extraAttempts: 1,
          studentIds: ['clerk-1'],
          appliesToCarried: false,
        },
      ],
      { clerkUserId: 'clerk-1', enrollmentStatus: 'ACTIVE', now },
    );
    expect(win?.id).toBe('w1');

    const miss = findActiveRetakeWindow(
      [
        {
          id: 'w1',
          title: 'Group Retake',
          openAt,
          closeAt,
          extraAttempts: 1,
          studentIds: ['clerk-1'],
          appliesToCarried: false,
        },
      ],
      { clerkUserId: 'clerk-2', enrollmentStatus: 'ACTIVE', now },
    );
    expect(miss).toBeNull();
  });

  it('matches appliesToCarried only when enrollmentStatus is CARRIED', () => {
    const windows = [
      {
        id: 'w-carried',
        title: 'Carried Cohort Retake',
        openAt,
        closeAt,
        extraAttempts: 2,
        studentIds: [],
        appliesToCarried: true,
      },
    ];

    expect(
      findActiveRetakeWindow(windows, { clerkUserId: 'clerk-1', enrollmentStatus: 'CARRIED', now })?.id,
    ).toBe('w-carried');
    expect(
      findActiveRetakeWindow(windows, { clerkUserId: 'clerk-1', enrollmentStatus: 'ACTIVE', now }),
    ).toBeNull();
  });

  it('ignores windows outside [openAt, closeAt]', () => {
    const expired = [
      {
        id: 'w-old',
        title: 'Closed Retake',
        openAt: new Date('2026-12-25T10:00:00Z'),
        closeAt: new Date('2026-12-25T14:00:00Z'),
        extraAttempts: 1,
        studentIds: ['clerk-1'],
        appliesToCarried: true,
      },
    ];
    expect(
      findActiveRetakeWindow(expired, { clerkUserId: 'clerk-1', enrollmentStatus: 'CARRIED', now }),
    ).toBeNull();
  });

  it('overrides assessment dates and adds extraAttempts when a retake window is active', () => {
    const resolved = resolveEffectiveAssessmentWindow(
      {
        openAt: new Date('2026-12-01T00:00:00Z'),
        closeAt: new Date('2026-12-02T00:00:00Z'),
        dueDate: new Date('2026-12-02T00:00:00Z'),
        timeLimit: 45,
      },
      [
        {
          id: 'w-active',
          title: 'Supplementary Exam',
          openAt,
          closeAt,
          extraAttempts: 2,
          studentIds: ['clerk-1'],
          appliesToCarried: false,
        },
      ],
      { clerkUserId: 'clerk-1', enrollmentStatus: 'ACTIVE', now },
    );

    expect(resolved.activeRetakeWindow?.id).toBe('w-active');
    expect(resolved.extraAttempts).toBe(2);
    expect(resolved.window.openAt).toEqual(openAt);
    expect(resolved.window.closeAt).toEqual(closeAt);
    expect(resolved.window.dueDate).toBeNull();
    expect(resolved.window.timeLimit).toBe(45);
  });
});

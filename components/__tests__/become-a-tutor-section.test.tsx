import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { BecomeATutorSection } from '@/components/become-a-tutor-section';

describe('BecomeATutorSection', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders the centered header, 3-step timeline, trust row, and direct options without login buttons or old phone number', () => {
    const { container } = render(<BecomeATutorSection />);

    expect(screen.getByText('TUTOR WITH US')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Become a Tutor' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Your tutor onboarding journey' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Direct application options' })).toBeTruthy();

    // 3-step timeline
    expect(screen.getByText('Sign in with a student account')).toBeTruthy();
    expect(screen.getByText('Apply from your dashboard')).toBeTruthy();
    expect(screen.getByText('Get reviewed and verified')).toBeTruthy();

    // Trust row
    expect(screen.getByText('Flexible hours')).toBeTruthy();
    expect(screen.getByText('Verified credentials required')).toBeTruthy();
    expect(screen.getByText('Earn on your schedule')).toBeTruthy();

    // Old phone number completely absent
    expect(container.textContent).not.toContain('954 953 610');
    expect(container.innerHTML).not.toContain('260954953610');

    // No sign-in / create-account buttons
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('link', { name: /sign in|create account/i })).toBeNull();

    // Direct application links use +260 772 231 300
    const whatsappLink = screen.getByRole('link', { name: /Apply via WhatsApp/i });
    expect(whatsappLink.getAttribute('href')).toBe(
      'https://wa.me/260772231300?text=Hello%20A%2B%20Mentality%2C%20I%20would%20like%20to%20apply%20to%20become%20a%20tutor.',
    );
    expect(whatsappLink.getAttribute('target')).toBe('_blank');
    expect(whatsappLink.getAttribute('rel')).toBe('noopener noreferrer');
    expect(whatsappLink.className).toContain('min-h-[50px]');

    const emailLink = screen.getByRole('link', { name: /Email Us/i });
    expect(emailLink.getAttribute('href')).toBe(
      'mailto:kafiswegchimputu@gmail.com?subject=Tutor%20Application%20%E2%80%94%20A%2B%20Mentality',
    );
    expect(emailLink.className).toContain('min-h-[50px]');

    const phoneLink = screen.getByRole('link', { name: /\+260 772 231 300/i });
    expect(phoneLink.getAttribute('href')).toBe('tel:+260772231300');
    expect(phoneLink.className).toContain('min-h-[50px]');

    // Footer email link + hours
    expect(screen.getByRole('link', { name: 'kafiswegchimputu@gmail.com' }).getAttribute('href')).toBe(
      'mailto:kafiswegchimputu@gmail.com',
    );
    expect(container.textContent).toContain('Mon–Fri, 08:00 – 17:00 CAT');
  });
});

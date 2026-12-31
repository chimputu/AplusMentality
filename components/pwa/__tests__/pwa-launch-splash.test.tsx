import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PwaLaunchSplash } from '../pwa-launch-splash';

describe('PwaLaunchSplash', () => {
  const originalMatchMedia = window.matchMedia;

  function mountSplashElement() {
    const el = document.createElement('div');
    el.id = 'aplus-pwa-splash';
    document.body.appendChild(el);
    return el;
  }

  beforeEach(() => {
    window.sessionStorage.clear();
    document.body.innerHTML = '';
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    window.matchMedia = originalMatchMedia;
    delete (window.navigator as Navigator & { standalone?: boolean }).standalone;
  });

  it('hides the Frame-0 splash immediately in regular browser mode', () => {
    const el = mountSplashElement();
    window.matchMedia = vi.fn().mockReturnValue({ matches: false });

    render(<PwaLaunchSplash />);
    expect(el.style.display).toBe('none');
  });

  it('shows once per session in standalone PWA mode and fades out cleanly', () => {
    const el = mountSplashElement();
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(display-mode: standalone)',
    }));

    const { unmount } = render(<PwaLaunchSplash />);
    expect(el.classList.contains('aplus-splash-show')).toBe(true);
    expect(el.style.display).not.toBe('none');

    act(() => {
      vi.advanceTimersByTime(1200);
    });
    expect(el.classList.contains('aplus-splash-hide')).toBe(true);
    expect(window.sessionStorage.getItem('aplus_pwa_splash_shown')).toBe('1');

    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(el.style.display).toBe('none');

    unmount();
    el.remove();

    // Repeat mount in same session hides immediately without replaying
    const el2 = mountSplashElement();
    render(<PwaLaunchSplash />);
    expect(el2.style.display).toBe('none');
  });
});

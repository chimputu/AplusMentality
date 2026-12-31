import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InstallActions, PlatformInstallGuide } from './DownloadAppClient';

describe('DownloadAppClient', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: false,
        media: '',
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });
  });

  it('copies the app link when Copy App Link is clicked', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      writable: true,
      value: { writeText },
    });

    render(
      <InstallActions
        appUrl="https://aplus-mentality.vercel.app"
        qrDataUrl="data:image/png;base64,fake"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Copy App Link/i }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('https://aplus-mentality.vercel.app');
      expect(screen.getByText(/Link Copied/i)).toBeInTheDocument();
    });
  });

  it('renders a downloadable QR PNG link', () => {
    render(
      <InstallActions
        appUrl="https://aplus-mentality.vercel.app"
        qrDataUrl="data:image/png;base64,fake"
      />,
    );

    const downloadLink = screen.getByRole('link', { name: /Download QR PNG/i });
    expect(downloadLink).toHaveAttribute('download', 'aplus-mentality-qr.png');
    expect(downloadLink).toHaveAttribute('href', 'data:image/png;base64,fake');
  });

  it('shows installed badge in standalone PWA mode', async () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: true,
        media: '(display-mode: standalone)',
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    render(
      <InstallActions
        appUrl="https://aplus-mentality.vercel.app"
        qrDataUrl="data:image/png;base64,fake"
      />,
    );

    await waitFor(() => {
      expect(
        screen.getByText(/App Installed on This Device/i),
      ).toBeInTheDocument();
    });
  });

  it('switches installation steps between Android, iPhone & iPad, and Desktop', () => {
    render(<PlatformInstallGuide />);

    expect(
      screen.getByText(/Recommended browser: Google Chrome or Microsoft Edge/i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /iPhone & iPad/i }));
    expect(
      screen.getByText(/Recommended browser: Safari/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Add to Home Screen/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Desktop/i }));
    expect(
      screen.getByText(/Works on Windows, macOS, Linux & Chromebooks/i),
    ).toBeInTheDocument();
  });
});

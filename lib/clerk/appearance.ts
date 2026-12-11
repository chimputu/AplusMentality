/**
 * Official Clerk `appearance` configurations using `variables` and `elements`
 * (zero brittle `.cl-internal-*` structural CSS overrides).
 *
 * All surface & text colors bind to CSS custom properties in `app/globals.css`,
 * so Light/Dark mode, WCAG AA contrast, `prefers-reduced-transparency: reduce`,
 * and `prefers-reduced-motion: reduce` work automatically across all Clerk UI.
 */

export const clerkProviderAppearance = {
  variables: {
    colorPrimary: 'var(--primary)',
    colorBackground: 'var(--card)',
    colorText: 'var(--foreground)',
    colorTextSecondary: 'var(--muted-foreground)',
    colorForeground: 'var(--foreground)',
    colorMutedForeground: 'var(--muted-foreground)',
    colorInputBackground: 'var(--input)',
    colorInputText: 'var(--foreground)',
    colorInput: 'var(--input)',
    colorInputForeground: 'var(--foreground)',
    colorBorder: 'var(--border)',
    colorMuted: 'var(--muted)',
    colorDanger: 'var(--destructive)',
    borderRadius: '0.75rem',
  },
  elements: {
    userButtonPopoverCard:
      'bg-card text-foreground border border-border shadow-xl rounded-xl',
    userButtonPopoverActionButton:
      'text-foreground hover:bg-muted',
    userButtonPopoverActionButtonText:
      'text-foreground',
    userButtonPopoverFooter:
      'border-t border-border bg-card',
    organizationSwitcherPopoverCard:
      'bg-card text-foreground border border-border shadow-xl rounded-xl',
  },
};

export const liquidGlassAuthAppearance = {
  variables: {
    colorPrimary: 'var(--primary)',
    colorBackground: 'var(--glass-surface-strong)',
    colorText: 'var(--foreground)',
    colorTextSecondary: 'var(--muted-foreground)',
    colorForeground: 'var(--foreground)',
    colorMutedForeground: 'var(--muted-foreground)',
    colorInputBackground: 'var(--input)',
    colorInputText: 'var(--foreground)',
    colorInput: 'var(--input)',
    colorInputForeground: 'var(--foreground)',
    colorBorder: 'var(--border)',
    colorMuted: 'var(--muted)',
    colorDanger: 'var(--destructive)',
    borderRadius: '1rem',
    fontFamily: 'var(--font-sans)',
  },
  elements: {
    rootBox: 'w-full max-w-md mx-auto',
    cardBox:
      'w-full rounded-2xl liquid-glass-auth-card border border-[var(--glass-border)] shadow-2xl overflow-hidden',
    card: 'bg-transparent shadow-none border-0 p-6 sm:p-8',
    headerTitle: 'text-2xl font-semibold tracking-tight text-foreground',
    headerSubtitle: 'text-sm text-muted-foreground',
    socialButtonsBlockButton:
      'bg-card/90 hover:bg-muted text-foreground border border-border rounded-xl font-medium transition-colors',
    socialButtonsBlockButtonText: 'text-foreground font-medium',
    dividerLine: 'bg-border',
    dividerText: 'text-xs font-medium uppercase tracking-wider text-muted-foreground',
    formFieldLabel: 'text-sm font-medium text-foreground',
    formFieldInput:
      'bg-input text-foreground border border-border rounded-xl focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder:text-muted-foreground',
    formFieldInputShowPasswordButton:
      'text-muted-foreground hover:text-foreground',
    formFieldHintText: 'text-xs text-muted-foreground',
    formFieldErrorText: 'text-xs font-medium text-destructive',
    formButtonPrimary:
      'bg-primary hover:bg-primary-hover text-white font-semibold py-2.5 px-4 rounded-xl shadow-sm transition-colors',
    formResendCodeLink: 'text-primary hover:text-primary-hover font-medium',
    identityPreviewText: 'text-foreground font-medium',
    identityPreviewEditButton: 'text-primary hover:text-primary-hover',
    otpCodeFieldInput:
      'bg-input text-foreground border border-border rounded-xl focus:border-primary',
    alertText: 'text-sm text-foreground',
    footer: 'bg-transparent border-t border-border/70',
    footerActionText: 'text-sm text-muted-foreground',
    footerActionLink: 'text-sm font-semibold text-primary hover:text-primary-hover',
  },
};

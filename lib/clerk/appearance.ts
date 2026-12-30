/**
 * Official Clerk v7 `appearance` configurations (`theme: 'simple'`, `options`,
 * `variables`, and `elements` using Clerk `CSSObject` styles) with zero
 * `.cl-internal-*` CSS overrides.
 *
 * - Disables Clerk "Development mode" warnings globally via
 *   `options.unsafe_disableDevelopmentModeWarnings: true`.
 * - Uses `CSSObject` on interactive controls so Clerk's runtime stylesheet
 *   always renders crisp visible borders (`var(--control-border)`), >= 44px
 *   touch targets, standard 8px (`0.5rem`) corners, and zero double-card shadows.
 */

export const clerkProviderAppearance = {
  theme: 'simple' as const,
  options: {
    unsafe_disableDevelopmentModeWarnings: true,
  },
  variables: {
    colorPrimary: 'var(--primary)',
    colorBackground: 'var(--card)',
    colorForeground: 'var(--foreground)',
    colorNeutral: 'var(--muted-foreground)',
    colorMuted: 'var(--muted)',
    colorMutedForeground: 'var(--muted-foreground)',
    colorInput: 'var(--input)',
    colorInputForeground: 'var(--foreground)',
    colorBorder: 'var(--control-border)',
    colorDanger: 'var(--destructive)',
    borderRadius: '0.5rem',
    fontFamily: 'var(--font-sans)',
  },
  elements: {
    userButtonPopoverCard: {
      backgroundColor: 'var(--card)',
      color: 'var(--foreground)',
      border: '1px solid var(--border)',
      borderRadius: '0.75rem',
      boxShadow: '0 20px 40px rgba(15, 23, 42, 0.16)',
    },
    userButtonPopoverActionButton: {
      minHeight: '44px',
      color: 'var(--foreground)',
      '&:hover': {
        backgroundColor: 'var(--muted)',
      },
    },
    userButtonPopoverActionButtonText: {
      color: 'var(--foreground)',
    },
    userButtonPopoverFooter: {
      display: 'none',
    },
    organizationSwitcherPopoverCard: {
      backgroundColor: 'var(--card)',
      color: 'var(--foreground)',
      border: '1px solid var(--border)',
      borderRadius: '0.75rem',
      boxShadow: '0 20px 40px rgba(15, 23, 42, 0.16)',
    },
    organizationSwitcherPopoverFooter: {
      display: 'none',
    },
  },
};

export const authCardAppearance = {
  theme: 'simple' as const,
  options: {
    unsafe_disableDevelopmentModeWarnings: true,
    logoPlacement: 'none' as const,
    elevation: 'flush' as const,
    socialButtonsPlacement: 'top' as const,
    socialButtonsVariant: 'blockButton' as const,
  },
  variables: {
    colorPrimary: 'var(--primary)',
    colorBackground: 'var(--card)',
    colorForeground: 'var(--foreground)',
    colorNeutral: 'var(--muted-foreground)',
    colorMuted: 'var(--muted)',
    colorMutedForeground: 'var(--muted-foreground)',
    colorInput: 'var(--input)',
    colorInputForeground: 'var(--foreground)',
    colorBorder: 'var(--control-border)',
    colorDanger: 'var(--destructive)',
    borderRadius: '0.5rem',
    fontSize: '0.9375rem',
    fontFamily: 'var(--font-sans)',
  },
  elements: {
    rootBox: {
      width: '100%',
    },
    cardBox: {
      width: '100%',
      backgroundColor: 'transparent',
      boxShadow: 'none',
      border: '0',
      borderRadius: '0',
    },
    card: {
      width: '100%',
      backgroundColor: 'transparent',
      boxShadow: 'none',
      border: '0',
      padding: '0',
      gap: '0.75rem',
    },
    main: {
      gap: '0.75rem',
    },
    form: {
      gap: '0.625rem',
    },
    logoBox: {
      display: 'none',
    },
    header: {
      display: 'none',
    },
    headerTitle: {
      fontSize: '1.0625rem',
      fontWeight: 700,
      letterSpacing: '-0.02em',
      color: 'var(--foreground)',
      textAlign: 'left',
    },
    headerSubtitle: {
      fontSize: '0.875rem',
      color: 'var(--muted-foreground)',
      textAlign: 'left',
      marginTop: '0.125rem',
    },
    socialButtonsBlockButton: {
      position: 'relative',
      minHeight: '44px',
      borderRadius: '0.625rem',
      border: '1px solid var(--control-border)',
      backgroundColor: 'var(--card)',
      color: 'var(--foreground)',
      boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
      transition: 'background-color 150ms ease, border-color 150ms ease',
      '&:hover': {
        backgroundColor: 'var(--muted)',
      },
    },
    socialButtonsBlockButtonText: {
      fontSize: '0.875rem',
      fontWeight: 600,
      color: 'var(--foreground)',
    },
    lastAuthenticationStrategyBadge: {
      position: 'absolute',
      top: '50%',
      right: '0.625rem',
      transform: 'translateY(-50%)',
      backgroundColor: 'var(--info-bg)',
      color: 'var(--primary)',
      border: '0',
      borderRadius: '9999px',
      fontSize: '0.625rem',
      fontWeight: 600,
      padding: '0.125rem 0.5rem',
      boxShadow: 'none',
    },
    dividerLine: {
      backgroundColor: 'var(--border)',
    },
    dividerRow: {
      margin: '0.625rem 0',
    },
    dividerText: {
      fontSize: '0.6875rem',
      fontWeight: 600,
      textTransform: 'uppercase',
      letterSpacing: '0.06em',
      color: 'var(--muted-foreground)',
    },
    formFieldLabel: {
      fontSize: '0.8125rem',
      fontWeight: 600,
      color: 'var(--foreground)',
      marginBottom: '0.25rem',
    },
    formFieldRow: {
      marginBottom: '0.625rem',
    },
    formFieldInput: {
      minHeight: '44px',
      borderRadius: '0.625rem',
      border: '1px solid var(--control-border)',
      backgroundColor: 'var(--card)',
      color: 'var(--foreground)',
      padding: '0.5rem 0.875rem',
      boxShadow: 'none',
      outline: 'none',
      '&:focus': {
        borderColor: 'var(--primary)',
        boxShadow: '0 0 0 3px rgba(37, 99, 235, 0.14)',
      },
    },
    formFieldInputShowPasswordButton: {
      minHeight: '40px',
      minWidth: '40px',
      color: 'var(--muted-foreground)',
      '&:hover': {
        color: 'var(--foreground)',
      },
    },
    formFieldHintText: {
      fontSize: '0.75rem',
      color: 'var(--muted-foreground)',
    },
    formFieldErrorText: {
      fontSize: '0.75rem',
      fontWeight: 500,
      color: 'var(--destructive)',
      marginTop: '0.25rem',
    },
    formButtonPrimary: {
      minHeight: '44px',
      marginTop: '0.375rem',
      borderRadius: '0.625rem',
      backgroundColor: 'var(--primary)',
      color: 'var(--primary-foreground)',
      fontSize: '0.875rem',
      fontWeight: 600,
      boxShadow: '0 4px 12px rgba(37, 99, 235, 0.24)',
      '&:hover': {
        backgroundColor: 'var(--primary-hover)',
      },
    },
    formResendCodeLink: {
      color: 'var(--primary)',
      fontWeight: 500,
    },
    identityPreviewText: {
      color: 'var(--foreground)',
      fontWeight: 500,
    },
    identityPreviewEditButton: {
      color: 'var(--primary)',
    },
    otpCodeFieldInput: {
      minHeight: '48px',
      borderRadius: '0.5rem',
      border: '1px solid var(--control-border)',
      backgroundColor: 'var(--input)',
      color: 'var(--foreground)',
      boxShadow: 'none',
      '&:focus': {
        borderColor: 'var(--primary)',
        boxShadow: '0 0 0 3px rgba(37, 99, 235, 0.16)',
      },
    },
    alertText: {
      fontSize: '0.875rem',
      color: 'var(--foreground)',
    },
    footer: {
      display: 'none',
    },
    footerAction: {
      width: '100%',
      justifyContent: 'center',
      padding: '0',
    },
    footerActionText: {
      fontSize: '0.875rem',
      color: 'var(--muted-foreground)',
    },
    footerActionLink: {
      fontSize: '0.875rem',
      fontWeight: 600,
      color: 'var(--primary)',
    },
  },
};

/** Backwards-compatible alias */
export const liquidGlassAuthAppearance = authCardAppearance;

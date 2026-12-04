interface SentryEventPrivacyShape {
  user?: unknown;
  contexts?: unknown;
  request?: unknown;
  extra?: unknown;
  breadcrumbs?: unknown;
  tags?: unknown;
  message?: unknown;
  exception?: unknown;
}

export function scrubSentryEvent<T extends SentryEventPrivacyShape>(event: T): T {
  const scrubbed = { ...event } as Record<string, unknown>;
  delete scrubbed.user;
  delete scrubbed.extra;
  delete scrubbed.tags;
  delete scrubbed.message;
  delete scrubbed.request;

  if (event.contexts && typeof event.contexts === 'object') {
    const contexts = { ...(event.contexts as Record<string, unknown>) };
    delete contexts.user;
    scrubbed.contexts = contexts;
  }

  if (Array.isArray(event.breadcrumbs)) {
    scrubbed.breadcrumbs = event.breadcrumbs.map((breadcrumb) => {
      if (!breadcrumb || typeof breadcrumb !== 'object') return breadcrumb;
      const safeBreadcrumb = { ...(breadcrumb as Record<string, unknown>) };
      delete safeBreadcrumb.data;
      delete safeBreadcrumb.message;
      delete safeBreadcrumb.url;
      return safeBreadcrumb;
    });
  }

  if (event.exception && typeof event.exception === 'object') {
    const exception = { ...(event.exception as Record<string, unknown>) };
    if (Array.isArray(exception.values)) {
      exception.values = exception.values.map((value) => {
        if (!value || typeof value !== 'object') return value;
        const safeValue = { ...(value as Record<string, unknown>) };
        delete safeValue.value;
        delete safeValue.message;
        return safeValue;
      });
    }
    scrubbed.exception = exception;
  }

  return scrubbed as T;
}
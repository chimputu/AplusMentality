import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '../button';
import { Input } from '../input';
import { Field } from '../field';
import { Badge } from '../badge';
import { Alert, AlertDescription, AlertTitle } from '../alert';
import { Card, CardContent, CardHeader, CardTitle } from '../card';
import { EmptyState } from '../empty-state';
import { Spinner } from '../spinner';
import { PageHeader, PageShell } from '../page-shell';
import ConfirmModal from '../confirm-modal';

describe('Button', () => {
  it('renders the default variant with token classes and handles clicks', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);
    const btn = screen.getByRole('button', { name: 'Save' });
    expect(btn.className).toContain('bg-primary');
    expect(btn.className).toContain('text-primary-foreground');
    expect(btn.className).toContain('rounded-control');
    expect(btn.className).toContain('focus-visible:ring-ring');
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('destructive variant uses destructive tokens', () => {
    render(<Button variant="destructive">Delete</Button>);
    expect(screen.getByRole('button', { name: 'Delete' }).className).toContain(
      'bg-destructive'
    );
  });

  it('loading disables the button, sets aria-busy, and shows a spinner', () => {
    render(<Button loading>Saving…</Button>);
    const btn = screen.getByRole('button', { name: /Saving/ });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
    expect(btn.querySelector('svg')).toBeInTheDocument();
  });
});

describe('Input', () => {
  it('renders with size and invalid-state classes', () => {
    render(<Input aria-label="Email" size="sm" aria-invalid={true} />);
    const input = screen.getByLabelText('Email');
    expect(input.className).toContain('h-9');
    expect(input.className).toContain('border-control-border');
    expect(input.className).toContain('aria-invalid:border-destructive');
  });
});

describe('Field', () => {
  it('wires label, helper text, and described-by to the control', () => {
    render(
      <Field label="Email" htmlFor="email" helperText="We never share it.">
        <Input id="email" />
      </Field>
    );
    const input = screen.getByLabelText(/Email/);
    const helper = screen.getByText('We never share it.');
    expect(input.getAttribute('aria-describedby')).toBe(helper.id);
  });

  it('shows the error as an alert and marks the control invalid, replacing helper text', () => {
    render(
      <Field label="Email" htmlFor="email" helperText="Helper" error="Email is required">
        <Input id="email" />
      </Field>
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Email is required');
    expect(screen.queryByText('Helper')).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Email/)).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('Badge / Alert / Card', () => {
  it('badge variants map to semantic tokens', () => {
    render(<Badge variant="success">Active</Badge>);
    const badge = screen.getByText('Active');
    expect(badge.className).toContain('bg-success-bg');
    expect(badge.className).toContain('text-success');
  });

  it('destructive alert gets role=alert', () => {
    render(
      <Alert variant="destructive">
        <AlertTitle>Failed</AlertTitle>
        <AlertDescription>Something broke.</AlertDescription>
      </Alert>
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Something broke.');
  });

  it('card renders header/title/content with token classes', () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>Courses</CardTitle>
        </CardHeader>
        <CardContent>Body</CardContent>
      </Card>
    );
    expect(screen.getByText('Courses').className).toContain('text-h3');
    expect(screen.getByText('Body')).toBeInTheDocument();
  });
});

describe('Spinner / EmptyState / PageShell', () => {
  it('spinner renders an aria-hidden icon with sr-only label when provided', () => {
    const { container } = render(<Spinner label="Loading courses" />);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Loading courses')).toBeInTheDocument();
  });

  it('empty state renders title, description, and action', () => {
    render(
      <EmptyState
        title="No courses yet"
        description="Create your first course to get started."
        action={<Button>Create course</Button>}
      />
    );
    expect(screen.getByText('No courses yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create course' })).toBeInTheDocument();
  });

  it('page shell applies the width token and page header renders a single h1', () => {
    const { container } = render(
      <PageShell>
        <PageHeader title="Dashboard" description="Overview" />
      </PageShell>
    );
    expect(container.firstElementChild?.className).toContain('max-w-page');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Dashboard');
  });
});

describe('ConfirmModal (rebuilt on Dialog + Button)', () => {
  it('renders title/description and confirm calls onConfirm then closes', () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <ConfirmModal
        open
        onOpenChange={onOpenChange}
        title="Delete course?"
        description="This cannot be undone."
        confirmLabel="Delete"
        onConfirm={onConfirm}
      />
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('cancel closes without confirming; disabled confirm button cannot fire', () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <ConfirmModal
        open
        onOpenChange={onOpenChange}
        title="Delete course?"
        description="This cannot be undone."
        confirmLabel="Delete"
        confirmButtonDisabled
        onConfirm={onConfirm}
      />
    );
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

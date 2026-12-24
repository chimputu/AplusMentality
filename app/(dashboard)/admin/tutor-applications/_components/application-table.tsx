'use client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogHeader } from '@/components/ui/dialog';

import { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle,
  Clock,
  XCircle,
  AlertCircle,
  Eye,
  Check,
  X,
  MessageSquare,
  Loader2,
} from 'lucide-react';
import {
  approveTutorApplication,
  rejectTutorApplication,
  requestMoreInfo,
} from '@/lib/actions/tutor-application';
import { formatDate } from '@/lib/date-format';
import { toast } from 'sonner';
import { Textarea } from '@/components/ui/textarea';

interface Application {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  experienceYears: number;
  status: string;
  adminNotes: string | null;
  rejectionReason: string | null;
  submittedAt: Date;
  reviewedAt: Date | null;
  user: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string;
    imageUrl: string | null;
  };
  institution: { id: string; name: string; shortName: string | null } | null;
}

interface Props {
  applications: Application[];
  total: number;
}

const statusBadge = (status: string) => {
  const config: Record<string, { bg: string; text: string; label: string }> = {
    PENDING: { bg: 'bg-warning-bg dark:bg-warning-bg', text: 'text-yellow-700 dark:text-yellow-300', label: 'Pending' },
    UNDER_REVIEW: { bg: 'bg-info-bg dark:bg-info-bg', text: 'text-primary dark:text-blue-300', label: 'Under Review' },
    APPROVED: { bg: 'bg-success-bg dark:bg-success-bg', text: 'text-success dark:text-green-300', label: 'Approved' },
    REJECTED: { bg: 'bg-destructive/10 dark:bg-destructive/10', text: 'text-red-700 dark:text-red-300', label: 'Rejected' },
    WITHDRAWN: { bg: 'bg-muted', text: 'text-muted-foreground dark:text-muted-foreground', label: 'Withdrawn' },
  };
  const c = config[status] || config.PENDING;
  return (
    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${c.bg} ${c.text}`}>
      {c.label}
    </span>
  );
};

export default function ApplicationTable({ applications, total }: Props) {
  const [actionId, setActionId] = useState<string | null>(null);
  const [dialogTargetId, setDialogTargetId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [showInfoDialog, setShowInfoDialog] = useState(false);

  const closeRejectDialog = () => {
    setShowRejectDialog(false);
    setDialogTargetId(null);
    setRejectReason('');
  };

  const closeInfoDialog = () => {
    setShowInfoDialog(false);
    setDialogTargetId(null);
    setInfoMessage('');
  };

  const handleApprove = async (id: string) => {
    setActionId(id);
    try {
      const res = await approveTutorApplication({ applicationId: id });
      if (res && typeof res === 'object' && 'success' in res && !res.success) {
        throw new Error('Failed to approve application');
      }
      toast.success('Application approved. User promoted to Tutor.');
      window.location.reload();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to approve');
    } finally {
      setActionId(null);
    }
  };

  const handleReject = async () => {
    if (!dialogTargetId) return;
    setActionId(dialogTargetId);
    try {
      const res = await rejectTutorApplication({
        applicationId: dialogTargetId,
        rejectionReason: rejectReason.trim(),
      });
      if (res && typeof res === 'object' && 'success' in res && !res.success) {
        throw new Error('Failed to reject application');
      }
      toast.success('Application rejected.');
      closeRejectDialog();
      window.location.reload();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to reject');
    } finally {
      setActionId(null);
    }
  };

  const handleRequestInfo = async () => {
    if (!dialogTargetId) return;
    setActionId(dialogTargetId);
    try {
      const res = await requestMoreInfo({
        applicationId: dialogTargetId,
        adminNotes: infoMessage.trim(),
      });
      if (res && typeof res === 'object' && 'success' in res && !res.success) {
        throw new Error('Failed to send info request');
      }
      toast.success('Information request sent.');
      closeInfoDialog();
      window.location.reload();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to request info');
    } finally {
      setActionId(null);
    }
  };

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left py-3 px-4 text-muted-foreground font-medium">Applicant</th>
              <th className="text-left py-3 px-4 text-muted-foreground font-medium hidden md:table-cell">Institution</th>
              <th className="text-left py-3 px-4 text-muted-foreground font-medium hidden sm:table-cell">Experience</th>
              <th className="text-left py-3 px-4 text-muted-foreground font-medium">Status</th>
              <th className="text-left py-3 px-4 text-muted-foreground font-medium hidden lg:table-cell">Submitted</th>
              <th className="text-right py-3 px-4 text-muted-foreground font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {applications.map((app) => (
              <tr key={app.id} className="border-b border-border dark:border-border hover:bg-muted dark:hover:bg-card-hover/50">
                <td className="py-3 px-4">
                  <div>
                    <p className="font-medium text-foreground">{app.fullName}</p>
                    <p className="text-xs text-muted-foreground">{app.email}</p>
                  </div>
                </td>
                <td className="py-3 px-4 hidden md:table-cell text-muted-foreground dark:text-foreground">
                  {app.institution?.shortName || app.institution?.name || '—'}
                </td>
                <td className="py-3 px-4 hidden sm:table-cell text-muted-foreground dark:text-foreground">
                  {app.experienceYears} yrs
                </td>
                <td className="py-3 px-4">{statusBadge(app.status)}</td>
                <td className="py-3 px-4 hidden lg:table-cell text-muted-foreground text-xs">
                  {formatDate(app.submittedAt)}
                </td>
                <td className="py-3 px-4">
                  <div className="flex items-center justify-end gap-1">
                    <Link
                      href={`/admin/tutor-applications/${app.id}`}
                      className="p-1.5 text-muted-foreground hover:text-primary dark:hover:text-primary"
                      title="View details"
                    >
                      <Eye className="w-4 h-4" />
                    </Link>
                    {(app.status === 'PENDING' || app.status === 'UNDER_REVIEW') && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleApprove(app.id)}
                          disabled={actionId === app.id}
                          className="p-1.5 text-muted-foreground hover:text-success dark:hover:text-green-400 disabled:opacity-50"
                          title="Approve"
                        >
                          {actionId === app.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDialogTargetId(app.id);
                            setShowRejectDialog(true);
                          }}
                          disabled={actionId === app.id}
                          className="p-1.5 text-muted-foreground hover:text-destructive dark:hover:text-red-400 disabled:opacity-50"
                          title="Reject"
                        >
                          <X className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDialogTargetId(app.id);
                            setShowInfoDialog(true);
                          }}
                          disabled={actionId === app.id}
                          className="p-1.5 text-muted-foreground hover:text-primary dark:hover:text-primary disabled:opacity-50"
                          title="Request info"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Reject dialog */}
      {showRejectDialog && (
        <Dialog
          open
          onOpenChange={(open) => { if (!open) closeRejectDialog(); }}
          ariaLabel="Reject application"
          size="sm"
        >
          <DialogHeader title="Reject Application" />
          <DialogBody className="pb-6">
            <Textarea className="w-full" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={4} placeholder="Provide a detailed reason for rejection (min 10 characters)..." />
            <div className="mt-4 flex items-center justify-end gap-2">
              <Button variant="ghost" onClick={closeRejectDialog} disabled={Boolean(actionId)}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={() => void handleReject()} disabled={rejectReason.trim().length < 10 || Boolean(actionId)}>
                {actionId ? 'Rejecting...' : 'Reject'}
              </Button>
            </div>
          </DialogBody>
        </Dialog>
      )}

      {/* Request info dialog */}
      {showInfoDialog && (
        <Dialog
          open
          onOpenChange={(open) => { if (!open) closeInfoDialog(); }}
          ariaLabel="Request more information"
          size="sm"
        >
          <DialogHeader title="Request More Information" />
          <DialogBody className="pb-6">
            <Textarea className="w-full" value={infoMessage} onChange={(e) => setInfoMessage(e.target.value)} rows={4} placeholder="Specify what additional information is needed (min 10 characters)..." />
            <div className="mt-4 flex items-center justify-end gap-2">
              <Button variant="ghost" onClick={closeInfoDialog} disabled={Boolean(actionId)}>
                Cancel
              </Button>
              <Button variant="default" onClick={() => void handleRequestInfo()} disabled={infoMessage.trim().length < 10 || Boolean(actionId)}>
                {actionId ? 'Sending...' : 'Send Request'}
              </Button>
            </div>
          </DialogBody>
        </Dialog>
      )}
    </div>
  );
}

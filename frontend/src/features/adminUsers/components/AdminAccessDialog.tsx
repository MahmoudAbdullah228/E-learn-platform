import { Alert, Input } from 'antd';
import { useId, useState, type FormEvent } from 'react';
import { DashboardButton, DashboardModal, useDashboardNotify } from '@/components/dashboard';
import { parseApiError } from '@/lib/apiError';
import { useChangeAdminUserAccessMutation, type AdminUserDto } from '../adminUsersApi';

export function AdminAccessDialog({ user, onClose, onConflict }: {
  user: AdminUserDto;
  onClose: () => void;
  onConflict: () => void;
}) {
  const [changeAdminAccess, { isLoading }] = useChangeAdminUserAccessMutation();
  const [reason, setReason] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { message } = useDashboardNotify();
  const reasonId = useId();
  const passwordId = useId();
  const grant = !user.roles.includes('admin');
  const title = grant ? 'Grant Admin Access' : 'Revoke Admin Access';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const auditReason = reason.trim();
    if (auditReason.length < 10) {
      setError('Enter an audit reason of at least 10 characters.');
      return;
    }
    setError(null);
    const result = changeAdminAccess({ userId: user.id, grant, reason: auditReason,
      expectedRevision: user.revision, password });
    setPassword('');
    try {
      const { data } = await result.unwrap();
      void message.success(data.changed ? (grant ? 'Admin access granted.' : 'Admin access revoked.')
        : 'Admin access was already up to date.');
      onClose();
    } catch (failure) {
      const parsed = parseApiError(failure);
      if (parsed.code === 'STATE_CONFLICT') {
        void message.error('User access changed. Review the updated row and try again.');
        onConflict();
        onClose();
        return;
      }
      setError(parsed.message);
    }
  }

  return (
    <DashboardModal open title={title} onCancel={() => { if (!isLoading) onClose(); }}>
      <form onSubmit={submit} className="space-y-md pt-sm">
        {error && <Alert type="error" showIcon title={error} />}
        <div>
          <p className="m-0 font-semibold text-ink">{user.name}</p>
          <p className="m-0 break-all text-[13px] text-ink-muted">{user.email}</p>
        </div>
        <p className="m-0 text-[14px] text-ink-secondary">
          {grant ? 'This user will gain access to the admin dashboard and its controls.' : 'This user will lose access to the admin dashboard and its controls.'}{' '}
          They will be signed out on all devices.
        </p>
        <div className="space-y-xxs">
          <label htmlFor={reasonId} className="block text-[13px] font-semibold text-ink">Audit reason</label>
          <Input.TextArea id={reasonId} rows={3} maxLength={500} value={reason} disabled={isLoading}
            onChange={event => setReason(event.target.value)} required />
        </div>
        <div className="space-y-xxs">
          <label htmlFor={passwordId} className="block text-[13px] font-semibold text-ink">Your current password</label>
          <Input.Password id={passwordId} autoComplete="current-password" maxLength={72} value={password}
            disabled={isLoading} onChange={event => setPassword(event.target.value)} required />
        </div>
        <div className="flex flex-wrap justify-end gap-xs">
          <DashboardButton variant="secondary" disabled={isLoading} onClick={onClose}>Cancel</DashboardButton>
          <DashboardButton variant="primary" htmlType="submit" loading={isLoading}>{title}</DashboardButton>
        </div>
      </form>
    </DashboardModal>
  );
}

import { Alert, Input, Select, Space } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useState } from 'react';
import {
  DashboardButton,
  DashboardEmptyState,
  DashboardErrorState,
  DashboardModal,
  DashboardSearchField,
  DashboardSkeleton,
  DataTable,
  StatusBadge,
  useDashboardNotify,
} from '@/components/dashboard';
import {
  useChangeAdminUserStatusMutation,
  useListAdminUsersQuery,
  type AdminUserDto,
} from '@/features/adminUsers/adminUsersApi';
import { AdminAccessDialog } from '@/features/adminUsers/components/AdminAccessDialog';
import { parseApiError } from '@/lib/apiError';
import { useTranslation } from '@/i18n';
import type { AccountStatus, UserRole } from '@/types/api';

export default function AdminUsersPage() {
  const { message } = useDashboardNotify();
  const { t } = useTranslation();
  const [searchDraft, setSearchDraft] = useState('');
  const [appliedQ, setAppliedQ] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<AccountStatus | 'all'>('all');
  const [cursor, setCursor] = useState<string | undefined>(undefined);

  const [selectedUser, setSelectedUser] = useState<AdminUserDto | null>(null);
  const [adminAccessUser, setAdminAccessUser] = useState<AdminUserDto | null>(null);
  const [reason, setReason] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useListAdminUsersQuery({
    q: appliedQ || undefined,
    role: roleFilter === 'all' ? undefined : roleFilter,
    status: statusFilter === 'all' ? undefined : statusFilter,
    cursor,
    limit: 20,
  }, { refetchOnMountOrArgChange: true });

  const [changeUserStatus, { isLoading: isSavingStatus }] =
    useChangeAdminUserStatusMutation();

  if (isLoading) {
    return <DashboardSkeleton rows={6} />;
  }

  if (isError) {
    return (
      <DashboardErrorState
        message={parseApiError(error).message}
        onRetry={() => refetch()}
      />
    );
  }

  const users = data?.data?.users ?? [];
  const pagination = data?.data?.pagination;
  const canManageAdmins = data?.data?.permissions?.manageAdmins;

  const handleApplySearch = (e: React.FormEvent) => {
    e.preventDefault();
    setCursor(undefined);
    setAppliedQ(searchDraft.trim());
  };

  const handleToggleUserStatus = async () => {
    if (!selectedUser) return;
    setModalError(null);

    const trimmedReason = reason.trim();
    if (trimmedReason.length < 10 || trimmedReason.length > 500) {
      setModalError(t('admin.auditReasonLengthError'));
      return;
    }

    const nextStatus: AccountStatus =
      selectedUser.status === 'active' ? 'suspended' : 'active';

    try {
      await changeUserStatus({
        userId: selectedUser.id,
        status: nextStatus,
        reason: trimmedReason,
        expectedRevision: selectedUser.revision,
      }).unwrap();

      setSelectedUser(null);
      setReason('');
      void message.success(
        nextStatus === 'suspended'
          ? t('admin.userSuspendedToast')
          : t('admin.userReactivatedToast'),
      );
    } catch (err) {
      const parsed = parseApiError(err);
      // Surface LAST_ACTIVE_ADMIN / SELF_SUSPENSION_NOT_ALLOWED / STATE_CONFLICT explicitly.
      setModalError(parsed.message);
      if (parsed.code === 'STATE_CONFLICT') {
        void refetch();
      }
    }
  };

  const columns: ColumnsType<AdminUserDto> = [
    {
      title: t('admin.colUser'),
      key: 'user',
      render: (_v, r) => (
        <div>
          <p className="font-semibold text-ink m-0">{r.name}</p>
          <p className="text-[12px] text-ink-muted m-0">{r.email}</p>
        </div>
      ),
    },
    {
      title: t('admin.colRoles'),
      dataIndex: 'roles',
      key: 'roles',
      render: (roles: UserRole[]) => (
        <Space size="small" wrap>
          {roles.map((role) => (
            <StatusBadge key={role} label={role} tone="teal" />
          ))}
        </Space>
      ),
    },
    {
      title: t('orders.status'),
      dataIndex: 'status',
      key: 'status',
      render: (status: AccountStatus) => <StatusBadge label={status} />,
    },
    {
      title: t('admin.colInstructorStatus'),
      dataIndex: 'instructorStatus',
      key: 'instructorStatus',
      render: (val: string) => <StatusBadge label={val} />,
    },
    {
      title: t('admin.colAccountActions'),
      key: 'action',
      render: (_v, r) => r.adminAccessProtected && r.status === 'active' ? (
        <span className="text-[13px] text-ink-muted">
          {t('admin.protectedAccount')}
        </span>
      ) : (
        <DashboardButton variant="link-action" onClick={() => {
          setSelectedUser(r);
          setReason('');
          setModalError(null);
        }}>
          {r.status === 'active'
            ? t('admin.suspendRevoke')
            : t('admin.reactivate')}
        </DashboardButton>
      ),
    },
  ];

  if (canManageAdmins) {
    columns.push({
      title: t('admin.colAdminAccess'),
      key: 'adminAccess',
      render: (_v, user) => {
        if (user.adminAccessProtected) return <StatusBadge label="Admin manager" tone="teal" />;
        const isAdmin = user.roles.includes('admin');
        if (!isAdmin && (user.status !== 'active' || !user.emailVerified)) {
          return <span className="text-[13px] text-ink-muted">
            {user.status !== 'active'
              ? t('admin.reactivateToGrant')
              : t('admin.emailVerificationRequired')}
          </span>;
        }
        return <DashboardButton variant="link-action" onClick={() => setAdminAccessUser(user)}>
          {isAdmin ? t('admin.revokeAdminAccess') : t('admin.grantAdminAccess')}
        </DashboardButton>;
      },
    });
  }

  return (
    <div className="space-y-xl">
      <div>
        <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-primary">
          {t('admin.securityAccountsEyebrow')}
        </span>
        <h1 className="text-[24px] font-bold text-ink mt-xxs">
          {t('admin.userManagementTitle')}
        </h1>
      </div>

      {canManageAdmins !== true && (
        <Alert type="info" showIcon title={t('admin.adminAccessUnavailableTitle')}
          description={canManageAdmins === undefined
            ? t('admin.adminAccessNotReported')
            : t('admin.adminAccessUseManager')}
          action={
            <DashboardButton variant="link-action" onClick={() => void refetch()}>
              {t('admin.checkAccessAgain')}
            </DashboardButton>
          }
        />
      )}

      <DataTable<AdminUserDto>
        rowKey="id"
        columns={columns}
        dataSource={users}
        locale={{
          emptyText: (
            <DashboardEmptyState
              title={t('admin.noMatchingUsers')}
              description={t('admin.adjustSearchOrFilters')}
            />
          ),
        }}
        toolbarLeft={
          <form onSubmit={handleApplySearch} className="flex gap-xs max-w-[360px]">
            <DashboardSearchField
              placeholder={t('admin.searchNameEmailPlaceholder')}
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
            />
            <DashboardButton htmlType="submit" variant="primary">
              {t('common.search')}
            </DashboardButton>
          </form>
        }
        toolbarRight={
          <Space wrap>
            <Select
              value={roleFilter}
              onChange={(val) => {
                setRoleFilter(val);
                setCursor(undefined);
              }}
              style={{ width: 140 }}
              options={[
                { label: t('common.allRoles'), value: 'all' },
                { label: t('statuses.student'), value: 'student' },
                { label: t('statuses.instructor'), value: 'instructor' },
                { label: t('statuses.admin'), value: 'admin' },
              ]}
            />
            <Select
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setCursor(undefined);
              }}
              style={{ width: 140 }}
              options={[
                { label: t('common.allStatuses'), value: 'all' },
                { label: t('statuses.active'), value: 'active' },
                { label: t('statuses.suspended'), value: 'suspended' },
              ]}
            />
          </Space>
        }
        pagination={false}
      />

      <div className="flex justify-end gap-xs">
        {cursor && (
          <DashboardButton
            variant="secondary"
            onClick={() => setCursor(undefined)}
          >
            {t('admin.backToFirstPage')}
          </DashboardButton>
        )}
        {pagination?.hasMore && pagination.nextCursor && (
          <DashboardButton
            variant="primary"
            onClick={() => setCursor(pagination.nextCursor ?? undefined)}
          >
            {t('common.nextPage')}
          </DashboardButton>
        )}
      </div>

      {adminAccessUser && <AdminAccessDialog user={adminAccessUser} onClose={() => setAdminAccessUser(null)}
        onConflict={() => void refetch()} />}

      <DashboardModal
        open={Boolean(selectedUser)}
        onCancel={() => setSelectedUser(null)}
        title={
          selectedUser?.status === 'active'
            ? t('admin.suspendModalTitle')
            : t('admin.reactivateModalTitle')
        }
      >
        {selectedUser && (
          <div className="space-y-md pt-sm">
            {modalError && <Alert type="error" showIcon title={modalError} />}

            <p className="text-[14px] text-ink-secondary m-0">
              {selectedUser.status === 'active'
                ? t('admin.suspendModalDesc', {
                    name: selectedUser.name,
                    email: selectedUser.email,
                  })
                : t('admin.reactivateModalDesc', {
                    name: selectedUser.name,
                    email: selectedUser.email,
                  })}
            </p>

            <div className="space-y-xxs">
              <label className="block text-[13px] font-semibold text-ink">
                {t('admin.auditReasonLabel')}
              </label>
              <Input.TextArea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={t('admin.auditReasonPlaceholder')}
              />
            </div>

            <div className="flex justify-end gap-xs">
              <DashboardButton
                variant="secondary"
                onClick={() => setSelectedUser(null)}
              >
                {t('common.cancel')}
              </DashboardButton>
              <DashboardButton
                variant="primary"
                loading={isSavingStatus}
                onClick={handleToggleUserStatus}
              >
                {selectedUser.status === 'active'
                  ? t('admin.confirmSuspend')
                  : t('admin.confirmReactivate')}
              </DashboardButton>
            </div>
          </div>
        )}
      </DashboardModal>
    </div>
  );
}

import { PlusOutlined } from '@ant-design/icons';
import { Alert, Space } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useState } from 'react';
import {
  DashboardButton,
  DashboardEmptyState,
  DashboardErrorState,
  DashboardInput,
  DashboardModal,
  DashboardSkeleton,
  DataTable,
  SegmentedFilter,
  StatusBadge,
  useDashboardNotify,
} from '@/components/dashboard';
import {
  useCreateAdminCategoryMutation,
  useListAdminCategoriesQuery,
  useUpdateAdminCategoryMutation,
} from '@/features/adminCategories/adminCategoriesApi';
import type { CategoryDto } from '@/features/catalog/catalogApi';
import { parseApiError } from '@/lib/apiError';
import { useTranslation } from '@/i18n';

type CategoryFilter = 'all' | 'active' | 'archived';

export default function AdminCategoriesPage() {
  const { message } = useDashboardNotify();
  const { t } = useTranslation();
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryDto | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);

  const isActiveQuery =
    filter === 'active' ? true : filter === 'archived' ? false : undefined;

  const { data, isLoading, isError, error, refetch } =
    useListAdminCategoriesQuery({ isActive: isActiveQuery, page: 1, limit: 100 });

  const [createCategory, { isLoading: isCreating }] =
    useCreateAdminCategoryMutation();
  const [updateCategory, { isLoading: isUpdating }] =
    useUpdateAdminCategoryMutation();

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

  const categories = data?.data?.categories ?? [];

  const openCreate = () => {
    setEditing(null);
    setName('');
    setSlug('');
    setModalError(null);
    setModalOpen(true);
  };

  const openEdit = (category: CategoryDto) => {
    setEditing(category);
    setName(category.name);
    setSlug(category.slug);
    setModalError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    const trimmedName = name.trim();
    const trimmedSlug = slug.trim().toLowerCase();
    if (trimmedName.length < 2 || trimmedSlug.length < 2) {
      setModalError(t('admin.categoryValidationError'));
      return;
    }

    try {
      if (editing) {
        await updateCategory({
          categoryId: editing.id,
          patch: { name: trimmedName, slug: trimmedSlug },
        }).unwrap();
        void message.success(t('admin.categoryUpdatedToast'));
      } else {
        await createCategory({ name: trimmedName, slug: trimmedSlug }).unwrap();
        void message.success(t('admin.categoryCreatedToast'));
      }
      setModalOpen(false);
    } catch (err) {
      setModalError(parseApiError(err).message);
    }
  };

  const handleToggleArchive = async (category: CategoryDto) => {
    try {
      await updateCategory({
        categoryId: category.id,
        patch: { isActive: !category.isActive },
      }).unwrap();
      void message.success(
        category.isActive
          ? t('admin.categoryArchivedToast')
          : t('admin.categoryRestoredToast'),
      );
    } catch (err) {
      void message.error(parseApiError(err).message);
    }
  };

  const columns: ColumnsType<CategoryDto> = [
    {
      title: t('admin.colName'),
      dataIndex: 'name',
      key: 'name',
      render: (val: string) => <span className="font-semibold text-ink">{val}</span>,
    },
    {
      title: t('admin.colSlug'),
      dataIndex: 'slug',
      key: 'slug',
      render: (val: string) => <span className="font-mono text-[13px]">{val}</span>,
    },
    {
      title: t('orders.status'),
      dataIndex: 'isActive',
      key: 'isActive',
      render: (isActive: boolean) => (
        <StatusBadge
          label={isActive ? 'Active' : 'Archived'}
          tone={isActive ? 'success' : 'muted'}
        />
      ),
    },
    {
      title: t('instructor.colActions'),
      key: 'actions',
      render: (_v, record) => (
        <Space size="middle">
          <DashboardButton variant="link-action" onClick={() => openEdit(record)}>
            {t('common.edit')}
          </DashboardButton>
          <DashboardButton
            variant="link-action"
            onClick={() => handleToggleArchive(record)}
          >
            {record.isActive ? t('admin.archive') : t('admin.activate')}
          </DashboardButton>
        </Space>
      ),
    },
  ];

  return (
    <div className="space-y-xl">
      <div className="flex flex-wrap items-center justify-between gap-md">
        <div>
          <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-primary">
            {t('admin.taxonomyEyebrow')}
          </span>
          <h1 className="text-[24px] font-bold text-ink mt-xxs">
            {t('admin.categoriesTitle')}
          </h1>
        </div>
        <DashboardButton
          variant="primary"
          icon={<PlusOutlined />}
          onClick={openCreate}
        >
          {t('admin.createCategory')}
        </DashboardButton>
      </div>

      <SegmentedFilter<CategoryFilter>
        value={filter}
        onChange={setFilter}
        options={[
          { label: t('admin.allFilter'), value: 'all' },
          { label: t('statuses.active'), value: 'active' },
          { label: t('statuses.archived'), value: 'archived' },
        ]}
      />

      {categories.length === 0 ? (
        <DashboardEmptyState
          title={t('admin.noCategoriesFound')}
          actionLabel={t('admin.createCategory')}
          onAction={openCreate}
        />
      ) : (
        <DataTable<CategoryDto>
          rowKey="id"
          columns={columns}
          dataSource={categories}
          pagination={false}
        />
      )}

      <DashboardModal
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        title={editing ? t('admin.editCategory') : t('admin.createCategory')}
      >
        <form onSubmit={handleSave} className="space-y-md pt-sm">
          {modalError && <Alert type="error" showIcon title={modalError} />}
          <DashboardInput
            label={t('admin.categoryNameLabel')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('admin.categoryNamePlaceholder')}
          />
          <DashboardInput
            label={t('admin.normalizedSlugLabel')}
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder={t('admin.normalizedSlugPlaceholder')}
            helperText={t('admin.normalizedSlugHelp')}
          />
          <div className="flex justify-end gap-xs pt-xs">
            <DashboardButton variant="secondary" onClick={() => setModalOpen(false)}>
              {t('common.cancel')}
            </DashboardButton>
            <DashboardButton
              htmlType="submit"
              variant="primary"
              loading={isCreating || isUpdating}
            >
              {editing ? t('common.saveChanges') : t('admin.create')}
            </DashboardButton>
          </div>
        </form>
      </DashboardModal>
    </div>
  );
}

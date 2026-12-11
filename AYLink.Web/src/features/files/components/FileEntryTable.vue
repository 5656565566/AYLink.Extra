<template>
  <table class="file-table" :aria-label="t('FilePage.Title', '文件管理')">
    <colgroup>
      <col />
      <col class="type-column" />
      <col class="size-column" />
      <col class="actions-column" />
    </colgroup>
    <thead>
      <tr>
        <th scope="col" :aria-sort="sortField === 'name' ? sortDirection : 'none'">
          <button class="sort-name sort-button transparent" type="button" @click="setSort('name')">
            {{ t('FilePage.NameHeader', '名称') }}
            <ChevronDown16Regular
              class="sort-arrow"
              :class="{ 'is-active': sortField === 'name', 'is-ascending': sortDirection === 'ascending' }"
              aria-hidden="true" />
          </button>
        </th>
        <th scope="col" class="type-cell">{{ t('FilePage.TypeHeader', '类型') }}</th>
        <th scope="col" class="size-cell" :aria-sort="sortField === 'size' ? sortDirection : 'none'">
          <button class="sort-size sort-button transparent" type="button" @click="setSort('size')">
            {{ t('FilePage.SizeHeader', '大小') }}
            <ChevronDown16Regular
              class="sort-arrow"
              :class="{ 'is-active': sortField === 'size', 'is-ascending': sortDirection === 'ascending' }"
              aria-hidden="true" />
          </button>
        </th>
        <th scope="col"><span class="sr-only">{{ t('FilePage.MoreActions', '更多操作') }}</span></th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="entry in visibleEntries"
        :key="entry.Name"
        class="file-row"
        :class="{ selected: selectedEntry?.Name === entry.Name }"
        tabindex="0"
        @click="emit('select', entry)"
        @dblclick="emit('open', entry)"
        @keydown.enter.prevent="emit('open', entry)"
        @keydown.shift.f10.prevent.stop="emit('menu', $event, entry)"
        @contextmenu.prevent.stop="emit('menu', $event, entry)">
        <td>
          <div class="file-name">
            <span class="file-icon" :class="'file-icon--' + getFileKind(entry)">
              <component :is="fileIcons[getFileKind(entry)]" aria-hidden="true" />
            </span>
            <span class="file-name__text" :title="entry.Name">{{ entry.Name }}</span>
          </div>
        </td>
        <td class="type-cell">{{ getFileType(entry) }}</td>
        <td class="size-cell">{{ entry.IsDirectory ? '—' : formatFileSize(entry.Size) }}</td>
        <td class="actions-cell">
          <button
            class="row-actions icon-button transparent"
            type="button"
            :disabled="loading"
            :title="t('FilePage.MoreActions', '更多操作')"
            :aria-label="t('FilePage.EntryActions', '更多操作：{0}', entry.Name)"
            aria-haspopup="menu"
            :aria-expanded="menuEntryName === entry.Name"
            :aria-controls="menuEntryName === entry.Name ? 'file-action-menu' : undefined"
            @click.stop="emit('menu', $event, entry)"
            @dblclick.stop
            @keydown.enter.stop
            @keydown.down.prevent.stop="emit('menu', $event, entry)">
            <MoreHorizontal20Regular aria-hidden="true" />
          </button>
        </td>
      </tr>
    </tbody>
  </table>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import {
  ChevronDown16Regular,
  Document20Regular,
  DocumentText20Regular,
  Folder20Regular,
  FolderZip20Regular,
  Image20Regular,
  MoreHorizontal20Regular
} from '@vicons/fluent';
import { useI18n } from '../../../composables/useI18n';
import type { FileEntry } from '../../../types/files';

type FileKind = 'folder' | 'image' | 'archive' | 'document' | 'file';
const props = defineProps<{
  entries: FileEntry[];
  selectedEntry: FileEntry | null;
  loading: boolean;
  menuEntryName: string | null;
}>();
const emit = defineEmits<{
  select: [entry: FileEntry];
  open: [entry: FileEntry];
  menu: [event: MouseEvent | KeyboardEvent, entry: FileEntry];
}>();
const { t } = useI18n();

const sortField = defineModel<'name' | 'size'>('sortField', { required: true });
const sortDirection = defineModel<'ascending' | 'descending'>('sortDirection', { required: true });

const nameCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

const fileIcons = {
  folder: Folder20Regular, image: Image20Regular, archive: FolderZip20Regular,
  document: DocumentText20Regular, file: Document20Regular,
};

const getFileKind = (entry: FileEntry): FileKind => {
  if (entry.IsDirectory) return 'folder';
  const dot = entry.Name.lastIndexOf('.');
  const extension = dot > 0 ? entry.Name.slice(dot + 1).toLowerCase() : '';
  if (/^(png|jpe?g|gif|webp|svg|bmp|heic|avif)$/.test(extension)) return 'image';
  if (/^(zip|rar|7z|tar|gz|bz2|xz|tgz)$/.test(extension)) return 'archive';
  if (/^(txt|md|pdf|docx?|xlsx?|pptx?|csv|odt)$/.test(extension)) return 'document';
  return 'file';
};

const getFileType = (entry: FileEntry) => {
  switch (getFileKind(entry)) {
    case 'folder': return t('FilePage.Directory', '目录');
    case 'image': return t('FilePage.Image', '图片');
    case 'archive': return t('FilePage.Archive', '压缩包');
    case 'document': return t('FilePage.Document', '文档');
    default: return t('FilePage.File', '文件');
  }
};

const setSort = (field: 'name' | 'size') => {
  sortDirection.value = sortField.value === field && sortDirection.value === 'ascending' ? 'descending' : 'ascending';
  sortField.value = field;
};

const formatFileSize = (size: number) => {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`;
  return `${(size / 1024 / 1024 / 1024).toFixed(1)} GB`;
};

const visibleEntries = computed(() => [...props.entries]
  .sort((left, right) => {
    if (left.IsDirectory !== right.IsDirectory) return left.IsDirectory ? -1 : 1;
    const order = sortField.value === 'size' && !left.IsDirectory
      ? left.Size - right.Size || nameCollator.compare(left.Name, right.Name)
      : nameCollator.compare(left.Name, right.Name);
    return sortDirection.value === 'ascending' ? order : -order;
  }));
</script>

<style scoped>
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  flex-shrink: 0;
}

button .sort-arrow {
  width: 16px;
  height: 16px;
}

button svg {
  display: block;
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

button .sort-arrow {
  width: 16px;
  height: 16px;
}

button:disabled {
  opacity: 0.45;
  cursor: default;
  transform: none;
}

button:focus-visible,
.file-row:focus-visible {
  outline: 2px solid var(--fluent-stroke-focus);
  outline-offset: -2px;
}

.file-table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  text-align: left;
}

.type-column {
  width: 112px;
}

.size-column {
  width: 120px;
}

.actions-column {
  width: 56px;
}

.file-table th,
.file-table td {
  padding: 6px 12px;
  border-bottom: 1px solid var(--fluent-stroke-default);
  font-size: 13px;
  height: 46px;
}

.file-table th:first-child,
.file-table td:first-child {
  padding-left: 20px;
}

.file-table th {
  height: 40px;
  color: var(--fluent-text-secondary);
  font-weight: 500;
  position: sticky;
  top: 0;
  background-color: var(--fluent-bg-layer);
  z-index: 1;
}

.sort-button {
  padding: 4px 0;
  color: inherit;
  font-size: inherit;
  gap: 6px;
}

.sort-arrow {
  opacity: 0;
}

.sort-arrow.is-active,
.sort-button:hover .sort-arrow {
  opacity: 1;
}

.sort-arrow.is-ascending {
  transform: rotate(180deg);
}

.file-row {
  cursor: default;
}

.file-row:hover {
  background-color: var(--fluent-control-fill-secondary);
}

.file-row.selected {
  background-color: color-mix(in srgb, var(--fluent-accent-default) 16%, transparent);
}

.file-name {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.file-name__text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-icon,
.file-icon svg {
  width: 24px;
  height: 24px;
  flex-shrink: 0;
}

.file-icon {
  display: flex;
  color: var(--fluent-text-secondary);
}

.file-icon--folder {
  color: #d5aa42;
}

.file-icon--image {
  color: #6cac92;
}

.file-icon--archive {
  color: #a58bd2;
}

[data-theme="light"] .file-icon--folder {
  color: #96722b;
}

[data-theme="light"] .file-icon--image {
  color: #32775e;
}

[data-theme="light"] .file-icon--archive {
  color: #8061ab;
}

.type-cell,
.size-cell {
  color: var(--fluent-text-secondary);
}

.size-cell {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.actions-cell {
  text-align: center;
}

.row-actions {
  color: var(--fluent-text-secondary);
}

.file-row:hover .row-actions,
.file-row.selected .row-actions {
  color: var(--fluent-text-primary);
}

@media (max-width: 640px) {

  .type-column,
  .type-cell {
    display: none;
  }

  .size-column {
    width: 96px;
  }

  .actions-column {
    width: 44px;
  }

  .file-table th,
  .file-table td {
    padding-left: 8px;
    padding-right: 8px;
  }

  .file-table th:first-child,
  .file-table td:first-child {
    padding-left: 12px;
  }
}
</style>

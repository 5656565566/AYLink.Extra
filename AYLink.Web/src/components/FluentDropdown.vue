<template>
  <div
    ref="rootElement"
    class="fluent-dropdown"
    :class="{ 'is-open': isOpen }"
    :style="{ width }">
    <button
      class="fluent-dropdown__trigger"
      type="button"
      :aria-expanded="isOpen"
      @click="toggleMenu"
      @keydown="onTriggerKeydown">
      <span>{{ selectedOption?.label || placeholder }}</span>
      <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M4.5 6.25L8 9.75L11.5 6.25" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </button>

    <div v-if="isOpen" class="fluent-dropdown__menu" @click.stop>
      <div v-if="searchable" class="fluent-dropdown__search">
        <input
          ref="searchInput"
          v-model="keyword"
          type="search"
          :placeholder="searchPlaceholder" />
      </div>
      <div class="fluent-dropdown__list">
        <button
          v-for="option in filteredOptions"
          :key="String(option.value)"
          class="fluent-dropdown__option"
          :class="{ selected: option.value === modelValue }"
          type="button"
          :disabled="option.disabled"
          @click="selectOption(option)">
          {{ option.label }}
        </button>
        <div v-if="filteredOptions.length === 0" class="fluent-dropdown__empty">
          {{ emptyText }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, type PropType, ref, watch } from 'vue';
import type { DropdownValue, DropdownOption } from './FluentDropdown';

defineOptions({ name: 'FluentDropdown' });
const props = defineProps({
  modelValue: {
    type: [String, Number],
    default: ''
  },
  options: {
    type: Array as PropType<DropdownOption[]>,
    default: () => []
  },
  placeholder: {
    type: String,
    default: ''
  },
  searchable: {
    type: Boolean,
    default: false
  },
  searchPlaceholder: {
    type: String,
    default: ''
  },
  emptyText: {
    type: String,
    default: ''
  },
  width: {
    type: String,
    default: '140px'
  }
});
const emit = defineEmits({
  'update:modelValue': (_value: DropdownValue) => true,
  open: () => true,
  close: () => true
});

const isOpen = ref(false);
const keyword = ref('');
const rootElement = ref<HTMLElement | null>(null);
const searchInput = ref<HTMLInputElement | null>(null);

const selectedOption = computed(() => props.options.find((option) => option.value === props.modelValue) ?? null);
const filteredOptions = computed(() => {
  const normalizedKeyword = keyword.value.trim().toLowerCase();
  if (!props.searchable || !normalizedKeyword) {
    return props.options;
  }

  return props.options.filter((option) => option.label.toLowerCase().includes(normalizedKeyword));
});

const openMenu = async () => {
  if (isOpen.value) {
    return;
  }

  isOpen.value = true;
  emit('open');
  if (props.searchable) {
    await nextTick();
    searchInput.value?.focus();
  }
};

const closeMenu = () => {
  if (!isOpen.value) {
    return;
  }

  isOpen.value = false;
  keyword.value = '';
  emit('close');
};

const toggleMenu = () => {
  if (isOpen.value) {
    closeMenu();
    return;
  }

  void openMenu();
};

const selectOption = (option: DropdownOption) => {
  if (option.disabled) {
    return;
  }

  emit('update:modelValue', option.value);
  closeMenu();
};

const onDocumentPointerDown = (event: PointerEvent) => {
  const target = event.target as Node | null;
  if (!target || rootElement.value?.contains(target)) {
    return;
  }

  closeMenu();
};

const onTriggerKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    toggleMenu();
  } else if (event.key === 'Escape') {
    closeMenu();
  }
};

watch(() => props.modelValue, () => {
  keyword.value = '';
});

onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointerDown);
});

onUnmounted(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown);
});
</script>

<style scoped>
.fluent-dropdown {
  position: relative;
  display: inline-flex;
  min-width: 0;
  --fluent-dropdown-trigger-active: var(--fluent-control-fill-tertiary);
}

:root[data-theme="light"] .fluent-dropdown {
  --fluent-dropdown-trigger-active: rgba(0, 0, 0, 0.08);
}

.fluent-dropdown__trigger {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  height: 32px;
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 4px;
  padding: 0 10px;
  background: var(--fluent-control-fill-default);
  color: var(--fluent-text-primary);
  font-size: 14px;
  text-align: left;
  cursor: pointer;
  transition: background 0.12s ease, border-color 0.12s ease;
}

.fluent-dropdown__trigger:hover {
  background: var(--fluent-control-fill-secondary);
}

.fluent-dropdown.is-open .fluent-dropdown__trigger {
  background: var(--fluent-control-fill-secondary);
}

.fluent-dropdown__trigger:active {
  background: var(--fluent-dropdown-trigger-active);
  border-color: var(--fluent-stroke-secondary);
  transform: none;
}

.fluent-dropdown__trigger span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fluent-dropdown__trigger svg {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
  color: var(--fluent-text-secondary);
}

.fluent-dropdown__menu {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  z-index: 1000;
  width: 100%;
  min-width: 140px;
  overflow: hidden;
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 6px;
  background: var(--fluent-bg-layer);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.34);
}

.fluent-dropdown__search {
  padding: 8px;
  border-bottom: 1px solid var(--fluent-stroke-default);
}

.fluent-dropdown__search input {
  width: 100%;
  height: 30px;
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 4px;
  padding: 0 8px;
  background: var(--fluent-control-fill-default);
  color: var(--fluent-text-primary);
  outline: none;
}

.fluent-dropdown__search input:focus {
  border-color: var(--fluent-accent-default);
  background: var(--fluent-control-fill-default);
}

.fluent-dropdown__list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 240px;
  overflow-y: auto;
  padding: 4px;
}

.fluent-dropdown__option {
  position: relative;
  width: 100%;
  min-height: 34px;
  border: 0;
  border-radius: 4px;
  padding: 0 10px 0 14px;
  background: transparent;
  color: var(--fluent-text-primary);
  font-size: 14px;
  text-align: left;
  cursor: pointer;
}

.fluent-dropdown__option:hover:not(:disabled),
.fluent-dropdown__option.selected {
  background: var(--fluent-control-fill-secondary);
}

.fluent-dropdown__option.selected::before {
  content: "";
  position: absolute;
  top: 8px;
  bottom: 8px;
  left: 4px;
  width: 3px;
  border-radius: 999px;
  background: var(--fluent-accent-default);
}

.fluent-dropdown__option:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.fluent-dropdown__empty {
  padding: 14px 10px;
  color: var(--fluent-text-secondary);
  font-size: 13px;
  text-align: center;
}
</style>

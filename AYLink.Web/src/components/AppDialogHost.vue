<template>
  <DialogOverlay
    v-if="currentDialog"
    class="app-dialog-backdrop"
    @click.self="handleBackdropClick"
    @keydown="handleKeydown"
    tabindex="-1"
  >
    <div class="app-dialog">
      <div class="app-dialog__header">
        <div class="app-dialog__title">{{ currentDialog.title }}</div>
      </div>
      <div class="app-dialog__content">
        <div class="app-dialog__message">{{ currentDialog.message }}</div>
        <input
          v-if="currentDialog.kind === 'prompt'"
          ref="inputElement"
          v-model="inputValue"
          type="text"
          class="app-dialog__input"
          :placeholder="currentDialog.placeholder || ''"
          @keyup.enter="confirmDialog"
        />
      </div>
      <div class="app-dialog__footer">
        <button
          v-if="currentDialog.kind !== 'alert'"
          ref="cancelButton"
          class="transparent"
          type="button"
          @keydown.enter.stop
          @click="cancelDialog"
        >
          {{ currentDialog.cancelText || t('Common.Cancel', '取消') }}
        </button>
        <button class="primary" type="button" @click="confirmDialog">
          {{ currentDialog.confirmText || t('Common.Confirm', '确定') }}
        </button>
      </div>
    </div>
  </DialogOverlay>
</template>

<script setup lang="ts">
import DialogOverlay from './DialogOverlay.vue';
import { nextTick, ref, watch } from 'vue';
import { useI18n } from '../composables/useI18n';
import { useDialog } from '../services/dialog';

defineOptions({ name: 'AppDialogHost' });

const props = defineProps<{ focusCancel?: boolean }>();
const { t } = useI18n();
const { currentDialog, resolveDialog } = useDialog();
const inputValue = ref('');
const inputElement = ref<HTMLInputElement | null>(null);
const cancelButton = ref<HTMLButtonElement>();

const focusPromptInput = () => {
  void nextTick(() => {
    inputElement.value?.focus();
    inputElement.value?.select();
  });
};

watch(currentDialog, (dialog) => {
  if (dialog?.kind === 'prompt') {
    inputValue.value = dialog.value;
    focusPromptInput();
    return;
  }

  inputValue.value = '';
  if (dialog?.kind === 'confirm' && props.focusCancel) {
    void nextTick(() => cancelButton.value?.focus({ preventScroll: true }));
  }
});

const confirmDialog = () => {
  if (!currentDialog.value) {
    return;
  }

  if (currentDialog.value.kind === 'prompt') {
    resolveDialog(inputValue.value);
    return;
  }

  if (currentDialog.value.kind === 'confirm') {
    resolveDialog(true);
    return;
  }

  resolveDialog(undefined);
};

const cancelDialog = () => {
  if (!currentDialog.value) {
    return;
  }

  resolveDialog(currentDialog.value.kind === 'prompt' ? null : false);
};

const handleBackdropClick = () => {
  if (currentDialog.value?.kind === 'alert') {
    return;
  }

  cancelDialog();
};

const handleKeydown = (event: KeyboardEvent) => {
  if (!currentDialog.value) {
    return;
  }

  if (event.key === 'Escape' && currentDialog.value.kind !== 'alert') {
    event.preventDefault();
    cancelDialog();
    return;
  }

  if (event.key === 'Enter' && currentDialog.value.kind !== 'alert') {
    event.preventDefault();
    confirmDialog();
  }
};
</script>

<style scoped>
.app-dialog-backdrop {
  z-index: 10000;
  padding: 24px;
  background: var(--fluent-overlay-strong);
}

.app-dialog {
  width: min(100%, 420px);
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 20px;
  border-radius: 10px;
  background: var(--fluent-bg-layer, #202020);
  border: 1px solid var(--fluent-stroke-default, rgba(255, 255, 255, 0.08));
  box-shadow: 0 24px 48px rgba(0, 0, 0, 0.35);
}

.app-dialog__header {
  display: flex;
  align-items: center;
}

.app-dialog__title {
  font-size: 18px;
  font-weight: 600;
  color: var(--fluent-text-primary, #ffffff);
}

.app-dialog__content {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.app-dialog__message {
  white-space: pre-line;
  line-height: 1.5;
  color: var(--fluent-text-secondary, rgba(255, 255, 255, 0.78));
}

.app-dialog__input {
  width: 100%;
}

.app-dialog__footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>

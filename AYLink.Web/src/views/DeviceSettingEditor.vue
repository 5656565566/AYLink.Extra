<template>
  <div class="editor" :class="{ encoder }" :data-field="field">
    <select v-if="quick && draft === null" ref="select" :value="current" :title="label(current)"
      :aria-label="title" @change="choose">
      <option value="">{{ label('') }}</option>
      <option v-for="item in options" :key="item" :value="item">{{ label(item) }}</option>
      <option data-manual>{{ encoder ? t('DeviceSettings.Manual', '手动输入…') : t('DeviceSettings.Custom', '自定义…') }}</option>
    </select>
    <template v-else>
      <div class="entry">
        <input ref="input" :value="draft ?? current" :aria-label="title" :aria-invalid="invalid"
          :inputmode="numeric ? 'decimal' : 'text'" :class="{ measured: numeric }"
          :placeholder="quick ? t('DeviceSettings.EnterSave', '按 Enter 保存') : ''" enterkeyhint="done"
          @input="edit" @keydown="onKey" />
        <span v-if="numeric">{{ unit }}</span>
      </div>
      <div v-if="invalid" role="alert">{{ t('DeviceSettings.InvalidValue', '请检查输入格式和数值范围') }}</div>
      <div v-if="!quick && draft !== null && draft !== current" class="buttons">
        <button class="primary" @click="apply">{{ t('Common.Apply', '应用') }}</button>
        <button @click="cancel">{{ t('Common.Cancel', '取消') }}</button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { useI18n } from '../composables/useI18n';
import { displayValue, numericField, parseField, type EditorField } from './deviceSettingFields';

const props = defineProps<{
  field: EditorField;
  value: string | number | null;
  title: string;
  encoders?: string[];
}>();
const emit = defineEmits<{ change: [field: EditorField, value: string | number | null] }>();
const { t } = useI18n();
const select = ref<HTMLSelectElement>();
const input = ref<HTMLInputElement>();
const draft = ref<string | null>(null);
const invalid = ref(false);
const numeric = computed(() => numericField(props.field));
const encoder = computed(() => props.encoders !== undefined);
const quick = computed(() => encoder.value || !!numeric.value);
const current = computed(() => displayValue(props.field, props.value));
const unit = computed(() => props.field === 'ScreenOffTimeout' ? t('DeviceSettings.Seconds', '秒') : numeric.value?.unit);
const options = computed(() => {
  const values = props.encoders ?? numeric.value?.presets.map(String) ?? [];
  return current.value && !values.includes(current.value) ? [...values, current.value] : values;
});

function label(value: string) {
  if (!value) return props.field === 'ScreenOffTimeout' ? t('DeviceSettings.Disabled', '关闭') : t('DeviceSettings.Auto', '自动');
  return unit.value ? `${value} ${unit.value}` : value;
}

function choose() {
  const control = select.value;
  if (!control) return;
  if (control.selectedOptions[0]?.hasAttribute('data-manual')) {
    draft.value = current.value;
    void nextTick(() => {
      input.value?.focus();
      input.value?.select();
    });
    return;
  }

  const value = parseField(props.field, control.value);
  if (value !== undefined) emit('change', props.field, value);
}

function edit() {
  draft.value = input.value?.value ?? '';
  invalid.value = false;
}

function cancel() {
  draft.value = null;
  invalid.value = false;
  void nextTick(() => select.value?.focus());
}

function apply() {
  if (draft.value === null) return;
  const text = draft.value.trim();
  const value = parseField(props.field, text);
  if (value === undefined || (quick.value && !text)) {
    invalid.value = true;
    return;
  }
  if (value !== props.value) emit('change', props.field, value);
  cancel();
}

function onKey(event: KeyboardEvent) {
  if (event.isComposing) return;
  if (event.key === 'Enter') apply();
  if (event.key === 'Escape') cancel();
}
</script>

<style scoped>
.editor { width: 180px; max-width: 100%; }
.encoder { width: 220px; }
.entry { position: relative; }
.entry input.measured, .entry span {
  font-size: 14px;
  line-height: 20px;
}
.entry span {
  position: absolute;
  right: 12px;
  inset-block: 0;
  display: flex;
  align-items: center;
  color: var(--fluent-text-secondary);
  pointer-events: none;
}
select, input {
  width: 100%;
  height: 32px;
  padding: 4px 12px;
  font: inherit;
  font-size: 14px;
  text-overflow: ellipsis;
  color: var(--fluent-text-primary);
  background-color: var(--fluent-control-fill-secondary);
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 4px;
}
select { padding-right: 32px; }
input.measured { padding-right: 58px; }
input:focus { outline: none; border-bottom: 2px solid var(--fluent-accent-default); }
input.measured:focus {
  border-bottom-width: 1px;
  box-shadow: inset 0 -1px var(--fluent-accent-default);
}
.buttons { display: flex; justify-content: flex-end; gap: 6px; margin-top: 6px; }
[role="alert"] { margin-top: 4px; font-size: 12px; color: var(--fluent-system-critical, #c42b1c); }
</style>

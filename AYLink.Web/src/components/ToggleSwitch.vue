<template>
  <label class="toggle-switch" :class="{ active: modelValue, 'toggle-switch--compact': compact }">
    <input
      v-bind="$attrs"
      class="toggle-switch__input"
      type="checkbox"
      :checked="modelValue"
      :disabled="disabled"
      @change="onChange"
    />
    <span class="toggle-switch__slider"></span>
  </label>
</template>

<script setup lang="ts">
defineOptions({ inheritAttrs: false });

defineProps<{
  modelValue: boolean;
  disabled?: boolean;
  compact?: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>();

function onChange(event: Event) {
  emit('update:modelValue', (event.target as HTMLInputElement).checked);
}
</script>

<style scoped>
.toggle-switch {
  position: relative;
  display: inline-flex;
  width: 46px;
  height: 26px;
  cursor: pointer;
}

.toggle-switch__input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.toggle-switch__slider {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 999px;
  background-color: var(--fluent-control-fill-secondary, rgba(255, 255, 255, 0.08));
  border: 1px solid var(--fluent-stroke-default, rgba(255, 255, 255, 0.08));
  transition: all 0.2s ease;
}

.toggle-switch__slider::after {
  content: '';
  position: absolute;
  top: 3px;
  left: 4px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background-color: var(--fluent-text-secondary);
  transition: all 0.2s ease;
}

.toggle-switch.active .toggle-switch__slider {
  background-color: var(--fluent-accent-default);
  border-color: var(--fluent-accent-default);
}

.toggle-switch.active .toggle-switch__slider::after {
  left: 22px;
  background-color: var(--fluent-switch-thumb-active);
}

.toggle-switch--compact {
  width: 40px;
  height: 20px;
}

.toggle-switch--compact .toggle-switch__slider {
  border-radius: 10px;
}

.toggle-switch--compact .toggle-switch__slider::after {
  width: 12px;
  height: 12px;
  top: 3px;
  left: 4px;
}

.toggle-switch--compact.active .toggle-switch__slider::after {
  left: 22px;
}
</style>

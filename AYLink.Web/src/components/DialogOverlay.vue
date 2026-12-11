<template>
  <div class="dialog-overlay-shell">
    <slot></slot>
  </div>
</template>

<style scoped>
.dialog-overlay-shell {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--fluent-overlay-default);
}
</style>

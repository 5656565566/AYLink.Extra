import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent } from 'vue';
import DialogOverlay from './DialogOverlay.vue';

describe('DialogOverlay', () => {
  it('preserves backdrop-only close handling and forwards attributes', async () => {
    const close = vi.fn();
    const Host = defineComponent({
      components: { DialogOverlay },
      setup: () => ({ close }),
      template: '<DialogOverlay class="custom-overlay" tabindex="-1" @click.self="close"><button>Content</button></DialogOverlay>'
    });
    const wrapper = mount(Host);
    expect(wrapper.get('.custom-overlay').attributes('tabindex')).toBe('-1');
    await wrapper.get('button').trigger('click');
    expect(close).not.toHaveBeenCalled();
    await wrapper.get('.custom-overlay').trigger('click');
    expect(close).toHaveBeenCalledOnce();
    wrapper.unmount();
  });
});

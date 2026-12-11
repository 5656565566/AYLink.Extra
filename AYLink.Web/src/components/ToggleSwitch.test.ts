import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ToggleSwitch from './ToggleSwitch.vue';

describe('ToggleSwitch', () => {
  it('forwards input attributes and emits a boolean without changing the controlled value', async () => {
    const wrapper = mount(ToggleSwitch, {
      props: { modelValue: false },
      attrs: { 'aria-label': 'Background mute' }
    });
    const input = wrapper.get<HTMLInputElement>('input');
    expect(input.attributes('aria-label')).toBe('Background mute');
    await input.setValue(true);
    expect(wrapper.emitted('update:modelValue')).toEqual([[true]]);
    expect(wrapper.classes()).not.toContain('active');
    await wrapper.setProps({ modelValue: true });
    expect(wrapper.classes()).toContain('active');
    wrapper.unmount();
  });

  it('preserves the disabled native checkbox', () => {
    const wrapper = mount(ToggleSwitch, { props: { modelValue: true, disabled: true } });
    expect(wrapper.get<HTMLInputElement>('input').element.disabled).toBe(true);
    expect(wrapper.get<HTMLInputElement>('input').element.checked).toBe(true);
    wrapper.unmount();
  });

  it('supports the compact device setting appearance with the same boolean event', async () => {
    const wrapper = mount(ToggleSwitch, { props: { modelValue: true, compact: true } });
    expect(wrapper.classes()).toContain('toggle-switch--compact');
    await wrapper.get('input').setValue(false);
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]]);
    wrapper.unmount();
  });
});

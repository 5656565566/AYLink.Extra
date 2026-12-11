import { defineComponent, ref } from 'vue';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import FileEntryTable from './FileEntryTable.vue';
import type { FileEntry } from '../../../types/files';

vi.mock('../../../composables/useI18n', () => ({ useI18n: () => ({ t: (_key: string, fallback: string) => fallback }) }));

describe('FileEntryTable', () => {
  it('keeps sorting in its owner across remounts and does not mutate the supplied entries', async () => {
    const entries: FileEntry[] = [
      { Name: 'large.txt', Size: 100, IsDirectory: false },
      { Name: 'folder', Size: 0, IsDirectory: true },
      { Name: 'small.txt', Size: 1, IsDirectory: false }
    ];
    const visible = ref(true);
    const wrapper = mount(defineComponent({
      components: { FileEntryTable },
      setup: () => ({ entries, visible, field: ref('name'), direction: ref('ascending') }),
      template: '<FileEntryTable v-if="visible" :entries="entries" :selected-entry="null" :loading="false" :menu-entry-name="null" v-model:sort-field="field" v-model:sort-direction="direction" />'
    }));
    const names = () => wrapper.findAll('.file-name__text').map((node) => node.text());
    await wrapper.get('.sort-size').trigger('click');
    expect(names()).toEqual(['folder', 'small.txt', 'large.txt']);
    await wrapper.get('.sort-size').trigger('click');
    expect(names()).toEqual(['folder', 'large.txt', 'small.txt']);
    visible.value = false;
    await wrapper.vm.$nextTick();
    visible.value = true;
    await wrapper.vm.$nextTick();
    expect(names()).toEqual(['folder', 'large.txt', 'small.txt']);
    expect(entries.map((entry) => entry.Name)).toEqual(['large.txt', 'folder', 'small.txt']);
    wrapper.unmount();
  });
});

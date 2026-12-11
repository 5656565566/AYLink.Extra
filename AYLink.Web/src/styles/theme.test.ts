/// <reference types="node" />
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from '@vue/compiler-sfc';
import { parse as parseCss } from 'postcss';
import { describe, expect, it } from 'vitest';
import { useTheme } from '../services/theme';

const sourceRoot = resolve(process.cwd(), 'src');
const read = (path: string) => readFileSync(resolve(sourceRoot, path), 'utf8');

function variables(path: string) {
  const result = new Map<string, string>();
  // Only collect the root theme, not the conditional background-image overrides.
  const root = parseCss(read(path));
  const rule = root.nodes.find((node) => node.type === 'rule');
  rule!.walkDecls((declaration) => {
    if (declaration.prop.startsWith('--')) result.set(declaration.prop, declaration.value);
  });
  return result;
}

describe('theme contract', () => {
  it('provides matching semantic tokens for both themes', () => {
    const dark = variables('styles/themes/dark.css');
    const light = variables('styles/themes/light.css');
    expect([...dark.keys()].sort()).toEqual([...light.keys()].sort());
    expect(dark.get('--fluent-status-danger')).not.toBe(light.get('--fluent-status-danger'));
    expect(dark.get('--fluent-select-arrow')).toContain("stroke='white'");
    expect(light.get('--fluent-select-arrow')).toContain("stroke='black'");
  });

  it('defines every CSS variable used without a fallback', () => {
    const definitions = new Set<string>();
    const references = new Set<string>();
    const paths = readdirSync(sourceRoot, { recursive: true }).map(String).filter((path) => /\.(vue|css)$/.test(path));
    for (const path of paths) {
      const source = read(path);
      const styles = path.endsWith('.vue') ? parse(source).descriptor.styles.map((style) => style.content) : [source];
      for (const style of styles) {
        parseCss(style).walkDecls((declaration) => {
          if (declaration.prop.startsWith('--')) definitions.add(declaration.prop);
          for (const match of declaration.value.matchAll(/var\((--[\w-]+)\)/g)) references.add(match[1]!);
        });
      }
    }
    expect([...references].filter((name) => !definitions.has(name))).toEqual([]);
  });

  it('updates accent tokens and their readable foreground together', () => {
    const theme = useTheme();
    const originalMode = theme.themeMode.value;
    const originalAccent = theme.accentColor.value;
    try {
      theme.setThemeMode('light');
      expect(document.documentElement.dataset.theme).toBe('light');
      theme.setAccentColor('#ffffff');
      expect(document.documentElement.style.getPropertyValue('--fluent-text-on-accent')).toBe('#000000');
      theme.setThemeMode('dark');
      expect(document.documentElement.dataset.theme).toBe('dark');
      theme.setAccentColor('#000000');
      expect(document.documentElement.style.getPropertyValue('--fluent-text-on-accent')).toBe('#FFFFFF');
      expect(document.documentElement.style.getPropertyValue('--fluent-accent-default')).toBe('#000000');
    } finally {
      theme.setThemeMode(originalMode);
      theme.setAccentColor(originalAccent);
    }
  });
});

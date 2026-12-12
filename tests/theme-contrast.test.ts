import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function colorLuminance(hex: string): number {
  const [red, green, blue] = hex.match(/[a-f\d]{2}/gi)!.map((channel) => {
    const value = Number.parseInt(channel, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(first: string, second: string): number {
  const firstLuminance = colorLuminance(first);
  const secondLuminance = colorLuminance(second);
  return (Math.max(firstLuminance, secondLuminance) + 0.05)
    / (Math.min(firstLuminance, secondLuminance) + 0.05);
}

function parseVariables(block: string): Record<string, string> {
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[\da-f]{6})\s*;/gi)]
    .map(([, name, value]) => [name, value]));
}

describe('theme contrast tokens', () => {
  it('keeps quiet text at WCAG AA contrast across theme surfaces', async () => {
    const stylesheet = await readFile(join(process.cwd(), 'app/globals.css'), 'utf8');
    const darkBlock = stylesheet.match(/:root\s*\{([\s\S]*?)\n\}/)?.[1];
    const lightBlock = stylesheet.match(/:root\[data-theme='light'\]\s*\{([\s\S]*?)\n\}/)?.[1];

    expect(darkBlock).toBeDefined();
    expect(lightBlock).toBeDefined();

    for (const [theme, block] of [['dark', darkBlock!], ['light', lightBlock!]] as const) {
      const variables = parseVariables(block);
      const foreground = variables.quiet;
      const surfaces = ['bg', 'bg-raised', 'panel', 'panel-strong', 'accent-wash'];

      for (const surface of surfaces) {
        const ratio = contrastRatio(foreground, variables[surface]);
        expect(ratio, `${theme} --quiet on --${surface}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

import {pathToFileURL} from 'node:url';
import {colorChannels, modes, readTokens, variableMap} from './theme-tokens.mjs';

const threshold = 4.5;
const bodyText = new Set(['primary', 'secondary', 'brand', 'link'].map(key => '--td-text-color-' + key));
const buttonSurfaces = new Set(['--td-brand-color', '--td-brand-color-hover', '--td-brand-color-active']);

function luminance(rgb) {
  const [red, green, blue] = rgb.map(channel => {
    const encoded = channel / 255;
    return encoded <= 0.04045 ? encoded / 12.92 : ((encoded + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrastRatio(foreground, background) {
  const front = colorChannels(foreground);
  const back = colorChannels(background);
  if (back.alpha !== 1) throw new Error('Contrast backgrounds must be opaque');
  const effective = front.rgb.map((channel, index) => front.alpha * channel + (1 - front.alpha) * back.rgb[index]);
  const [lower, higher] = [luminance(effective), luminance(back.rgb)].sort((a, b) => a - b);
  return (higher + 0.05) / (lower + 0.05);
}

export function contrastMatrix(source) {
  return modes.flatMap(mode => {
    const variables = [...variableMap(source, mode)];
    const text = variables.filter(([name]) => name.startsWith('--td-text-color-'));
    const surfaces = variables.filter(([name]) => name.startsWith('--td-bg-color-') || buttonSurfaces.has(name));
    return text.flatMap(([foreground, textToken]) => surfaces.map(([background, surface]) => {
      const ratio = contrastRatio(textToken.value, surface.value);
      const required = (bodyText.has(foreground) && background.startsWith('--td-bg-color-')) ||
        (foreground === '--td-text-color-anti' && buttonSurfaces.has(background));
      return {mode, foreground, background, ratio, required};
    }));
  });
}

export function failedContrast(rows) {
  return rows.filter(row => row.required && row.ratio < threshold);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const rows = contrastMatrix(readTokens());
  const required = rows.filter(row => row.required);
  const failed = failedContrast(rows);
  for (const {mode, foreground, background, ratio, required: gated} of rows) {
    const status = !gated ? 'INFO' : ratio >= threshold ? 'PASS' : 'FAIL';
    console.log(`${status} ${mode} ${foreground} × ${background} ${ratio.toFixed(3)}:1`);
  }
  console.log(`matrix=${rows.length} body_and_buttons=${required.length} min=${Math.min(...required.map(row => row.ratio)).toFixed(3)}:1 threshold=${threshold} failures=${failed.length}`);
  if (failed.length) process.exitCode = 1;
}

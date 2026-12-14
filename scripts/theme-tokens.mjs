import {readFileSync} from 'node:fs';

export const modes = ['light', 'dark'];
export const tokenSource = new URL('../src/theme/tokens.json', import.meta.url);
export const readTokens = () => JSON.parse(readFileSync(tokenSource, 'utf8'));

function resolveToken(source, name, trail = []) {
  if (trail.includes(name)) throw new Error('Circular token alias: ' + [...trail, name].join(' → '));
  let node = source;
  let type;
  for (const part of name.split('.')) {
    node = node?.[part];
    type = node?.$type ?? type;
  }
  if (!node || !Object.hasOwn(node, '$value')) throw new Error('Missing token: ' + name);
  const value = node.$value;
  const match = typeof value === 'string' && value.match(/^\{([^{}]+)\}$/);
  if (!match) return {type, value};
  return resolveToken(source, match[1], [...trail, name]);
}

export function colorChannels(value) {
  if (value.colorSpace !== 'srgb' || value.components?.length !== 3 ||
      ![...value.components, value.alpha ?? 1].every(x => Number.isFinite(x) && x >= 0 && x <= 1)) {
    throw new Error('Expected three normalized sRGB channels and alpha between 0 and 1');
  }
  return {rgb: value.components.map(channel => Math.round(channel * 255)), alpha: value.alpha ?? 1};
}

function cssColor(value) {
  const {rgb, alpha} = colorChannels(value);
  if (alpha === 1) return '#' + rgb.map(channel => channel.toString(16).padStart(2, '0')).join('');
  return `rgba(${rgb.join(', ')}, ${alpha})`;
}

function length({value, unit}) {
  if (!Number.isFinite(value) || !['px', 'rem'].includes(unit)) throw new Error('Invalid token dimension');
  return `${value}${unit}`;
}

function serialize({type, value}) {
  switch (type) {
    case 'color': return cssColor(value);
    case 'dimension': return length(value);
    case 'fontFamily': return value.map(family => JSON.stringify(family)).join(', ');
    case 'shadow': return value.map(layer => [layer.offsetX, layer.offsetY, layer.blur, layer.spread]
      .map(length).concat(cssColor(layer.color)).join(' ')).join(', ');
    default: throw new Error('Unsupported token type: ' + type);
  }
}

export function variableMap(source, mode) {
  const result = new Map();
  const add = (css, token) => result.set(`--td-${css}`, resolveToken(source, token));
  const group = (prefix, scope) => {
    const records = scope.split('.').reduce((parent, name) => parent[name], source);
    for (const name of Object.keys(records).filter(key => !key.startsWith('$'))) {
      add(prefix + name, scope + '.' + name);
    }
  };
  for (let grade = 1; grade <= 10; grade++) add('brand-color-' + grade, `${mode}.brand.${grade}`);
  for (let grade = 1; grade <= 14; grade++) add('gray-color-' + grade, `${mode}.neutral.${grade}`);
  for (const kind of ['success', 'warning', 'error', 'info']) add(kind + '-color', `${mode}.semantic.${kind}`);
  add('brand-color', `${mode}.button.default`);
  for (const state of ['hover', 'active', 'focus', 'disabled', 'light', 'light-hover']) {
    add('brand-color-' + state, `${mode}.button.${state}`);
  }
  group('bg-color-', mode + '.background');
  group('text-color-', mode + '.text');
  for (const role of ['primary', 'secondary', 'brand', 'link', 'anti']) {
    if (!result.has('--td-text-color-' + role)) throw new Error(`Missing token: ${mode}.text.${role}`);
  }
  for (const role of ['page', 'container', 'container-hover', 'container-active', 'secondarycontainer',
    'component', 'component-hover', 'component-active', 'component-disabled']) {
    if (!result.has('--td-bg-color-' + role)) throw new Error(`Missing token: ${mode}.background.${role}`);
  }
  group('shadow-', mode + '.shadow');
  add('font-family', 'common.font');
  add('font-family-medium', 'common.font-medium');
  group('font-size-', 'common.font-size');
  group('line-height-', 'common.line-height');
  group('radius-', 'common.radius');
  group('size-', 'common.spacing');
  return result;
}

export function cssValues(source, mode) {
  return Object.fromEntries(Array.from(variableMap(source, mode), ([name, token]) => [name, serialize(token)]));
}

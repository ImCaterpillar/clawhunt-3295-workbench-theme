import {expect,it} from 'vitest';
import {contrastMatrix,contrastRatio,failedContrast} from '../scripts/contrast.mjs';
import {cssValues,readTokens} from '../scripts/theme-tokens.mjs';

const white={colorSpace:'srgb',components:[1,1,1]};
const black={colorSpace:'srgb',components:[0,0,0]};

it('checks the full exported matrix with a real failing body mutation',()=>{
  const tokens=readTokens();
  const rows=contrastMatrix(tokens);
  expect(rows).toHaveLength(192);
  expect(rows.filter(row=>row.required)).toHaveLength(78);
  expect(failedContrast(rows)).toEqual([]);
  tokens.light.text.primary.$value=white;
  expect(failedContrast(contrastMatrix(tokens)).some(row=>row.background==='--td-bg-color-container')).toBe(true);
  expect(contrastRatio(white,black)).toBe(21);
  expect(contrastRatio({...black,alpha:0},white)).toBe(1);
});

it('rejects an unreadable active surface and a missing text role', () => {
  const tokens = readTokens();
  tokens.dark.background['component-active'].$value = white;
  const failures = failedContrast(contrastMatrix(tokens));
  expect(failures).toHaveLength(4);
  expect(failures.every(row => row.background === '--td-bg-color-component-active')).toBe(true);
  delete tokens.light.text.secondary;
  expect(() => contrastMatrix(tokens)).toThrow('Missing token: light.text.secondary');
});

it('maps every brand and neutral level and propagates one real brand source change',()=>{
  const tokens=readTokens();
  for(const mode of ['light','dark']){
    const values=cssValues(tokens,mode);
    expect(Object.keys(values).filter(key=>/^--td-brand-color-\d+$/.test(key))).toHaveLength(10);
    expect(Object.keys(values).filter(key=>/^--td-gray-color-\d+$/.test(key))).toHaveLength(14);
    expect(values['--td-radius-default']).toBe('3px');
  }
  expect(cssValues(tokens,'light')['--td-brand-color']).toBe(cssValues(tokens,'light')['--td-brand-color-7']);
  tokens.light.brand['7'].$value={colorSpace:'srgb',components:[7/255,93/255,85/255]};
  expect(cssValues(tokens,'light')['--td-brand-color']).toBe('#075d55');
});

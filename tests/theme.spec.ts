import {expect,test} from '@playwright/test';
import type {Page} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {themeValues} from '../src/theme/theme-values';

const output=resolve(process.env.THEME_PROOF_DIR ?? 'evidence');
const snapshot=(page:Page,name:string)=>page.screenshot({path:resolve(output,name+'.png'),animations:'disabled',caret:'hide'});
const pageColor=(page:Page)=>page.evaluate(()=>({
  token:getComputedStyle(document.documentElement).getPropertyValue('--td-bg-color-page').trim(),
  computed:getComputedStyle(document.body).backgroundColor,
}));

test('设置页切换实际页面颜色，跟随系统并在刷新后恢复',async({page})=>{
  await mkdir(output,{recursive:true});
  await page.emulateMedia({colorScheme:'light'});
  await page.goto('/settings/appearance');
  const html=page.locator('html');
  await expect(html).toHaveAttribute('theme-mode','light');
  const light=await pageColor(page);
  expect(light).toEqual({token:'#eeeeee',computed:'rgb(238, 238, 238)'});
  await page.getByRole('radio',{name:'深色',exact:true}).check();
  await expect(html).toHaveAttribute('theme-mode','dark');
  const dark=await pageColor(page);
  expect(dark).toEqual({token:'#181818',computed:'rgb(24, 24, 24)'});
  await snapshot(page,'02-dark');
  await page.reload();
  await expect(page.getByRole('radio',{name:'深色',exact:true})).toBeChecked();
  await expect(html).toHaveAttribute('theme-mode','dark');
  await page.getByRole('radio',{name:'跟随系统',exact:true}).check();
  await expect(html).toHaveAttribute('theme-mode','light');
  await page.emulateMedia({colorScheme:'dark'});
  await expect(html).toHaveAttribute('theme-mode','dark');
  await expect.poll(()=>pageColor(page)).toEqual(dark);
  await page.emulateMedia({colorScheme:'light'});
  await expect(html).toHaveAttribute('theme-mode','light');
  await expect.poll(()=>pageColor(page)).toEqual(light);
  const result={light,dark,persistedExplicitMode:true,systemTransitions:['light','dark','light'],
    preference:await page.evaluate(()=>localStorage.getItem('workbench.theme-mode'))};
  expect(result.preference).toBe('system');
  await writeFile(resolve(output,'mode-readback.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result));
});

test('构建后从实际 TDesign 主按钮读回品牌色',async({page})=>{
  await mkdir(output,{recursive:true});
  await page.emulateMedia({colorScheme:'light'});
  await page.goto('/settings/appearance');
  const button=page.getByRole('button',{name:'返回工作台'});
  await expect(button).toHaveClass(/t-button--theme-primary/);
  const actual=await button.evaluate(element=>({
    css:getComputedStyle(document.documentElement).getPropertyValue('--td-brand-color').trim(),
    background:getComputedStyle(element).backgroundColor,
  }));
  const css = themeValues.light['--td-brand-color'];
  const channels = css.slice(1).match(/../g)!.map(value => parseInt(value, 16));
  expect(actual).toEqual({css, background: `rgb(${channels.join(', ')})`});
  if (process.env.THEME_CHANGED) expect(actual.css).toBe('#075d55');
  await snapshot(page,process.env.THEME_CHANGED?'03-brand-after':'01-brand-before');
  const filename = process.env.THEME_CHANGED ? 'brand-after-readback.json' : 'brand-readback.json';
  await writeFile(resolve(output,filename),JSON.stringify(actual,null,2)+'\n');
  console.log(JSON.stringify(actual));
});

test('明暗主题的主按钮依次使用默认、悬停和按下颜色', async ({page}) => {
  await page.goto('/settings/appearance');
  const button = page.getByRole('button', {name: '返回工作台'});
  for (const mode of ['light', 'dark'] as const) {
    await page.getByRole('radio', {name: mode === 'light' ? '浅色' : '深色'}).check();
    const colors = themeValues[mode];
    await expect(button).toHaveCSS('color', 'rgb(255, 255, 255)');
    for (const state of ['', '-hover', '-active'] as const) {
      if (state === '-hover') await button.hover();
      if (state === '-active') await page.mouse.down();
      const hex = colors[`--td-brand-color${state}`];
      const rgb = Array.from(Buffer.from(hex.slice(1), 'hex')).join(', ');
      await expect(button).toHaveCSS('background-color', `rgb(${rgb})`);
    }
    await page.mouse.move(1, 1);
    await page.mouse.up();
  }
});

test('存储被禁时仍可切换主题并在路由间保留选择', async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Storage unavailable', 'SecurityError'); },
    });
  });
  await page.emulateMedia({colorScheme: 'light'});
  await page.goto('/settings/appearance');
  await page.getByRole('radio', {name: '深色'}).check();
  await page.getByRole('button', {name: '返回工作台'}).click();
  await expect(page.locator('html')).toHaveAttribute('theme-mode', 'dark');
  await page.getByRole('link', {name: '外观设置'}).click();
  await expect(page.getByRole('radio', {name: '深色'})).toBeChecked();
});

test('同源双标签同步并在清除设置后恢复系统模式', async ({page, context}) => {
  const other = await context.newPage();
  await other.emulateMedia({colorScheme: 'light'});
  await Promise.all([page, other].map(tab => tab.goto('/settings/appearance')));
  await expect(other.getByRole('radio', {name: '跟随系统'})).toBeChecked();
  await page.getByRole('radio', {name: '深色'}).check();
  await expect(other.locator('html')).toHaveAttribute('theme-mode', 'dark');
  await page.evaluate(() => localStorage.removeItem('workbench.theme-mode'));
  await expect(other.getByRole('radio', {name: '跟随系统'})).toBeChecked();
  await expect(other.locator('html')).toHaveAttribute('theme-mode', 'light');
});

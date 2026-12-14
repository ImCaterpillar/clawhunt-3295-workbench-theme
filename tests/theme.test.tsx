/** @vitest-environment jsdom */
import {act,cleanup,renderHook} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {COLOR_SCHEME_QUERY,THEME_STORAGE_KEY,useThemeMode} from '../src/theme/useThemeMode';

let preference = false;
let query: EventTarget;

beforeEach(() => {
  localStorage.clear();
  preference = false;
  query = new EventTarget();
  Object.defineProperty(query,'matches',{get:()=>preference});
  vi.stubGlobal('matchMedia',vi.fn((which:string)=>{
    expect(which).toBe(COLOR_SCHEME_QUERY);
    return query;
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function systemDark(value:boolean) {
  act(() => {preference=value;query.dispatchEvent(new Event('change'));});
}

it('writes html and saves explicit settings across remounts', () => {
  const first=renderHook(useThemeMode);
  expect(document.documentElement.getAttribute('theme-mode')).toBe('light');
  act(()=>first.result.current.setMode('dark'));
  expect(document.documentElement.getAttribute('theme-mode')).toBe('dark');
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  first.unmount();
  expect(renderHook(useThemeMode).result.current.resolved).toBe('dark');
});

it('follows both system transitions and respects an explicit selection', () => {
  const {result}=renderHook(useThemeMode);
  expect(result.current.mode).toBe('system');
  systemDark(true);
  expect(result.current.resolved).toBe('dark');
  systemDark(false);
  expect(result.current.resolved).toBe('light');
  act(()=>result.current.setMode('dark'));
  expect(result.current.resolved).toBe('dark');
  act(()=>result.current.setMode('system'));
  expect(result.current.resolved).toBe('light');
});

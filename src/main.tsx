import {createRoot} from 'react-dom/client';
import {Link, Navigate, Route, Routes, BrowserRouter, useNavigate} from 'react-router-dom';
import Button from 'tdesign-react/es/button';
import 'tdesign-react/es/style/index.css';
import 'tdesign-react/es/button/style/index.css';
import './theme/theme-light.css';
import './theme/theme-dark.css';
import './styles.css';
import {themeValues} from './theme/theme-values';
import {useThemeMode} from './theme/useThemeMode';
import type {ThemeMode} from './theme/useThemeMode';

const options: {id: ThemeMode; label: string}[] = [
  {id:'light',label:'浅色'}, {id:'dark',label:'深色'}, {id:'system',label:'跟随系统'},
];

function Appearance() {
  const {mode, resolved, setMode} = useThemeMode();
  const navigate = useNavigate();
  const theme = themeValues[resolved];
  return <main>
    <h1>外观设置</h1>
    <section className="panel" aria-label="显示偏好">
      <fieldset>
        <legend>显示模式</legend>
        <div className="mode-options">
          {options.map(option => <label key={option.id}>
            <input name="theme-mode" type="radio" checked={mode === option.id} onChange={() => setMode(option.id)}/>
            {option.label}
          </label>)}
        </div>
      </fieldset>
      <p className="muted" role="status">当前外观：{resolved === 'dark' ? '深色' : '浅色'}</p>
    </section>
    <section className="panel" aria-label="主题预览">
      <h2>主题预览</h2>
      <div className="swatches">
        {(['success','warning','error','info'] as const).map((key,index) => <div key={key}>
          <span aria-hidden="true" className="swatch" style={{backgroundColor:theme[`--td-${key}-color`]}}/>
          {['成功','警告','错误','信息'][index]}
        </div>)}
      </div>
      <Button theme="primary" onClick={() => navigate('/workbench')}>返回工作台</Button>
    </section>
  </main>;
}

function Workbench() {
  useThemeMode();
  return <main><h1>工作台</h1><section className="panel"><Link to="/settings/appearance">外观设置</Link></section></main>;
}

createRoot(document.getElementById('root')!).render(<BrowserRouter>
  <header><Link to="/workbench" className="brand">工作台</Link><Link to="/settings/appearance">设置</Link></header>
  <Routes>
    <Route path="/" element={<Navigate to="/settings/appearance" replace/>}/>
    <Route path="/settings/appearance" element={<Appearance/>}/>
    <Route path="/workbench" element={<Workbench/>}/>
  </Routes>
</BrowserRouter>);

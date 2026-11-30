import { createRoot } from 'react-dom/client';
import { Theme } from '@astryxdesign/core/theme';
import { InternationalizationProvider } from '@astryxdesign/core/i18n';
import korean from '@astryxdesign/core/locales/ko-KR.generated.js';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import { themes } from './astryx-themes.js';
import App from './app/App';

createRoot(document.getElementById('root')!).render(
  <InternationalizationProvider locale="ko-KR" messages={{ 'ko-KR': korean }}>
    <Theme theme={themes.neutral} mode="light"><App /></Theme>
  </InternationalizationProvider>,
);

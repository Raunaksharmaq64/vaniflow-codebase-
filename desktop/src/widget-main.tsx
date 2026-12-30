import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { WidgetApp } from './WidgetApp';
import './styles/index.css';

const el = document.getElementById('widget-root');
if (!el) throw new Error('#widget-root not found');

createRoot(el).render(
  <StrictMode>
    <WidgetApp />
  </StrictMode>,
);

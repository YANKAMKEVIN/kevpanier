import { render } from 'preact';
import '@fontsource-variable/fraunces/standard-italic.css';
import '@fontsource-variable/fraunces/standard.css';
import '@fontsource-variable/figtree/wght.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/screens.css';
import './styles/menu.css';
import './styles/household.css';
import { StoreProvider } from './ui/store';
import { App } from './ui/App';
import { registerServiceWorker } from './sw-register';

render(
  <StoreProvider>
    <App />
  </StoreProvider>,
  document.getElementById('app') as HTMLElement,
);

registerServiceWorker();

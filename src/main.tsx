import { render } from '@solidjs/web';
import { Theme } from '@plunz/storybook';
import '@plunz/storybook/styles.css';
import App from './App';
import './style.css';
import './styles/classification.css';
import './styles/planning.css';

render(() => <Theme accent="green" shape="square"><App /></Theme>, document.getElementById('root')!);

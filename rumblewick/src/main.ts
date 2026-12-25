import RAPIER from '@dimforge/rapier3d-compat';
import '@fontsource/caprasimo/latin-400.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import '@fontsource/alegreya-sans/latin-800.css';
import './ui/style.css';
import { Game } from './game';
import { Models } from './render/models';
import { Stage } from './render/stage';
import { MODEL_NAMES } from './render/modelList';
import { h } from './ui/dom';

const ui = document.getElementById('ui')!, bar = h('i'), box = h('section.screen.loading', {}, h('h2.title', {}, 'Rumblewick'), h('div.loadbar', {}, bar));
bar.style.transform = 'scaleX(0)'; ui.append(box);
try {
  const models = new Models();
  await Promise.all([RAPIER.init(), document.fonts.load('60px Caprasimo'), document.fonts.load('500 17px "Alegreya Sans"'), models.load(MODEL_NAMES, (k) => (bar.style.transform = `scaleX(${k})`))]);
  const game = new Game(new Stage(document.getElementById('view') as HTMLCanvasElement), models);
  box.remove();
  if (new URLSearchParams(location.search).has('debug')) (await import('./debug')).install(game);
} catch (e) {
  console.error(e);
  box.replaceChildren(h('h2.title', {}, 'The town would not wake up'), h('p', {}, 'Rumblewick needs WebGL 2 and WebAssembly. Try a current desktop browser, or reload the page.'));
}

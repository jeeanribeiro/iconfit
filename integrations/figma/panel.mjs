/* global document, window, parent */
import { normalizeIcon } from '../../src/index.ts';
const get = (id) => document.getElementById(id);
const send = (pluginMessage) => parent.postMessage({ pluginMessage }, '*');
const feedback = get('feedback'),
  button = document.querySelector('button');
document.querySelector('form').onsubmit = (e) => {
  e.preventDefault();
  button.disabled = true;
  feedback.textContent = 'Reading selection…';
  send({ type: 'read' });
};
window.onmessage = (e) => {
  const message = e.data.pluginMessage;
  if (!message) return;
  try {
    if (message.error) throw Error(message.error);
    const settings = {
      size: Number(get('size').value),
      padding: Number(get('padding').value),
      strokeWidth: Number(get('width').value) || undefined,
      colorMode: 'preserve',
      color: get('paint').checked ? get('color').value : undefined,
    };
    const results = message.sources.map((svg) => {
      const result = normalizeIcon(svg, settings);
      if (result.warnings.some((w) => w.includes('excluded from measurement')))
        throw Error('Convert unsupported layers to vector paths first.');
      return result.svg;
    });
    send({ type: 'insert', results });
  } catch (error) {
    feedback.textContent = error.message;
    button.disabled = false;
  }
};

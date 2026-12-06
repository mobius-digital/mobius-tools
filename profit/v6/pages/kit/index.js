/* #/kit: the v7 parts gallery (pages/kit/gallery.js) inside the app. Owner only, like #/design. */
import { addStyles } from '../../kit.js';
import { buildKit } from './gallery.js';

export default {
  title: 'v7 parts',
  controls: [],
  async load() { return null; },
  render(el, ctx) {
    ctx.setHead({ title: 'v7 parts', hideTitle: true });
    buildKit(el, { addCss: addStyles });
  },
};

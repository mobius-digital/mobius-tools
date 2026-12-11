/* Email / SMS > Themes and tests (tab cuts, Dec 10 2026): which offer, angle, subject line and send time win (the old
   Themes tab, the one "Best times to send"), then the A/B tests (the old Tests tab, last 90 days). pages/stack.js */
import { stack } from '../stack.js';
import { FLOWS_ATTR } from './model.js';

export default stack('Themes and tests', [
  { id: 'themes', key: 'email/themes', label: 'Themes' },
  { id: 'tests', key: 'email/tests', data: true, label: 'Tests', note: 'Tests read the last 90 days: they do not follow the dates at the top.' },
], { controls: ['range'], attrLine: FLOWS_ATTR });

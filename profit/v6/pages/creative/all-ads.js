/* Creative > All ads (tab cuts, Dec 10 2026): every ad as a wall with its state (Fatigued ads included, the old
   Wearing out tab), then the same ads grouped by angle, format and hook (the old Themes tab). pages/stack.js */
import { stack } from '../stack.js';

export default stack('All ads', [
  { id: 'ads', key: 'creative/what-works', label: 'Every ad' },
  { id: 'themes', key: 'creative/themes', label: 'By theme' },
], { controls: ['range', 'compare', 'attribution'] });

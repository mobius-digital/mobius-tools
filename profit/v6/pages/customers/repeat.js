/* Customers > Repeat buyers (tab cuts, Dec 10 2026): who comes back and how fast. The old Lifecycle tab (orders by
   order number in the dates at the top) over the old Retention tab (the come-back curve and the month table, all
   time). Old links to either land on their part (menu.js movedRoute). pages/stack.js */
import { stack, ALL_TIME } from '../stack.js';

export default stack('Repeat buyers', [
  { id: 'lifecycle', key: 'customers/lifecycle', label: 'First and repeat orders' },
  { id: 'retention', key: 'customers/retention', label: 'Who comes back', note: ALL_TIME },
], { controls: ['range'] });

/* Ads > Who got credit (tab cuts, Dec 10 2026): each order with the clicks before it, in the picked attribution (the
   old Orders tab), then which channels the same buyers touched (the old Customers > Channel overlap, Triple Whale's
   linear credit, at most 92 days). pages/stack.js */
import { stack } from '../stack.js';

export default stack('Who got credit', [
  { id: 'orders', key: 'ads/orders', data: true, label: 'Orders and their clicks' },
  { id: 'overlap', key: 'customers/overlap', data: true, label: 'Channel overlap', note: 'Channel overlap counts every click before an order (Triple Whale’s linear credit), not the attribution picked at the top. A range over 92 days uses the last 92.' },
], { controls: ['range', 'attribution'] });

/* Store > Products in the new look (tab cuts, Dec 10 2026): what sold, what runs out, then what sells together (the
   old Bought together tab). Both follow the dates at the top. The old look keeps pages/store/products.js alone.
   pages/stack.js */
import { stack } from '../stack.js';
import { fixedLine } from '../../sources.js';

export default stack('Products', [
  { id: 'products', key: 'store/products', data: true, label: 'Products' },
  { id: 'together', key: 'store/together', label: 'Bought together' },
], { controls: ['range'], attrLine: fixedLine('tw_pixel') });

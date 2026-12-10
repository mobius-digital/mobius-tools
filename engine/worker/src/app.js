/* The entry point. No logic here. */
import { handle } from './platform/router.js';
import { testCopyGuard } from '../../../profit/worker/src/testcopy.js';

/* testCopyGuard: on the test copy (LOCUS_ENV = test) nothing leaves the worker (profit/worker/src/testcopy.js) */
export default { fetch: (req, env, exec) => { testCopyGuard(env); return handle(req, env, exec); } };

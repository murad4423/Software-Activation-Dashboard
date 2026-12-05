// POST /diagnostic/api/dev-reset-request  (SmartMed Diagnostic server; redirect in netlify.toml)
// Shared implementation: _shared/handlers.js (devResetRequestHandler).
import { devResetRequestHandler } from './_shared/handlers.js';
import { PRODUCTS } from './_shared/products.js';

export default devResetRequestHandler(PRODUCTS.diagnostic);

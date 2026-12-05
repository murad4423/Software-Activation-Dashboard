// Any other /diagnostic/api/ address: JSON 404  (SmartMed Diagnostic server; redirect in netlify.toml)
// Shared implementation: _shared/handlers.js (notFoundHandler).
import { notFoundHandler } from './_shared/handlers.js';
import { PRODUCTS } from './_shared/products.js';

export default notFoundHandler(PRODUCTS.diagnostic);

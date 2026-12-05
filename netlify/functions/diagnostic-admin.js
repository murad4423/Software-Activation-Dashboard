// POST /.netlify/functions/diagnostic-admin  (dashboard only)  (SmartMed Diagnostic server; redirect in netlify.toml)
// Shared implementation: _shared/handlers.js (adminHandler).
import { adminHandler } from './_shared/handlers.js';
import { PRODUCTS } from './_shared/products.js';

export default adminHandler(PRODUCTS.diagnostic);

// POST /.netlify/functions/central-admin  (dashboard only)  (SmartMed Room Monitor server; redirect in netlify.toml)
// Shared implementation: _shared/handlers.js (adminHandler).
import { adminHandler } from './_shared/handlers.js';
import { PRODUCTS } from './_shared/products.js';

export default adminHandler(PRODUCTS.monitor);

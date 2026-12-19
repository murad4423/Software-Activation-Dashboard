// POST /.netlify/functions/endo-admin  (dashboard only)  (SmartMed Endo Report; redirect in netlify.toml)
// Shared implementation: _shared/handlers.js (adminHandler).
import { adminHandler } from './_shared/handlers.js';
import { PRODUCTS } from './_shared/products.js';

export default adminHandler(PRODUCTS.endo);

// POST /central/api/update  (SmartMed Central server; redirect in netlify.toml)
// Shared implementation: _shared/handlers.js (updateHandler).
import { updateHandler } from './_shared/handlers.js';
import { PRODUCTS } from './_shared/products.js';

export default updateHandler(PRODUCTS.central);

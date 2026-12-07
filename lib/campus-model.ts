/**
 * The 3D campus model. Give every new model a new file name (campus-v3.glb, …)
 * instead of overwriting the old one: room ids in the database follow the
 * model, so a browser must never show an old cached model with new room data.
 * The service worker (public/sw.js) caches any /campus*.glb and drops the old
 * file once a new name has been downloaded.
 */
export const CAMPUS_MODEL_URL = "/campus-v2.glb";

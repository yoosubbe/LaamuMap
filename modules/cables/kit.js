// What the main app gives to this module, ready for every file here. server.js fills it once at the start.
export let can, at;
export const setKit = app => { ({ can, at } = app); };

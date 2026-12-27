// What the main app gives to this module, ready for every file here. server.js fills it once at the start.
export let can, readSheet, workbook, bareJpeg, location, houses, norm, far, PLACED, okPlace, toLl, distance;
export const setKit = app => { ({ can, readSheet, workbook, bareJpeg, location, houses } = app); ({ norm, far, PLACED } = app.houses); ({ okPlace, toLl, distance } = app.geo); };

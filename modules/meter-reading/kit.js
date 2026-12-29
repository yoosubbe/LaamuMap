// What the main app gives to this module, ready for every file here. server.js fills it once at the start.
export let can, where, whereSql, inIsles, at, readSheet, workbook, bareJpeg, location, houses, businesses, norm, far, PLACED, okPlace, toLl, distance;
export const setKit = app => { ({ can, where, whereSql, inIsles, at, readSheet, workbook, bareJpeg, location, houses, businesses } = app); ({ norm, far, PLACED } = app.houses); ({ okPlace, toLl, distance } = app.geo); };

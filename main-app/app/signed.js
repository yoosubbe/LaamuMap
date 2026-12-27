// The part of update.json that the signature is made of. The app, the signing tool and the publishing tool use the same words.
export const signed = i => Buffer.from(JSON.stringify([i.app, i.version, i.launcher, Object.entries(i.files).sort((a, b) => a[0] < b[0] ? -1 : 1)]));

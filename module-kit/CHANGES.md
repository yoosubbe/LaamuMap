# Changes of the module kit

The newest is on top. A module writes in its `module.json`, under `kit`, which version it follows.

- First number: something old was taken away. A module must be changed before it runs again.
- Second number: something new was added. Modules keep working. Look if it is useful, then raise `kit` in the module.
- Third number: only the text became clearer.

## 1.1.0
Made together with LaamuMaps 2.1.0. Everything of 1.0.0 still works. A module that uses something from here writes `"kit": "1.1.0"` and `"needs": "2.1.0"`.
- **Lines in the window of a house:** browser hook `rows(u, a, b)`. Section 8.
- **Contact numbers move to the module:** `"keeps": ["contact"]`, `houses.contacts`, `houses.contactOf`. Section 8.
- **Two houses that are one:** `app.alike`, `app.merge`, `app.undoMerge`, the same on the server, `merge` in `house.moved`, and the new event `house.unmerged`. Section 9. A module that has things on houses must listen to `house.unmerged`.
- **Businesses:** `businesses.list`, `businesses.get`, the events `business.moved` and `business.removed`, and `u.b` in the browser. Section 10.
- **A list beside the map:** `panel()` in a mode, `app.panel`, `app.front`. Section 11.
- New icon: `cup`.

## 1.0.0
The first version, made together with LaamuMaps 2.0.0. Meter reading 1.0.0 and Cables 1.0.0 follow it.

# Exact towns: a built-in US town list

**Why.** The location pin gave Joel a vague city. The app asked the device for a rough position and used the lookup service's `city` field, the "most significant" place nearby, not the exact town. Joel approved a built-in list on 2026-12-30.

**What the tech sees**
- Tap the pin: the app asks for a precise position, then lists the three closest towns under the City box. Tapping one fills City. Nothing is filled without a pick.
- If the device only gives a rough position (over 5 km, common on laptops), the line says how rough.
- No town within 60 miles (outside the US): "No US town found nearby. Type the city."
- Typing two letters or more in City suggests up to five towns, biggest first. Free text is still fine.
- Keyboard: Down arrow moves into the list, Up and Down move, Escape closes.

**How**
- `src/cities.txt`: about 16,500 US places of roughly 1,000 people or more, from GeoNames (CC BY 4.0) through the npm package all-the-cities 3.1.0 (2020 data). Entries marked as neighborhoods are left out; a few that GeoNames marks as towns remain (Maryvale in Phoenix). Rebuilt with `tools/build-cities.js`. US territories are not included.
- `src/cities.js`: `parse`, `nearest`, `suggest`. Closest means distance to the town's center minus an estimate of the town's size from its population (at most 8 miles), so the edge of Dallas still says Dallas. A sprawling big city that may hold the spot always gets one of the three places.
- Loaded only when the City box or pin is used, and kept for offline use.
- The BigDataCloud lookup is removed, so the position never leaves the device. It is not saved either; only the city text is.

**Approaches.** Built-in list (chosen: offline, private, gives map positions later); same service with its more exact field (small change, but needs signal and gives no list for typing); a paid address service (needs an account and key).

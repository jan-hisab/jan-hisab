# Village list

`mp_villages.csv.gz`: villages of Madhya Pradesh, from eSAKSHI's public district > block > village lists where we have them
(what eSAKSHI calls a block here is a tehsil), plus towns, with a position where OpenStreetMap has a matching place.

* Names and ids: Ministry of Statistics and Programme Implementation, mplads.mospi.gov.in.
* Positions and towns: © OpenStreetMap contributors, from the Overture Maps 2026-12-16.0 release.
* `source`: `esakshi` for the official lists (29 of 55 districts so far; the server limits downloads), `osm` for
  districts filled from OpenStreetMap names alone, where the `tehsil` column holds the assembly seat instead.
* `ac_id`: assembly seat, worked out from the position and `data/boundaries/mp_assembly.geojson`.

Because it contains OpenStreetMap data, this table is available under the Open Database License (ODbL) 1.0.
Rebuild with `python -m janhisab.gazetteer` (see the notes in that file).

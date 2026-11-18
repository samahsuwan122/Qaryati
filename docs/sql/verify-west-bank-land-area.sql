-- DBeaver: select ONLY 127.0.0.1:5433/qaryati_db; external port is checked in connection settings.
-- land_area = total single-locality land in metric dunums (1000 m²), with per-record source coverage/year in the manifest.
-- Historical reference totals, not built-up areas, polygons, cadastral certificates or uniform-date/current surveys.
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
DO $$ BEGIN IF current_database()<>'qaryati_db' THEN RAISE EXCEPTION 'Wrong local database'; END IF; END $$;
SELECT current_database(),current_setting('transaction_read_only') AS read_only;
SELECT count(*)=33 AND count(land_area)=33 AS land_area_counts_match,
       count(land_area) AS populated,count(*) FILTER(WHERE land_area IS NULL) AS remaining_null
FROM "Villages";
WITH expected(id,land_area) AS (VALUES
  (1,36663),
  (2,21000),
  (3,8520),
  (4,7346),
  (5,6354),
  (6,18783),
  (7,9650),
  (8,1750),
  (9,3700),
  (10,20000),
  (11,15000),
  (12,26000),
  (13,14876),
  (14,2000),
  (15,8868),
  (16,34129),
  (17,8816),
  (18,15529),
  (19,4659),
  (20,8191),
  (21,5614),
  (22,185032),
  (23,46826),
  (24,4123),
  (25,5512),
  (26,2160),
  (27,5778),
  (28,6795),
  (29,3514),
  (30,3262),
  (31,23440),
  (32,31133),
  (33,7000)
)
SELECT e.id,v.name_ar,e.land_area AS expected_metric_dunums,v.land_area AS actual_metric_dunums
FROM expected e FULL JOIN "Villages" v ON v.id=e.id
WHERE e.id IS NULL OR v.id IS NULL OR v.land_area IS DISTINCT FROM e.land_area
ORDER BY e.id; -- must return no rows
SELECT array_agg(id ORDER BY id)=ARRAY(SELECT generate_series(1,33)) AS ids_unchanged FROM "Villages";
SELECT v.id,v.name_ar,a.name_ar AS governorate,v.land_area AS total_land_metric_dunums
FROM "Villages" v JOIN "Administrative_Areas" a ON a.id=v.administrative_area_id ORDER BY v.id;
SELECT a.id,a.name_ar,count(v.id)=3 AS exactly_three_localities
FROM "Administrative_Areas" a LEFT JOIN "Villages" v ON v.administrative_area_id=a.id
GROUP BY a.id,a.name_ar ORDER BY a.id;
SELECT (SELECT count(*) FROM "Administrative_Areas")=11 AS governorates_unchanged,
       (SELECT count(*) FROM "Sources")=92 AS source_count_matches,
       (SELECT count(*) FROM "Village_Names")=6 AS names_unchanged,
       (SELECT count(*) FROM "Village_Relations")=13 AS neighbor_count_unchanged;
ROLLBACK;

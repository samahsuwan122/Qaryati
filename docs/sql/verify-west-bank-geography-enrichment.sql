-- DBeaver: select the connection 127.0.0.1:5433/qaryati_db first.
-- Read-only verification, safe both BEFORE and AFTER a separately approved apply.
-- Latest applied 2026-10-27: 11 governorates, 33 localities, 33 coordinate pairs,
-- 33 descriptions, 33 administrations, 30 elevations, Artas origin only,
-- 41 Sources, 4 spelling/transliteration variants, 12 neighbor relations.
-- land_area remains NULL; original non-null values and all actual IDs preserved.
-- Docker reports its internal port (5432); SQL cannot prove the external mapping 5433.
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
DO $$ BEGIN
  IF current_database() <> 'qaryati_db' THEN
    RAISE EXCEPTION 'Wrong database: use local 127.0.0.1:5433/qaryati_db';
  END IF;
END $$;
SELECT current_database(), current_setting('transaction_read_only') AS read_only,
       inet_server_addr() AS internal_server_address, inet_server_port() AS internal_server_port;

SELECT (SELECT count(*) FROM "Administrative_Areas" WHERE lower(area_type)='governorate') AS governorates,
       (SELECT count(*) FROM "Villages") AS localities,
       (SELECT count(*) FROM "Sources") AS sources,
       (SELECT count(*) FROM "Village_Names") AS names,
       (SELECT count(*) FROM "Village_Relations") AS relationships;
SELECT a.id,a.name_ar,a.name_en,count(v.id) AS localities
FROM "Administrative_Areas" a LEFT JOIN "Villages" v ON v.administrative_area_id=a.id
WHERE lower(a.area_type)='governorate' GROUP BY a.id ORDER BY a.id;

-- IDs 1,2,3,4 remain unchanged. Corrected locality IDs are exactly 1 through 33.
SELECT array_agg(id ORDER BY id)=ARRAY(SELECT generate_series(1,33)) AS contiguous_ids FROM "Villages";
SELECT id,name_ar,name_en,administrative_area_id,description,created_at,updated_at
FROM "Villages" WHERE id IN (1,2,3,4) ORDER BY id;
SELECT v.id,v.name_ar,v.name_en,a.name_ar AS governorate,v.latitude,v.longitude,
       v.description,v.name_origin,v.elevation,v.land_area,v.local_administration
FROM "Villages" v JOIN "Administrative_Areas" a ON a.id=v.administrative_area_id ORDER BY a.id,v.id;
SELECT count(*) FILTER (WHERE latitude IS NOT NULL AND longitude IS NOT NULL) AS coordinate_pairs,
       count(description) AS descriptions,count(name_origin) AS name_origins,count(elevation) AS elevations,
       count(*) FILTER (WHERE latitude IS NULL OR longitude IS NULL) AS missing_coordinates,
       count(*) FILTER (WHERE name_origin IS NULL) AS missing_origins,
       count(*) FILTER (WHERE elevation IS NULL) AS missing_elevations,
       count(*) FILTER (WHERE land_area IS NULL) AS missing_land_area,
       count(*) FILTER (WHERE local_administration IS NULL) AS missing_administration FROM "Villages";

-- Integrity diagnostics: these result sets should be empty.
SELECT id FROM "Villages" WHERE (latitude IS NULL) <> (longitude IS NULL)
   OR latitude NOT BETWEEN 31.2 AND 32.6 OR longitude NOT BETWEEN 34.9 AND 35.65;
SELECT v.id FROM "Villages" v LEFT JOIN "Administrative_Areas" a ON a.id=v.administrative_area_id WHERE a.id IS NULL;
SELECT administrative_area_id,name_ar,count(*) FROM "Villages" GROUP BY administrative_area_id,name_ar HAVING count(*)>1;
SELECT least(village_id,related_village_id) AS a,greatest(village_id,related_village_id) AS b,count(*)
FROM "Village_Relations" GROUP BY 1,2 HAVING count(*)>1;
SELECT r.id FROM "Village_Relations" r LEFT JOIN "Villages" a ON a.id=r.village_id
LEFT JOIN "Villages" b ON b.id=r.related_village_id
WHERE a.id IS NULL OR b.id IS NULL OR r.village_id=r.related_village_id;
SELECT village_id,lower(trim(name)),lower(trim(language)),lower(trim(name_type)),count(*)
FROM "Village_Names" GROUP BY 1,2,3,4 HAVING count(*)>1;
SELECT n.id FROM "Village_Names" n LEFT JOIN "Sources" s ON s.id=n.source_id
WHERE s.id IS NULL OR n.name_type NOT IN ('alternative_spelling','transliteration');
SELECT id FROM "Villages" WHERE land_area IS NOT NULL
   OR (name_origin IS NOT NULL AND id<>29)
   OR (id IN (4,7,27) AND elevation IS NOT NULL)
   OR local_administration IS NULL;
WITH expected(id,elevation) AS (VALUES (8,100),(9,120),(13,320),(14,150),(15,170),(31,960),(32,450))
SELECT e.id FROM expected e LEFT JOIN "Villages" v ON v.id=e.id
WHERE v.elevation IS DISTINCT FROM e.elevation;
SELECT count(*)=1 AS rummana_zububa_single_neighbor FROM "Village_Relations"
WHERE least(village_id,related_village_id)=7 AND greatest(village_id,related_village_id)=8
  AND relation_type='neighbor' AND distance_km IS NULL;
-- Simple URL diagnostic only; the seed additionally normalizes percent encoding and query order.
SELECT regexp_replace(regexp_replace(source_url,'^https?://',''),'/$','') AS source_document,count(*)
FROM "Sources" WHERE source_url IS NOT NULL GROUP BY 1 HAVING count(*)>1;

SELECT id,title,publisher,source_url,publication_date,accessed_at,notes FROM "Sources" ORDER BY id;
SELECT village_id,name,language,name_type,source_id,notes FROM "Village_Names" ORDER BY village_id,id;
SELECT r.id,a.name_ar AS locality,b.name_ar AS related_locality,r.relation_type,r.distance_km,r.notes
FROM "Village_Relations" r JOIN "Villages" a ON a.id=r.village_id JOIN "Villages" b ON b.id=r.related_village_id ORDER BY r.id;
ROLLBACK;

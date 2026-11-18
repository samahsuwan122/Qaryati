-- DBeaver connection: 127.0.0.1:5433 / qaryati_db. Read-only verification.
BEGIN READ ONLY;
DO $$ BEGIN
  IF current_database() <> 'qaryati_db' THEN
    RAISE EXCEPTION 'Wrong database: expected qaryati_db';
  END IF;
END $$;
SELECT current_database(), inet_server_addr(), inet_server_port(), current_setting('transaction_read_only');

SELECT
  (SELECT count(*) FROM public."Administrative_Areas" WHERE lower(area_type) = 'governorate') AS governorates,
  (SELECT count(*) FROM public."Villages") AS localities;

SELECT a.id, a.name_ar, a.name_en, count(v.id) AS locality_count
FROM public."Administrative_Areas" a
LEFT JOIN public."Villages" v ON v.administrative_area_id = a.id
WHERE lower(a.area_type) = 'governorate'
GROUP BY a.id, a.name_ar, a.name_en
ORDER BY a.id;

SELECT v.id, v.name_ar, v.name_en, a.name_ar AS governorate,
       v.latitude, v.longitude, v.elevation, v.land_area,
       v.name_origin, v.description, v.local_administration
FROM public."Villages" v
JOIN public."Administrative_Areas" a ON a.id = v.administrative_area_id
ORDER BY a.id, v.id;

-- Original IDs and values: preserve these; do not assume new IDs.
SELECT * FROM public."Villages" WHERE id IN (1, 2, 3, 4) ORDER BY id;

-- Exact-name duplicate diagnostics (not a complete alias/Unicode identity check).
SELECT lower(trim(name_ar)) AS name_key, count(*), array_agg(id ORDER BY id) AS ids
FROM public."Administrative_Areas"
WHERE lower(area_type) = 'governorate'
GROUP BY lower(trim(name_ar)) HAVING count(*) > 1;
SELECT administrative_area_id, lower(trim(name_ar)) AS name_key,
       count(*), array_agg(id ORDER BY id) AS ids
FROM public."Villages"
GROUP BY administrative_area_id, lower(trim(name_ar)) HAVING count(*) > 1;
ROLLBACK;

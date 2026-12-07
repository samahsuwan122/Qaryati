-- DBeaver connection: 127.0.0.1:5433/qaryati_db. No nextval/setval or writes.
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
DO $$ BEGIN
  IF current_database()<>'qaryati_db' THEN RAISE EXCEPTION 'Wrong database'; END IF;
END $$;
SELECT count(*) AS village_count,min(id) AS first_id,max(id) AS last_id,
       array_agg(id ORDER BY id)=ARRAY(SELECT generate_series(1,33)) AS exactly_1_through_33
FROM "Villages";
SELECT id,name_ar,name_en,administrative_area_id,latitude,longitude,elevation,description
FROM "Villages" ORDER BY id;
SELECT a.id,a.name_ar,count(v.id) AS localities FROM "Administrative_Areas" a
LEFT JOIN "Villages" v ON v.administrative_area_id=a.id GROUP BY a.id ORDER BY a.id;
SELECT last_value,is_called FROM "Villages_id_seq";
-- Immediately after correction: last_value=34, is_called=false; next ID is 34.
SELECT n.nspname,t.relname,c.conname,pg_get_constraintdef(c.oid),c.convalidated
FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace
WHERE c.contype='f' AND c.confrelid='public."Villages"'::regclass ORDER BY t.relname,c.conname;
SELECT count(*) AS relations FROM "Village_Relations";
SELECT r.id,a.id AS village_id,a.name_ar,b.id AS related_village_id,b.name_ar,r.relation_type,r.distance_km,r.notes
FROM "Village_Relations" r JOIN "Villages" a ON a.id=r.village_id
JOIN "Villages" b ON b.id=r.related_village_id ORDER BY r.id;
-- Integrity diagnostics should be empty.
SELECT id FROM "Village_Relations" WHERE village_id=related_village_id;
SELECT LEAST(village_id,related_village_id),GREATEST(village_id,related_village_id),count(*)
FROM "Village_Relations" GROUP BY 1,2 HAVING count(*)>1;
SELECT r.id FROM "Village_Relations" r LEFT JOIN "Villages" a ON a.id=r.village_id
LEFT JOIN "Villages" b ON b.id=r.related_village_id WHERE a.id IS NULL OR b.id IS NULL;
ROLLBACK;

-- Current pilot revision2026-10-28; historical grouping evidence remains unchanged in docs/data.
-- DBeaver: connect ONLY to 127.0.0.1:5433/qaryati_db.
-- READ ONLY; no nextval, setval or updates. SQL sees Docker's internal port.
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
DO $$ BEGIN IF current_database()<>'qaryati_db' THEN RAISE EXCEPTION 'Wrong database'; END IF; END $$;
SELECT current_database(),current_setting('transaction_read_only'),inet_server_addr(),inet_server_port();
SELECT array_agg(id ORDER BY id)=ARRAY(SELECT generate_series(1,33)) AS exact_ids FROM "Villages";
-- No rows expected: every approved ID/name/governorate must match.
WITH expected(id,governorate_id,name_ar) AS (VALUES
  (1,1,'بيت فوريك'),
  (2,1,'جماعين'),
  (3,1,'حوارة'),
  (4,2,'إماتين'),
  (5,2,'جيت'),
  (6,2,'كفر قدوم'),
  (7,3,'رمانة'),
  (8,3,'زبوبا'),
  (9,3,'الجلمة'),
  (10,4,'بردلة'),
  (11,4,'عين البيضا'),
  (12,4,'تياسير'),
  (13,5,'كفر اللبد'),
  (14,5,'كفا'),
  (15,5,'رامين'),
  (16,6,'دير إستيا'),
  (17,6,'مردا'),
  (18,6,'كفر الديك'),
  (19,7,'بلعين'),
  (20,7,'كفر نعمة'),
  (21,7,'بيت سيرا'),
  (22,8,'الجفتلك'),
  (23,8,'فصايل'),
  (24,8,'الزبيدات'),
  (25,9,'بيت دقو'),
  (26,9,'القبيبة'),
  (27,9,'بيت سوريك'),
  (28,10,'بتير'),
  (29,10,'إرطاس'),
  (30,10,'وادي فوكين'),
  (31,11,'ترقوميا'),
  (32,11,'صوريف'),
  (33,11,'قلقس')
)
SELECT e.*,v.id AS actual_id,v.name_ar AS actual_name,v.administrative_area_id
FROM expected e FULL JOIN "Villages" v ON v.id=e.id
WHERE v.id IS NULL OR e.id IS NULL OR v.name_ar IS DISTINCT FROM e.name_ar OR v.administrative_area_id IS DISTINCT FROM e.governorate_id;
SELECT v.id,a.id AS governorate_id,a.name_ar AS governorate,v.name_ar,v.name_en,v.description,v.latitude,v.longitude,v.elevation,v.created_at,v.updated_at
FROM "Villages" v JOIN "Administrative_Areas" a ON a.id=v.administrative_area_id ORDER BY v.id;
SELECT a.id,a.name_ar,count(v.id),min(v.id),max(v.id),array_agg(v.id ORDER BY v.id)
FROM "Administrative_Areas" a LEFT JOIN "Villages" v ON v.administrative_area_id=a.id GROUP BY a.id ORDER BY a.id;
SELECT last_value,is_called FROM "Villages_id_seq";
-- Immediately after grouping: 34,false. Do not consume nextval to check it.
SELECT c.conname,c.conrelid::regclass,pg_get_constraintdef(c.oid),c.convalidated
FROM pg_constraint c WHERE c.contype='f' AND c.confrelid='public."Villages"'::regclass ORDER BY c.conname;
-- Check EVERY actual foreign key; exceptions mean a broken reference.
DO $$ DECLARE r record; orphan boolean; BEGIN
  FOR r IN SELECT c.conrelid::regclass AS tab,a.attname AS col
    FROM pg_constraint c JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=c.conkey[1]
    WHERE c.contype='f' AND c.confrelid='public."Villages"'::regclass
  LOOP
    EXECUTE format('SELECT EXISTS(SELECT 1 FROM %s d LEFT JOIN public."Villages" v ON v.id=d.%I WHERE d.%I IS NOT NULL AND v.id IS NULL)',r.tab,r.col,r.col) INTO orphan;
    IF orphan THEN RAISE EXCEPTION 'Orphan in %.%',r.tab,r.col; END IF;
  END LOOP;
END $$;
SELECT (SELECT count(*) FROM "Villages") AS villages,(SELECT count(*) FROM "Administrative_Areas") AS governorates,(SELECT count(*) FROM "Sources") AS sources,(SELECT count(*) FROM "Village_Relations") AS relationships;
SELECT r.id,r.village_id,a.name_ar,r.related_village_id,b.name_ar,r.relation_type,r.distance_km,r.notes
FROM "Village_Relations" r JOIN "Villages" a ON a.id=r.village_id JOIN "Villages" b ON b.id=r.related_village_id ORDER BY r.id;
SELECT id FROM "Village_Relations" WHERE village_id=related_village_id;
SELECT least(village_id,related_village_id),greatest(village_id,related_village_id),count(*) FROM "Village_Relations" GROUP BY 1,2 HAVING count(*)>1;
ROLLBACK;

-- LOCAL127.0.0.1:5433/qaryati_db only. Current revision2026-10-28.
-- IDs15/31/32 identify NEW localities; retired records are archived by PCBS code.
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
DO $$ BEGIN IF current_database()<>'qaryati_db' THEN RAISE EXCEPTION 'Wrong database'; END IF; END $$;
SELECT count(*)=33 AS villages_ok,count(land_area)=33 AS land_ok,count(elevation)=33 AS elevations_ok,
 count(name_origin)=33 AS origin_texts_ok,count(description)=33 AS descriptions_ok,
 count(latitude)=33 AND count(longitude)=33 AS coordinates_ok,count(local_administration)=33 AS administrations_ok,
 array_agg(id ORDER BY id)=ARRAY(SELECT generate_series(1,33)) AS ids_ok FROM "Villages";
SELECT count(*)=11 AS governorates_ok FROM "Administrative_Areas" WHERE lower(area_type)='governorate';
SELECT administrative_area_id,count(*) FROM "Villages" GROUP BY 1 HAVING count(*)<>3;
WITH expected(id,name_ar,name_en,area,elevation,land_area) AS (VALUES
 (15,'رامين','Ramin',5,340,8868),(31,'ترقوميا','Tarqumiya',11,500,23440),(32,'صوريف','Surif',11,570,31133))
SELECT e.id FROM expected e LEFT JOIN "Villages" v ON v.id=e.id
WHERE v.id IS NULL OR v.name_ar<>e.name_ar OR v.name_en<>e.name_en OR v.administrative_area_id<>e.area
 OR v.elevation IS DISTINCT FROM e.elevation OR v.land_area IS DISTINCT FROM e.land_area;
SELECT count(*)=92 AS sources_ok FROM "Sources";
SELECT count(*)=6 AS names_ok FROM "Village_Names";
SELECT count(*)=13 AS relations_ok FROM "Village_Relations";
SELECT count(*)=1 AS new_neighbor_ok FROM "Village_Relations" WHERE least(village_id,related_village_id)=13 AND greatest(village_id,related_village_id)=15 AND relation_type='neighbor' AND distance_km=4.15;
SELECT count(*)=1 AS variant_ok FROM "Village_Names" WHERE village_id=31 AND name='Tarqumiyah' AND name_type='transliteration' AND source_id IS NOT NULL;
SELECT last_value=34 AND NOT is_called AS next_id_34_ok FROM "Villages_id_seq";
SELECT id FROM "Villages" WHERE latitude NOT BETWEEN 31.2 AND 32.6 OR longitude NOT BETWEEN 34.9 AND 35.65 OR land_area<=0;
SELECT id FROM "Village_Relations" WHERE village_id=related_village_id;
SELECT least(village_id,related_village_id),greatest(village_id,related_village_id),count(*) FROM "Village_Relations" GROUP BY 1,2 HAVING count(*)>1;
SELECT v.id,v.name_ar,v.name_en,a.name_ar AS governorate,v.land_area,v.elevation,v.name_origin
FROM "Villages" v JOIN "Administrative_Areas" a ON a.id=v.administrative_area_id ORDER BY v.id;
ROLLBACK;

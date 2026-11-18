-- LOCAL127.0.0.1:5433/qaryati_db; READ ONLY. No extension or schema change.
-- Independent spherical law of cosines, R6371km; does not use application helper.
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
DO $$ BEGIN IF current_database()<>'qaryati_db' THEN RAISE EXCEPTION 'Wrong database'; END IF; END $$;
SELECT count(*)=13 AS relations_ok,count(distance_km)=13 AS distances_ok FROM "Village_Relations";
WITH expected AS (
 SELECT r.id,ROUND((6371*ACOS(LEAST(1.0,GREATEST(-1.0,
   SIN(RADIANS(a.latitude::float8))*SIN(RADIANS(b.latitude::float8))+
   COS(RADIANS(a.latitude::float8))*COS(RADIANS(b.latitude::float8))*COS(RADIANS((b.longitude-a.longitude)::float8))
 ))))::numeric,2) AS distance_km
 FROM "Village_Relations" r JOIN "Villages" a ON a.id=r.village_id JOIN "Villages" b ON b.id=r.related_village_id
)
SELECT r.id,r.distance_km AS stored,e.distance_km AS expected FROM "Village_Relations" r JOIN expected e ON e.id=r.id WHERE r.distance_km IS DISTINCT FROM e.distance_km;
-- Previous mismatch query must return no rows.
SELECT r.id,a.name_ar AS village,b.name_ar AS neighbor,r.distance_km,r.notes
FROM "Village_Relations" r JOIN "Villages" a ON a.id=r.village_id JOIN "Villages" b ON b.id=r.related_village_id ORDER BY r.id;
ROLLBACK;

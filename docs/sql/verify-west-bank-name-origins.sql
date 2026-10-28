-- Current state includes approved Ramin15/Tarqumiya31/Surif32 identities, 2026-10-28.
-- Retired source evidence remains archived by PCBS code; display notes were cleaned separately.
-- Use only the verified DBeaver connection 127.0.0.1:5433/qaryati_db.
-- Docker internal port is 5432; separately verify the external loopback mapping.
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
DO $$ BEGIN IF current_database()<>'qaryati_db' THEN RAISE EXCEPTION 'Wrong database'; END IF; END $$;
SELECT current_database(), current_setting('transaction_read_only');
WITH expected(id,name_origin) AS (VALUES
  (1,'توجد روايتان تفسّران اسم بيت فوريك بارتباطه بجماعة فينيقية، أو بأصل كنعاني يعني بيت العبادة.'),
  (2,'توجد تفسيرات تربط جماعين باجتماع العلماء أو الجيوش، وأخرى تربط جماعيل بعبارة آرامية تعني عين الإله.'),
  (3,'يُفسَّر اسم حوارة بالحُوّار، أي التراب الأبيض، في إشارة إلى طبيعة أرضها.'),
  (4,'توجد تفسيرات تربط إماتين بالمكان الأول أو المفضّل، وأهل الخير، والمكان المرتفع، ورواية أخرى عن أمتين سكنتا القرية.'),
  (5,'تربط رواية المجلس القروي اسم جيت بلفظ قيل إنه لاتيني ويعني بلد الزيت.'),
  (6,'يُرجّح تفسير كفر قدوم بالقرية المتقدمة أو الشرقية، وتُروى حكاية أخرى تربط الاسم بآلة القدوم وختان الخليل.'),
  (7,'توجد تفسيرات تربط اسم رمانة بثمرة الرمان، وأخرى تربطه بالآثار والزيتون الرومي القديم، دون حسم.'),
  (8,'تتعدد روايات اسم زبوبا بين لفظ قديم للذباب ونسبته إلى زنوبيا أو زبيبة، دون حسم.'),
  (9,'يُقال إن اسم الجلمة يعني الموضع المرتفع قليلًا، في ارتباط بطبيعة موقع القرية.'),
  (10,'تُروى رواية تنسب اسم بردلة إلى أمير قديم اسمه بردويل، ارتبط اسمه بالمنطقة.'),
  (11,'يُقال إن اسم عين البيضا مرتبط بعين ماء كانت تجري في القرية قديمًا.'),
  (12,'يُرجّح ارتباط تياسير بموقع قديم قيل إن اسمه يعني السعيد، دون إثبات واضح لتحول الاسم.'),
  (13,'توجد تفسيرات تربط كفر اللبد بكثافة الأشجار أو الإقامة بالأرض، وأخرى تفسّر اللفظ باللباد النسيجي.'),
  (14,'يُذكر أن اسم كفا يعني «لوى وجنى»، وفق تفسير ورد في دراسة تاريخية.'),
  (15,'يُفسَّر الاسم بالسريانية بمعنى الأماكن العالية والمشرفة، وتربطه رواية أخرى بشخص يُدعى رابن، دون حسم تاريخي.'),
  (16,'توجد تفسيرات تربط دير إستيا بلفظ سرياني يعني الحائط، أو بلقب شيخ صنعة أو قائد، دون حسم.'),
  (17,'تتعدد تفسيرات اسم مردا بين المكان الحصين والتمرد والأرض الرملية المنبسطة، ولا يُحسم أحدها.'),
  (18,'تُروى حكاية تنسب اسم كفر الديك إلى رجل لُقّب بالديك واستقر في البلدة قديمًا.'),
  (19,'تُفسَّر بلعين في رواية بمعنى بلا عيون ماء، وتوجد رواية أخرى عن قائد روماني.'),
  (20,'تُروى حكاية عن امرأة اسمها نعمة يعترض عليها باحثون، ورواية أخرى تربط الاسم بقصر زعيم حمل الاسم نفسه.'),
  (21,'يُربط اسم بيت سيرا بمسار القوافل، ويُرجّح له أيضًا أصل آرامي، دون تفسير محسوم.'),
  (22,'يُقال إن اسم الجفتلك مأخوذ من لفظة تركية تعني المزرعة، وترتبط التسمية بالمصطلح الزراعي العثماني.'),
  (23,'توجد تفسيرات تربط فصايل بالخيول الأصيلة أو باسم فاسائيل، وأخرى تربطها بفصل نهر الأردن بين أراضي الغور.'),
  (24,'تُروى رواية تربط اسم الزبيدات بعشيرة الزبيدات التي قدم أفراد منها من منطقة بئر السبع.'),
  (25,'تُروى حكاية تربط بيت دقو بلقب الدقّاق وأحد شيوخ التصوف، دون توثيق مستقل حاسم.'),
  (26,'تُنسب تسمية القبيبة، بحسب رواية منشورة، إلى الأبنية ذات القباب في القرية.'),
  (27,'تُروى رواية تربط تسمية بيت سوريك بمغارة قديمة تحمل اسم القرية.'),
  (28,'تتعدد تفسيرات اسم بتير بين بيت الطير وحظيرة الغنم والجذر الدال على القطع، دون حسم.'),
  (29,'اسمها مشتق من «هورتوس» اللاتينية، ومعناها الحديقة.'),
  (30,'تُفسَّر وادي فوكين في رواية منشورة بوادي الشوك، عبر تحولات لغوية لم تُثبت بدراسة مستقلة.'),
  (31,'يُرجّح ارتباط الاسم بـ«تريكومياس» بمعنى القرى الثلاث، وهو تفسير منشور لم يُحسم تاريخيًا.'),
  (32,'توجد تفسيرات تربط الاسم بـ«سريفا» بمعنى سكّ الدراهم، أو بـ«سور الريف»؛ ولم يُحسم أصله.'),
  (33,'ورد اسم قلقس تاريخيًا بصيغة «خربة قلقس» في المصادر القديمة، ولم يُحسم أصل تسميتها.')
)
SELECT e.id,v.name_ar,e.name_origin AS expected,v.name_origin AS actual
FROM expected e FULL JOIN "Villages" v ON v.id=e.id
WHERE e.id IS NULL OR v.id IS NULL OR e.name_origin IS DISTINCT FROM v.name_origin;
-- Previous result must be empty. All checks below must be true.
SELECT count(*)=33 AS villages_ok, count(name_origin)=33 AS origins_ok,
 count(land_area)=33 AS land_count_ok, count(elevation)=33 AS elevation_count_ok,
 count(description)=33 AS description_count_ok, count(latitude)=33 AND count(longitude)=33 AS coordinates_ok,
 count(local_administration)=33 AS administrations_ok,
 array_agg(id ORDER BY id)=ARRAY(SELECT generate_series(1,33)) AS ids_ok,
 count(*) FILTER (WHERE name_origin IS NULL)=0 AS unknown_origins_ok FROM "Villages";
SELECT count(*)=11 AS governorates_ok FROM "Administrative_Areas" WHERE lower(area_type)='governorate';
SELECT administrative_area_id,count(*) FROM "Villages" GROUP BY administrative_area_id HAVING count(*)<>3;
-- Detailed origin citations now live in the manifest and sources-audit-20261028.json.
-- Source58's later publisher-content review is in source58-verification-20261028.json.
-- It supports the published naming account, not independently proven etymology or guaranteed live HTTP access.
-- Earlier notes/status remain archived in source-short-notes-20261028.json.
SELECT count(*)=92 AS sources_ok,
 count(*) FILTER (WHERE notes NOT LIKE '%https://%' AND cardinality(regexp_split_to_array(trim(notes), '\s+')) BETWEEN 3 AND 8)=92 AS concise_source_notes_ok
 FROM "Sources";
-- Qalqas33 is a recorded-name note; it reuses the historical-name source, not an etymology citation.
-- Origin-to-source matching is verified against field-level manifest evidence in
-- tests/villages/geography-enrichment.test.ts, not by searching presentation notes.
SELECT n.id FROM "Village_Names" n LEFT JOIN "Sources" s ON s.id=n.source_id
 WHERE n.source_id IS NOT NULL AND s.id IS NULL;
SELECT count(*)=13 AS relations_ok FROM "Village_Relations";
SELECT least(village_id,related_village_id),greatest(village_id,related_village_id),count(*)
 FROM "Village_Relations" GROUP BY 1,2 HAVING count(*)>1;
SELECT id FROM "Village_Relations" WHERE village_id=related_village_id;
SELECT count(*)=6 AS additional_names_ok,
 count(*) FILTER (WHERE name_type IN ('alternative_spelling','transliteration'))=5 AS variants_ok,
 count(*) FILTER (WHERE village_id=33 AND name='خربة قلقس' AND language='ar' AND name_type='historical' AND source_id IS NOT NULL)=1 AS historical_recorded_name_ok
 FROM "Village_Names";
SELECT id,name_ar,name_origin,land_area FROM "Villages" ORDER BY id;
ROLLBACK;

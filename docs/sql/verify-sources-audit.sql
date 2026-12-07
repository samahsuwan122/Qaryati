-- Read-only checks; connect explicitly to 127.0.0.1:5433/qaryati_db.
-- Original metadata audit: sources-audit-20261028.json.
-- Latest notes-only update and row comparisons: source-short-notes-20261028.json.
BEGIN READ ONLY;
SELECT current_database()='qaryati_db' AS database_ok;
SELECT count(*)=92 AS sources_ok, min(id)=1 AND max(id)=92 AS source_ids_ok,
 count(*) FILTER (WHERE publication_date IS NULL)=81 AS unknown_dates_ok,
 count(*) FILTER (WHERE cardinality(regexp_split_to_array(trim(notes), '\s+')) BETWEEN 3 AND 8
   AND notes !~ '[A-Za-z0-9{}\[\]]' AND notes NOT LIKE '%http%')=92 AS concise_notes_ok,
 count(*) FILTER (WHERE title LIKE 'Pilot replacement evidence:%')=0 AS no_placeholder_titles
 FROM "Sources";
SELECT source_url,count(*) FROM "Sources" GROUP BY source_url HAVING count(*)>1;
SELECT id,title,publisher,publication_date,accessed_at,notes FROM "Sources" ORDER BY id;
SELECT 'Village_Names' AS child,n.id FROM "Village_Names" n LEFT JOIN "Sources" s ON s.id=n.source_id WHERE n.source_id IS NOT NULL AND s.id IS NULL
UNION ALL SELECT 'Population_Records',n.id FROM "Population_Records" n LEFT JOIN "Sources" s ON s.id=n.source_id WHERE n.source_id IS NOT NULL AND s.id IS NULL
UNION ALL SELECT 'Historical_Events',n.id FROM "Historical_Events" n LEFT JOIN "Sources" s ON s.id=n.source_id WHERE n.source_id IS NOT NULL AND s.id IS NULL
UNION ALL SELECT 'Heritage_Items',n.id FROM "Heritage_Items" n LEFT JOIN "Sources" s ON s.id=n.source_id WHERE n.source_id IS NOT NULL AND s.id IS NULL
UNION ALL SELECT 'Agriculture',n.id FROM "Agriculture" n LEFT JOIN "Sources" s ON s.id=n.source_id WHERE n.source_id IS NOT NULL AND s.id IS NULL
UNION ALL SELECT 'Landmarks',n.id FROM "Landmarks" n LEFT JOIN "Sources" s ON s.id=n.source_id WHERE n.source_id IS NOT NULL AND s.id IS NULL
UNION ALL SELECT 'Facilities',n.id FROM "Facilities" n LEFT JOIN "Sources" s ON s.id=n.source_id WHERE n.source_id IS NOT NULL AND s.id IS NULL;
SELECT count(*)=33 AS villages_ok, count(land_area)=33 AS areas_ok, count(elevation)=33 AS elevations_ok FROM "Villages";
SELECT count(*)=13 AS relations_ok FROM "Village_Relations";
ROLLBACK;

WITH relations AS (
  SELECT relation.oid, relation.relname
  FROM pg_catalog.pg_class AS relation
  JOIN pg_catalog.pg_namespace AS namespace ON namespace.oid = relation.relnamespace
  WHERE namespace.nspname = 'amber_business' AND relation.relkind = 'r'
)
SELECT jsonb_build_object(
  'tables', (SELECT jsonb_agg(relname ORDER BY relname) FROM relations),
  'constraints', (SELECT jsonb_object_agg(relname, definitions) FROM (
    SELECT relname, jsonb_object_agg(conname, pg_get_constraintdef(constraint_row.oid)) AS definitions
    FROM relations JOIN pg_catalog.pg_constraint AS constraint_row ON conrelid = relations.oid GROUP BY relname
  ) AS grouped),
  'indexes', (SELECT jsonb_object_agg(indexname, indexdef) FROM pg_catalog.pg_indexes WHERE schemaname = 'amber_business'),
  'triggers', (SELECT jsonb_object_agg(tgname, pg_get_triggerdef(trigger_row.oid))
    FROM relations JOIN pg_catalog.pg_trigger AS trigger_row ON tgrelid = relations.oid WHERE NOT tgisinternal)
) AS schema_report;

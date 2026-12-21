INSERT INTO "FeatureFlag" (name, description, active)
SELECT 'interactive-export', 'Download a read-only interactive HTML archive from Account & Data', false
WHERE NOT EXISTS (SELECT 1 FROM "FeatureFlag" WHERE name = 'interactive-export');

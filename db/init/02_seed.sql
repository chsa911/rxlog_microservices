-- db/init/02_seed.sql

-- sample size rules illustrating ranges and banded height conditions
INSERT INTO size_rules (min_b, max_b, min_inc, max_inc, bands) VALUES
  (10.0, 12.0, TRUE, TRUE, '[
    {"condition":"lt","value":18.0,"prefix":"s"},
    {"condition":"gt","value":18.0,"prefix":"m"},
    {"condition":"eq","values":[18.0,18.5,19.0],"prefix":"s"}
  ]'),
  (12.1, 14.0, TRUE, TRUE, '[
    {"condition":"lt","value":20.0,"prefix":"m"},
    {"condition":"gt","value":20.0,"prefix":"l"}
  ]'),
  (14.1, 20.0, TRUE, TRUE, '[
    {"condition":"lt","value":24.0,"prefix":"l"},
    {"condition":"gt","value":24.0,"prefix":"xl"}
  ]');

-- seed a small pool of barcodes by series
INSERT INTO available_barcodes (barcode, rank) VALUES
  ('s-0001', 1), ('s-0002', 2), ('s-0003', 3),
  ('m-0001', 1), ('m-0002', 2), ('m-0003', 3),
  ('l-0001', 1), ('l-0002', 2), ('l-0003', 3),
  ('xl-0001', 1), ('xl-0002', 2), ('xl-0003', 3);

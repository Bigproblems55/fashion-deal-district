UPDATE "Product"
SET "description" = trim(
  regexp_replace(
    regexp_replace(
      "description",
      '\s*\(supplier\s+SKU\s*:\s*[^)]*\)',
      '',
      'gi'
    ),
    '\s+([.,])',
    '\1',
    'g'
  )
)
WHERE "description" ~* 'supplier\s+SKU';

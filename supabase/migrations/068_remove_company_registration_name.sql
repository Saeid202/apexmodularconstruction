DO $$
DECLARE
  old_company_name TEXT := '16481043 Canada Inc.';
BEGIN
  UPDATE page_contents
  SET content = replace(
    replace(
      replace(
        content,
        'Apex Modular Construction (' || old_company_name || ')',
        'Apex Modular Construction'
      ),
      '<strong>Legal Name:</strong> ' || old_company_name,
      '<strong>Business Name:</strong> Apex Modular Construction'
    ),
    old_company_name,
    'Apex Modular Construction'
  )
  WHERE content LIKE '%' || old_company_name || '%';
END;
$$;

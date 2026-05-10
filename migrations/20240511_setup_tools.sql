-- Setup a helper function to run raw SQL for schema analysis and maintenance
-- This is common in development environments for agents/admins
CREATE OR REPLACE FUNCTION run_sql(sql_query TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_result JSONB;
BEGIN
  EXECUTE 'SELECT jsonb_agg(t) FROM (' || sql_query || ') t' INTO v_result;
  RETURN v_result;
END;
$$;

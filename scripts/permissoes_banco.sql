\getenv senha_api DB_API_PASSWORD
\getenv senha_auditoria DB_AUDIT_PASSWORD
\getenv senha_admin PGPASSWORD

-- Os papéis são globais. Serializa o provisionamento se dois serviços iniciarem juntos.
SELECT pg_advisory_xact_lock(792906153);

SELECT current_user IN ('starlight_api', 'starlight_auditoria')
    OR :'senha_api' = ''
    OR :'senha_auditoria' = ''
    OR :'senha_api' IN (:'senha_auditoria', :'senha_admin')
    OR :'senha_auditoria' = :'senha_admin' AS credenciais_invalidas
\gset

\if :credenciais_invalidas
    DO $$ BEGIN
        RAISE EXCEPTION 'Configure credenciais distintas para administração, API e auditoria';
    END $$;
\endif

SELECT 'CREATE ROLE starlight_api'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'starlight_api')
\gexec

SELECT 'CREATE ROLE starlight_auditoria'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'starlight_auditoria')
\gexec

ALTER ROLE starlight_api LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS
    PASSWORD :'senha_api';
ALTER ROLE starlight_auditoria LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS
    PASSWORD :'senha_auditoria';

GRANT USAGE ON SCHEMA public TO starlight_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO starlight_api;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO starlight_api;
REVOKE ALL ON public.flyway_schema_history FROM starlight_api;

REVOKE ALL ON SCHEMA auditoria FROM PUBLIC, starlight_api;
REVOKE ALL ON auditoria.evento FROM PUBLIC, starlight_api;
GRANT USAGE ON SCHEMA auditoria TO starlight_auditoria;
GRANT INSERT, SELECT (id) ON auditoria.evento TO starlight_auditoria;

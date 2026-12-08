-- Apply as a single transaction with scripts/app-hub-migrate.mjs.
CREATE TABLE hub_organizations (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), slug text UNIQUE NOT NULL, name text NOT NULL);
INSERT INTO hub_organizations (slug,name) VALUES ('cel3-interactive','CEL3 Interactive');
CREATE TABLE hub_memberships (
 organization_id uuid REFERENCES hub_organizations(id), staff_id text NOT NULL,
 role text NOT NULL CHECK(role IN ('admin','developer','reviewer','analyst')), PRIMARY KEY(organization_id,staff_id)
);
CREATE TABLE hub_applications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES hub_organizations(id),
 slug text UNIQUE NOT NULL CHECK(slug ~ '^[a-z0-9][a-z0-9-]{0,79}$'), name text NOT NULL, subtitle text NOT NULL DEFAULT '',
 description text NOT NULL DEFAULT '', publisher text NOT NULL DEFAULT 'CEL3 Interactive', category text NOT NULL DEFAULT 'Utilities',
 platform text NOT NULL CHECK(platform IN ('android','web')), visibility text NOT NULL DEFAULT 'private' CHECK(visibility IN ('public','private','internal')),
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','available','beta','coming_soon','discontinued','archived')),
 launch_url text, support_url text, privacy_url text, documentation_url text, icon_url text,
 features jsonb NOT NULL DEFAULT '[]', screenshots jsonb NOT NULL DEFAULT '[]', video_url text,
 package_name text CHECK(package_name ~ '^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$'),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(id,organization_id)
);
CREATE TABLE hub_signing_identities (
 application_id uuid NOT NULL REFERENCES hub_applications(id), sha256 text NOT NULL CHECK(sha256 ~ '^[a-f0-9]{64}$'),
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(application_id,sha256)
);
CREATE TABLE hub_releases (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), application_id uuid NOT NULL REFERENCES hub_applications(id),
 platform text NOT NULL DEFAULT 'android' CHECK(platform='android'), version_name text NOT NULL,
 version_code bigint NOT NULL CHECK(version_code BETWEEN 1 AND 2100000000),
 channel text NOT NULL DEFAULT 'internal' CHECK(channel IN ('internal','alpha','beta','stable','enterprise')),
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','uploading','validation_pending','validating','validation_failed','awaiting_approval','approved','scheduled','published','superseded','withdrawn','archived')),
 release_notes jsonb NOT NULL DEFAULT '[]', required boolean NOT NULL DEFAULT false, minimum_app_version bigint NOT NULL DEFAULT 0,
 minimum_sdk integer CHECK(minimum_sdk BETWEEN 1 AND 10000), architectures jsonb NOT NULL DEFAULT '[]',
 created_by text NOT NULL, approved_by text, published_at timestamptz, scheduled_at timestamptz, withdrawn_at timestamptz, withdrawal_reason text,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(application_id,platform,version_code)
);
CREATE INDEX hub_releases_discovery ON hub_releases(application_id,channel,version_code DESC) WHERE status='published';
CREATE TABLE hub_release_channels (
 release_id uuid NOT NULL REFERENCES hub_releases(id), channel text NOT NULL CHECK(channel IN ('internal','alpha','beta','stable','enterprise')),
 PRIMARY KEY(release_id,channel), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE FUNCTION hub_initial_channel() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO hub_release_channels(release_id,channel) VALUES(NEW.id,NEW.channel);
 RETURN NEW;
END $$;
CREATE TRIGGER hub_release_initial_channel AFTER INSERT ON hub_releases FOR EACH ROW EXECUTE FUNCTION hub_initial_channel();
CREATE TABLE hub_artifacts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), release_id uuid UNIQUE NOT NULL REFERENCES hub_releases(id),
 pathname text UNIQUE NOT NULL, filename text NOT NULL, size_bytes bigint NOT NULL CHECK(size_bytes BETWEEN 1 AND 536870912),
 storage_url text, sha256 text CHECK(sha256 ~ '^[a-f0-9]{64}$'), signing_sha256 text CHECK(signing_sha256 ~ '^[a-f0-9]{64}$'),
 package_name text, validated boolean NOT NULL DEFAULT false, uploaded_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE hub_validation_jobs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), release_id uuid UNIQUE NOT NULL REFERENCES hub_releases(id),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','running','passed','failed')), claim_token_hash text,
 claimed_by uuid, lease_until timestamptz, result jsonb, created_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz
);
CREATE TABLE hub_api_keys (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES hub_organizations(id),
 application_id uuid, name text NOT NULL, token_hash text UNIQUE NOT NULL, scopes text[] NOT NULL,
 channels text[] NOT NULL DEFAULT ARRAY['internal'], expires_at timestamptz NOT NULL, revoked_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(application_id,organization_id) REFERENCES hub_applications(id,organization_id)
);
CREATE TABLE hub_audit (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, organization_id uuid NOT NULL REFERENCES hub_organizations(id),
 actor text NOT NULL, action text NOT NULL, entity_id text NOT NULL, detail jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hub_audit_org_time ON hub_audit(organization_id,created_at DESC);
CREATE TABLE hub_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, application_id uuid NOT NULL REFERENCES hub_applications(id),
 release_id uuid REFERENCES hub_releases(id), kind text NOT NULL CHECK(kind IN ('download_started','update_check','update_available','install_reported','update_reported')),
 size_bytes bigint NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hub_events_app_time ON hub_events(application_id,created_at DESC);
CREATE TABLE hub_rate_limits (bucket text PRIMARY KEY, window_start timestamptz NOT NULL DEFAULT now(), attempts integer NOT NULL DEFAULT 1);
CREATE TABLE hub_media (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), application_id uuid NOT NULL REFERENCES hub_applications(id), pathname text UNIQUE NOT NULL,
 kind text NOT NULL CHECK(kind IN ('icon','screenshot')), content_type text NOT NULL CHECK(content_type IN ('image/png','image/jpeg','image/webp')),
 size_bytes integer NOT NULL CHECK(size_bytes BETWEEN 1 AND 10000000), uploaded_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);

-- Protected data cannot be changed through a second API or accidental direct update.
CREATE FUNCTION hub_guard_release() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Release history cannot be deleted'; END IF;
 IF OLD.status IN ('approved','scheduled','published','superseded','withdrawn','archived') AND
   (to_jsonb(NEW) - ARRAY['status','published_at','scheduled_at','withdrawn_at','withdrawal_reason']) IS DISTINCT FROM
   (to_jsonb(OLD) - ARRAY['status','published_at','scheduled_at','withdrawn_at','withdrawal_reason']) THEN
   RAISE EXCEPTION 'Approved release metadata is immutable';
 END IF;
 IF NEW.status IS DISTINCT FROM OLD.status AND NOT (
   (OLD.status='draft' AND NEW.status='uploading') OR
   (OLD.status='uploading' AND NEW.status='validation_pending') OR
   (OLD.status='validation_pending' AND NEW.status='validating') OR
   (OLD.status='validating' AND NEW.status IN ('awaiting_approval','validation_failed')) OR
   (OLD.status='awaiting_approval' AND NEW.status='approved') OR
   (OLD.status='approved' AND NEW.status IN ('scheduled','published')) OR
   (OLD.status='scheduled' AND NEW.status IN ('published','withdrawn')) OR
   (OLD.status='published' AND NEW.status IN ('withdrawn','superseded')) OR
   (OLD.status='superseded' AND NEW.status='withdrawn') OR
   (OLD.status IN ('draft','validation_failed','withdrawn') AND NEW.status='archived')
 ) THEN RAISE EXCEPTION 'Invalid release transition'; END IF;
 IF NEW.status IN ('approved','scheduled','published') AND NOT EXISTS (
   SELECT 1 FROM hub_artifacts a JOIN hub_applications p ON p.id=NEW.application_id
   JOIN hub_signing_identities s ON s.application_id=p.id AND s.sha256=a.signing_sha256
   WHERE a.release_id=NEW.id AND a.validated AND a.package_name=p.package_name AND a.sha256 IS NOT NULL
 ) THEN RAISE EXCEPTION 'Trusted validated artifact required'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER hub_release_guard BEFORE UPDATE OR DELETE ON hub_releases FOR EACH ROW EXECUTE FUNCTION hub_guard_release();
CREATE FUNCTION hub_guard_artifact() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='DELETE' OR OLD.validated OR EXISTS(SELECT 1 FROM hub_releases WHERE id=OLD.release_id AND status NOT IN ('uploading','validating')) THEN
  RAISE EXCEPTION 'Artifact is immutable';
 END IF;
 IF NEW.pathname<>OLD.pathname OR NEW.release_id<>OLD.release_id OR NEW.size_bytes<>OLD.size_bytes OR NEW.filename<>OLD.filename THEN RAISE EXCEPTION 'Artifact reservation is immutable'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER hub_artifact_guard BEFORE UPDATE OR DELETE ON hub_artifacts FOR EACH ROW EXECUTE FUNCTION hub_guard_artifact();
CREATE FUNCTION hub_guard_application() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (NEW.package_name IS DISTINCT FROM OLD.package_name OR NEW.platform<>OLD.platform OR NEW.organization_id<>OLD.organization_id)
 AND EXISTS(SELECT 1 FROM hub_releases WHERE application_id=OLD.id) THEN RAISE EXCEPTION 'Application identity is locked after first release'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER hub_application_guard BEFORE UPDATE ON hub_applications FOR EACH ROW EXECUTE FUNCTION hub_guard_application();
CREATE FUNCTION hub_audit_change() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE org uuid;
BEGIN
 IF TG_TABLE_NAME='hub_applications' THEN org:=NEW.organization_id;
 ELSE SELECT organization_id INTO org FROM hub_applications WHERE id=NEW.application_id; END IF;
 INSERT INTO hub_audit(organization_id,actor,action,entity_id,detail)
 VALUES(org,coalesce(nullif(current_setting('hub.actor',true),''),'database'),TG_TABLE_NAME||'.'||lower(TG_OP),NEW.id::text,
 CASE WHEN TG_TABLE_NAME='hub_releases' THEN jsonb_build_object('status',NEW.status) ELSE '{}'::jsonb END);
 RETURN NEW;
END $$;
CREATE TRIGGER hub_application_audit AFTER INSERT OR UPDATE ON hub_applications FOR EACH ROW EXECUTE FUNCTION hub_audit_change();
CREATE TRIGGER hub_release_audit AFTER INSERT OR UPDATE ON hub_releases FOR EACH ROW EXECUTE FUNCTION hub_audit_change();
INSERT INTO hub_applications(organization_id,slug,name,subtitle,description,category,platform,visibility,status)
 SELECT id,'project-bounce','Project Bounce','Performance Lab',
 'Personal athletic development, workout tracking, recovery monitoring and performance analytics.',
 'Health & Fitness','android','internal','draft' FROM hub_organizations WHERE slug='cel3-interactive';

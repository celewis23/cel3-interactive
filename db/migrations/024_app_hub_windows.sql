ALTER TABLE hub_applications DROP CONSTRAINT hub_applications_platform_check;
ALTER TABLE hub_applications ADD CONSTRAINT hub_applications_platform_check CHECK(platform IN ('android','web','windows'));
ALTER TABLE hub_releases DROP CONSTRAINT hub_releases_platform_check;
ALTER TABLE hub_releases ADD CONSTRAINT hub_releases_platform_check CHECK(platform IN ('android','windows'));
ALTER TABLE hub_releases ADD COLUMN minimum_windows_build integer CHECK(minimum_windows_build BETWEEN 10240 AND 1000000);
ALTER TABLE hub_artifacts ADD COLUMN validation_metadata jsonb NOT NULL DEFAULT '{}';

-- Keep Android's certificate requirement intact. Windows MSI packages have their
-- own validator; publisher authentication always comes from the pinned Hub key.
CREATE OR REPLACE FUNCTION hub_guard_release() RETURNS trigger LANGUAGE plpgsql AS $$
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
   WHERE a.release_id=NEW.id AND a.validated AND a.package_name=p.package_name AND a.sha256 IS NOT NULL
   AND (
     (NEW.platform='android' AND EXISTS(SELECT 1 FROM hub_signing_identities s WHERE s.application_id=p.id AND s.sha256=a.signing_sha256))
     OR (NEW.platform='windows' AND p.platform='windows'
       AND a.validation_metadata->>'platform'='windows'
       AND a.validation_metadata->>'installerFormat'='msi'
       AND a.validation_metadata->>'payloadVerified'='true'
       AND a.validation_metadata->>'publisherProtection'='hub_manifest'
       AND NEW.minimum_windows_build IS NOT NULL
       AND (
         (a.validation_metadata->>'authenticodeStatus'='valid' AND (NOT EXISTS(SELECT 1 FROM hub_signing_identities s WHERE s.application_id=p.id) OR EXISTS(SELECT 1 FROM hub_signing_identities s WHERE s.application_id=p.id AND s.sha256=a.signing_sha256)))
         OR (a.validation_metadata->>'authenticodeStatus'='unsigned' AND a.signing_sha256 IS NULL AND NOT EXISTS(SELECT 1 FROM hub_signing_identities s WHERE s.application_id=p.id))
       )
     )
   )
 ) THEN RAISE EXCEPTION 'Trusted validated artifact required'; END IF;
 RETURN NEW;
END $$;

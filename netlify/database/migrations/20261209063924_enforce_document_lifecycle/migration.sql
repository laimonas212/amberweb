REVOKE ALL ON SCHEMA amber_business FROM PUBLIC;
--> statement-breakpoint
CREATE FUNCTION amber_business.touch_updated_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  NEW.updated_at := clock_timestamp();
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER providers_touch BEFORE UPDATE ON amber_business.providers
  FOR EACH ROW EXECUTE FUNCTION amber_business.touch_updated_at();
--> statement-breakpoint
CREATE TRIGGER clients_touch BEFORE UPDATE ON amber_business.clients
  FOR EACH ROW EXECUTE FUNCTION amber_business.touch_updated_at();
--> statement-breakpoint
CREATE TRIGGER services_touch BEFORE UPDATE ON amber_business.services
  FOR EACH ROW EXECUTE FUNCTION amber_business.touch_updated_at();
--> statement-breakpoint
CREATE TRIGGER invoice_sequences_touch BEFORE UPDATE ON amber_business.invoice_sequences
  FOR EACH ROW EXECUTE FUNCTION amber_business.touch_updated_at();
--> statement-breakpoint
CREATE TRIGGER contract_templates_touch BEFORE UPDATE ON amber_business.contract_templates
  FOR EACH ROW EXECUTE FUNCTION amber_business.touch_updated_at();
--> statement-breakpoint
CREATE FUNCTION amber_business.guard_invoice() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE
  issuer amber_business.providers%ROWTYPE;
  customer amber_business.clients%ROWTYPE;
  issue_year integer;
  sequence_year integer;
  allocated bigint;
  candidate text;
  number_format text;
  item_count bigint;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'draft' THEN
      RAISE EXCEPTION 'Issued invoices cannot be deleted' USING ERRCODE = '23514';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.id <> OLD.id OR NEW.created_at <> OLD.created_at THEN
      RAISE EXCEPTION 'Invoice identity cannot change' USING ERRCODE = '23514';
    END IF;
    NEW.updated_at := clock_timestamp();
    IF OLD.status <> 'draft' THEN
      IF (to_jsonb(NEW) - '{status,pdf_file_id,updated_at}'::text[])
          IS DISTINCT FROM (to_jsonb(OLD) - '{status,pdf_file_id,updated_at}'::text[])
        OR NOT (NEW.status = OLD.status
          OR (OLD.status = 'issued' AND NEW.status IN ('paid', 'cancelled'))) THEN
        RAISE EXCEPTION 'Issued invoice content is immutable or the status change is invalid' USING ERRCODE = '23514';
      END IF;
      RETURN NEW;
    END IF;
  ELSIF NEW.status <> 'draft' THEN
    RAISE EXCEPTION 'Create a draft before issuing an invoice' USING ERRCODE = '23514';
  END IF;

  IF NEW.status = 'draft' THEN
    IF NEW.numbering_type = 'custom' AND NEW.invoice_number IS NOT NULL THEN
      PERFORM 1 FROM amber_business.providers WHERE id = NEW.provider_id FOR NO KEY UPDATE;
    ELSIF NEW.numbering_type = 'automatic' AND (NEW.provider_snapshot IS NOT NULL OR NEW.client_snapshot IS NOT NULL) THEN
      RAISE EXCEPTION 'Automatic invoices capture their snapshots when issued' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status <> 'issued' THEN
    RAISE EXCEPTION 'A draft can only transition to issued' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO STRICT issuer FROM amber_business.providers WHERE id = NEW.provider_id FOR NO KEY UPDATE;
  SELECT * INTO STRICT customer FROM amber_business.clients WHERE id = NEW.client_id FOR SHARE;
  SELECT count(*), coalesce(sum(line_subtotal), 0), coalesce(sum(line_vat), 0)
    INTO item_count, NEW.subtotal, NEW.vat_total FROM amber_business.invoice_items WHERE invoice_id = NEW.id;
  IF item_count = 0 THEN
    RAISE EXCEPTION 'An invoice requires at least one line item' USING ERRCODE = '23514';
  END IF;
  NEW.total := NEW.subtotal + NEW.vat_total;
  NEW.due_date := coalesce(NEW.due_date, NEW.issue_date + issuer.default_payment_days);
  NEW.show_logo := coalesce(NEW.show_logo, issuer.default_show_logo);
  NEW.issued_at := clock_timestamp();

  IF NEW.numbering_type = 'automatic' THEN
    IF NOT issuer.is_active OR NEW.invoice_number IS NOT NULL
      OR NEW.provider_snapshot IS NOT NULL OR NEW.client_snapshot IS NOT NULL THEN
      RAISE EXCEPTION 'Automatic issuance requires an active provider and database-generated number and snapshots' USING ERRCODE = '23514';
    END IF;
    IF NEW.issue_date NOT BETWEEN date '0001-01-01' AND date '9999-12-31' THEN
      RAISE EXCEPTION 'Invoice issue date is outside the supported range' USING ERRCODE = '23514';
    END IF;
    issue_year := extract(year FROM NEW.issue_date)::integer;
    sequence_year := CASE WHEN issuer.reset_numbering_yearly THEN issue_year ELSE 0 END;
    number_format := issuer.invoice_number_format;
    IF right(issuer.invoice_prefix, 1) = '-' THEN
      number_format := replace(number_format, 'PREFIX-', 'PREFIX');
    END IF;
    LOOP
      INSERT INTO amber_business.invoice_sequences AS counter (provider_id, year, next_number)
        VALUES (NEW.provider_id, sequence_year, 2)
        ON CONFLICT (provider_id, year) DO UPDATE SET next_number = counter.next_number + 1
        RETURNING next_number - 1 INTO allocated;
      candidate := replace(replace(replace(number_format, 'YYYY', lpad(issue_year::text, 4, '0')),
        'NNN', lpad(allocated::text, greatest(3, length(allocated::text)), '0')), 'PREFIX', issuer.invoice_prefix);
      EXIT WHEN NOT EXISTS (SELECT 1 FROM amber_business.invoices
        WHERE provider_id = NEW.provider_id AND invoice_number = candidate);
    END LOOP;
    NEW.invoice_number := candidate;
  END IF;

  NEW.provider_snapshot := coalesce(NEW.provider_snapshot, jsonb_build_object(
    'name', issuer.name, 'business_name', issuer.business_name, 'business_code', issuer.business_code,
    'vat_code', issuer.vat_code, 'activity_type', issuer.activity_type, 'address', issuer.address,
    'email', issuer.email, 'phone', issuer.phone, 'bank_name', issuer.bank_name,
    'bank_account', issuer.bank_account, 'logo_url', issuer.logo_url));
  NEW.client_snapshot := coalesce(NEW.client_snapshot, jsonb_build_object(
    'client_type', customer.client_type, 'name', customer.name, 'business_code', customer.business_code,
    'vat_code', customer.vat_code, 'address', customer.address, 'email', customer.email, 'phone', customer.phone));
  IF coalesce(btrim(NEW.provider_snapshot ->> 'name'), '') = ''
      OR coalesce(btrim(NEW.client_snapshot ->> 'name'), '') = '' THEN
    RAISE EXCEPTION 'Invoice snapshots require party names' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER invoices_guard BEFORE INSERT OR UPDATE OR DELETE ON amber_business.invoices
  FOR EACH ROW EXECUTE FUNCTION amber_business.guard_invoice();
--> statement-breakpoint
CREATE FUNCTION amber_business.guard_invoice_item() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE
  parent_id uuid;
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.invoice_id <> OLD.invoice_id OR NEW.id <> OLD.id OR NEW.created_at <> OLD.created_at) THEN
    RAISE EXCEPTION 'Invoice item ownership and identity cannot change' USING ERRCODE = '23514';
  END IF;
  parent_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.invoice_id ELSE NEW.invoice_id END;
  UPDATE amber_business.invoices SET updated_at = clock_timestamp() WHERE id = parent_id AND status = 'draft';
  IF NOT FOUND AND (TG_OP <> 'DELETE' OR EXISTS (SELECT 1 FROM amber_business.invoices WHERE id = parent_id)) THEN
    RAISE EXCEPTION 'Only draft invoice items can change' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER invoice_items_guard BEFORE INSERT OR UPDATE OR DELETE ON amber_business.invoice_items
  FOR EACH ROW EXECUTE FUNCTION amber_business.guard_invoice_item();
--> statement-breakpoint
CREATE FUNCTION amber_business.guard_invoice_email() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Invoice email history cannot be deleted' USING ERRCODE = '23514';
  ELSIF TG_OP = 'INSERT' THEN
    PERFORM 1 FROM amber_business.invoices WHERE id = NEW.invoice_id AND status IN ('issued', 'paid') FOR SHARE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Email attempts require an issued or paid invoice' USING ERRCODE = '23514';
    END IF;
  ELSIF OLD.status <> 'pending' OR NEW.status NOT IN ('sent', 'failed')
    OR (to_jsonb(NEW) - '{status,external_message_id,error_message,sent_at}'::text[])
      IS DISTINCT FROM (to_jsonb(OLD) - '{status,external_message_id,error_message,sent_at}'::text[]) THEN
    RAISE EXCEPTION 'Only a pending email attempt can be completed' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER invoice_emails_guard BEFORE INSERT OR UPDATE OR DELETE ON amber_business.invoice_emails
  FOR EACH ROW EXECUTE FUNCTION amber_business.guard_invoice_email();
--> statement-breakpoint
CREATE FUNCTION amber_business.guard_template_version() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.sealed_at IS NOT NULL THEN
      RAISE EXCEPTION 'Sealed template versions cannot be deleted' USING ERRCODE = '23514';
    END IF;
    RETURN OLD;
  ELSIF TG_OP = 'INSERT' THEN
    IF NEW.sealed_at IS NOT NULL THEN
      RAISE EXCEPTION 'Create the template version before sealing it' USING ERRCODE = '23514';
    END IF;
  ELSE
    IF OLD.sealed_at IS NOT NULL OR NEW.id <> OLD.id OR NEW.template_id <> OLD.template_id
      OR NEW.version_number <> OLD.version_number OR NEW.created_at <> OLD.created_at THEN
      RAISE EXCEPTION 'Template version identity and sealed content cannot change' USING ERRCODE = '23514';
    END IF;
    NEW.updated_at := clock_timestamp();
    IF NEW.sealed_at IS NOT NULL THEN NEW.sealed_at := clock_timestamp(); END IF;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER template_versions_guard BEFORE INSERT OR UPDATE OR DELETE ON amber_business.contract_template_versions
  FOR EACH ROW EXECUTE FUNCTION amber_business.guard_template_version();
--> statement-breakpoint
CREATE FUNCTION amber_business.guard_template_field() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE
  version_id uuid;
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.template_version_id <> OLD.template_version_id OR NEW.id <> OLD.id) THEN
    RAISE EXCEPTION 'Template field ownership and identity cannot change' USING ERRCODE = '23514';
  END IF;
  version_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.template_version_id ELSE NEW.template_version_id END;
  UPDATE amber_business.contract_template_versions SET updated_at = clock_timestamp() WHERE id = version_id AND sealed_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only unsealed template fields can change' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER template_fields_guard BEFORE INSERT OR UPDATE OR DELETE ON amber_business.contract_template_fields
  FOR EACH ROW EXECUTE FUNCTION amber_business.guard_template_field();
--> statement-breakpoint
CREATE FUNCTION amber_business.guard_contract() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'draft' THEN
      RAISE EXCEPTION 'Finalized contracts cannot be deleted' USING ERRCODE = '23514';
    END IF;
    RETURN OLD;
  ELSIF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'draft' THEN
      RAISE EXCEPTION 'Create a draft before finalizing a contract' USING ERRCODE = '23514';
    END IF;
  ELSE
    IF NEW.id <> OLD.id OR NEW.created_at <> OLD.created_at THEN
      RAISE EXCEPTION 'Contract identity cannot change' USING ERRCODE = '23514';
    END IF;
    NEW.updated_at := clock_timestamp();
    IF OLD.status <> 'draft' THEN
      IF (to_jsonb(NEW) - '{status,pdf_file_id,updated_at}'::text[])
          IS DISTINCT FROM (to_jsonb(OLD) - '{status,pdf_file_id,updated_at}'::text[])
        OR NOT (NEW.status = OLD.status OR (OLD.status = 'final' AND NEW.status IN ('signed', 'cancelled'))) THEN
        RAISE EXCEPTION 'Finalized contract content is immutable or the status change is invalid' USING ERRCODE = '23514';
      END IF;
      RETURN NEW;
    ELSIF NEW.status NOT IN ('draft', 'final') THEN
      RAISE EXCEPTION 'A draft contract can only transition to final' USING ERRCODE = '23514';
    END IF;
  END IF;

  PERFORM 1 FROM amber_business.contract_template_versions
    WHERE id = NEW.template_version_id AND template_id = NEW.template_id AND sealed_at IS NOT NULL FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Contracts require a sealed version of the selected template' USING ERRCODE = '23514';
  END IF;
  IF NEW.status = 'final' AND EXISTS (
    SELECT 1 FROM amber_business.contract_template_fields AS field
      WHERE field.template_version_id = NEW.template_version_id AND field.is_required
        AND (jsonb_typeof(NEW.field_values -> field.field_key) NOT IN ('string', 'number')
          OR coalesce(btrim(NEW.field_values ->> field.field_key), '') = '')
  ) THEN
    RAISE EXCEPTION 'Required contract fields must be populated before finalization' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER contracts_guard BEFORE INSERT OR UPDATE OR DELETE ON amber_business.contracts
  FOR EACH ROW EXECUTE FUNCTION amber_business.guard_contract();
--> statement-breakpoint
CREATE FUNCTION amber_business.guard_document_file() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'File versions cannot be changed or deleted' USING ERRCODE = '23514';
  END IF;
  IF NEW.document_type = 'invoice' THEN
    PERFORM 1 FROM amber_business.invoices WHERE id = NEW.document_id AND status <> 'draft' FOR SHARE;
  ELSE
    PERFORM 1 FROM amber_business.contracts WHERE id = NEW.document_id AND status <> 'draft' FOR SHARE;
  END IF;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Document files require a finalized owner' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER document_files_guard BEFORE INSERT OR UPDATE OR DELETE ON amber_business.document_files
  FOR EACH ROW EXECUTE FUNCTION amber_business.guard_document_file();
--> statement-breakpoint
CREATE FUNCTION amber_business.guard_pdf_pointer() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF NEW.pdf_file_id IS NOT DISTINCT FROM OLD.pdf_file_id THEN RETURN NEW; END IF;
  IF NEW.pdf_file_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM amber_business.document_files AS candidate
      LEFT JOIN amber_business.document_files AS previous ON previous.id = OLD.pdf_file_id
      WHERE candidate.id = NEW.pdf_file_id AND candidate.mime_type = 'application/pdf'
        AND (previous.id IS NULL OR candidate.version > previous.version)
  ) THEN
    RAISE EXCEPTION 'A PDF can only be set to a new PDF version' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER invoices_pdf_guard BEFORE UPDATE OF pdf_file_id ON amber_business.invoices
  FOR EACH ROW EXECUTE FUNCTION amber_business.guard_pdf_pointer();
--> statement-breakpoint
CREATE TRIGGER contracts_pdf_guard BEFORE UPDATE OF pdf_file_id ON amber_business.contracts
  FOR EACH ROW EXECUTE FUNCTION amber_business.guard_pdf_pointer();
--> statement-breakpoint
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA amber_business FROM PUBLIC;

CREATE SCHEMA "amber_business";
--> statement-breakpoint
CREATE TYPE "amber_business"."client_type" AS ENUM('individual', 'company');--> statement-breakpoint
CREATE TYPE "amber_business"."contract_status" AS ENUM('draft', 'final', 'signed', 'cancelled');--> statement-breakpoint
CREATE TYPE "amber_business"."document_type" AS ENUM('invoice', 'contract');--> statement-breakpoint
CREATE TYPE "amber_business"."email_status" AS ENUM('pending', 'sent', 'failed');--> statement-breakpoint
CREATE TYPE "amber_business"."template_field_type" AS ENUM('text', 'textarea', 'number', 'date', 'email', 'select');--> statement-breakpoint
CREATE TYPE "amber_business"."invoice_status" AS ENUM('draft', 'issued', 'paid', 'cancelled');--> statement-breakpoint
CREATE TYPE "amber_business"."numbering_type" AS ENUM('automatic', 'custom');--> statement-breakpoint
CREATE TABLE "amber_business"."clients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"client_type" "amber_business"."client_type" NOT NULL,
	"name" text NOT NULL,
	"business_code" text,
	"vat_code" text,
	"address" text,
	"email" text,
	"phone" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clients_name_valid" CHECK (btrim("name") <> '')
);
--> statement-breakpoint
CREATE TABLE "amber_business"."contract_template_fields" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"template_version_id" uuid NOT NULL,
	"field_key" text NOT NULL,
	"field_label" text NOT NULL,
	"field_type" "amber_business"."template_field_type" NOT NULL,
	"is_required" boolean DEFAULT false NOT NULL,
	"default_value" text,
	"options" jsonb,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "template_fields_version_key" UNIQUE("template_version_id","field_key"),
	CONSTRAINT "template_fields_shape_valid" CHECK ("field_key" ~ '^[a-z][a-z0-9_]*$' and btrim("field_label") <> '' and "sort_order" >= 0
		and case when "field_type" = 'select' then
			case when jsonb_typeof("options") = 'array' then jsonb_array_length("options") > 0 else false end
		else "options" is null end)
);
--> statement-breakpoint
CREATE TABLE "amber_business"."contract_template_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"template_id" uuid NOT NULL,
	"version_number" integer NOT NULL,
	"original_html" text NOT NULL,
	"editor_json" jsonb,
	"sealed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "template_versions_number_key" UNIQUE("template_id","version_number"),
	CONSTRAINT "template_versions_owner_key" UNIQUE("template_id","id"),
	CONSTRAINT "template_versions_content_valid" CHECK ("version_number" > 0 and btrim("original_html") <> '')
);
--> statement-breakpoint
CREATE TABLE "amber_business"."contract_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" text NOT NULL,
	"description" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contract_templates_name_valid" CHECK (btrim("name") <> '')
);
--> statement-breakpoint
CREATE TABLE "amber_business"."contracts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"provider_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"template_id" uuid NOT NULL,
	"template_version_id" uuid NOT NULL,
	"contract_number" text,
	"contract_date" date NOT NULL,
	"status" "amber_business"."contract_status" DEFAULT 'draft'::"amber_business"."contract_status" NOT NULL,
	"field_values" jsonb DEFAULT '{}' NOT NULL,
	"final_html" text,
	"pdf_file_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contracts_provider_number_key" UNIQUE("provider_id","contract_number"),
	CONSTRAINT "contracts_shape_valid" CHECK (jsonb_typeof("field_values") = 'object'
		and ("contract_number" is null or ("contract_number" = btrim("contract_number") and length("contract_number") between 1 and 128))
		and "contract_date" between date '0001-01-01' and date '9999-12-31'
		and case when "status" = 'draft' then "pdf_file_id" is null
		else "contract_number" is not null and coalesce(btrim("final_html"), '') <> '' end)
);
--> statement-breakpoint
CREATE TABLE "amber_business"."document_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"document_type" "amber_business"."document_type" NOT NULL,
	"document_id" uuid NOT NULL,
	"invoice_id" uuid GENERATED ALWAYS AS (case when document_type = 'invoice' then document_id end) STORED,
	"contract_id" uuid GENERATED ALWAYS AS (case when document_type = 'contract' then document_id end) STORED,
	"file_name" text NOT NULL,
	"storage_path" text NOT NULL UNIQUE,
	"mime_type" text NOT NULL,
	"file_size" bigint NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "document_files_version_key" UNIQUE("document_type","document_id","version"),
	CONSTRAINT "document_files_invoice_owner_key" UNIQUE("invoice_id","id"),
	CONSTRAINT "document_files_contract_owner_key" UNIQUE("contract_id","id"),
	CONSTRAINT "document_files_metadata_valid" CHECK (btrim("file_name") <> '' and btrim("storage_path") <> ''
		and btrim("mime_type") <> '' and "file_size" > 0 and "version" > 0)
);
--> statement-breakpoint
CREATE TABLE "amber_business"."invoice_emails" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"invoice_id" uuid NOT NULL,
	"recipient_email" text NOT NULL,
	"subject" text NOT NULL,
	"message" text NOT NULL,
	"provider_name" text NOT NULL,
	"external_message_id" text,
	"status" "amber_business"."email_status" DEFAULT 'pending'::"amber_business"."email_status" NOT NULL,
	"error_message" text,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invoice_emails_status_valid" CHECK (btrim("recipient_email") <> '' and btrim("provider_name") <> ''
		and ("status" = 'sent') = ("sent_at" is not null)
		and ("status" <> 'failed' or coalesce(btrim("error_message"), '') <> ''))
);
--> statement-breakpoint
CREATE TABLE "amber_business"."invoice_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"invoice_id" uuid NOT NULL,
	"service_id" uuid,
	"description" text NOT NULL,
	"quantity" numeric(18,4) NOT NULL,
	"unit" text NOT NULL,
	"unit_price" numeric(18,4) NOT NULL,
	"discount" numeric(7,4) DEFAULT '0' NOT NULL,
	"vat_rate" numeric(7,4) DEFAULT '0' NOT NULL,
	"vat_exempt" boolean DEFAULT false NOT NULL,
	"line_subtotal" numeric(18,2) GENERATED ALWAYS AS (round(quantity * unit_price * (100 - discount) * 0.01, 2)) STORED NOT NULL,
	"line_vat" numeric(18,2) GENERATED ALWAYS AS (round(round(quantity * unit_price * (100 - discount) * 0.01, 2) * vat_rate * 0.01, 2)) STORED NOT NULL,
	"line_total" numeric(18,2) GENERATED ALWAYS AS (round(quantity * unit_price * (100 - discount) * 0.01, 2) + round(round(quantity * unit_price * (100 - discount) * 0.01, 2) * vat_rate * 0.01, 2)) STORED NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invoice_items_inputs_valid" CHECK (btrim("description") <> '' and btrim("unit") <> '' and "sort_order" >= 0
		and "quantity" > 0 and "quantity" < 'NaN'::numeric and "unit_price" >= 0 and "unit_price" < 'NaN'::numeric
		and "discount" between 0 and 100 and "vat_rate" between 0 and 100 and (not "vat_exempt" or "vat_rate" = 0))
);
--> statement-breakpoint
CREATE TABLE "amber_business"."invoice_sequences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"provider_id" uuid NOT NULL,
	"year" integer NOT NULL,
	"next_number" bigint DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invoice_sequences_provider_year_key" UNIQUE("provider_id","year"),
	CONSTRAINT "invoice_sequences_range_valid" CHECK ("year" between 0 and 9999 and "next_number" > 0)
);
--> statement-breakpoint
CREATE TABLE "amber_business"."invoices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"provider_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"invoice_number" text,
	"numbering_type" "amber_business"."numbering_type" DEFAULT 'automatic'::"amber_business"."numbering_type" NOT NULL,
	"issue_date" date NOT NULL,
	"due_date" date,
	"currency" text DEFAULT 'EUR' NOT NULL,
	"subtotal" numeric(18,2) DEFAULT '0' NOT NULL,
	"vat_total" numeric(18,2) DEFAULT '0' NOT NULL,
	"total" numeric(18,2) DEFAULT '0' NOT NULL,
	"status" "amber_business"."invoice_status" DEFAULT 'draft'::"amber_business"."invoice_status" NOT NULL,
	"show_logo" boolean,
	"notes" text,
	"provider_snapshot" jsonb,
	"client_snapshot" jsonb,
	"pdf_file_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"issued_at" timestamp with time zone,
	CONSTRAINT "invoices_provider_number_key" UNIQUE("provider_id","invoice_number"),
	CONSTRAINT "invoices_dates_valid" CHECK ("issue_date" between date '0001-01-01' and date '9999-12-31'
		and ("due_date" is null or "due_date" between "issue_date" and date '9999-12-31')),
	CONSTRAINT "invoices_number_valid" CHECK ("invoice_number" is null or ("invoice_number" = btrim("invoice_number") and length("invoice_number") between 1 and 128)),
	CONSTRAINT "invoices_currency_valid" CHECK ("currency" ~ '^[A-Z]{3}$'),
	CONSTRAINT "invoices_totals_valid" CHECK ("subtotal" >= 0 and "vat_total" >= 0 and "total" < 'NaN'::numeric and "total" = "subtotal" + "vat_total"),
	CONSTRAINT "invoices_snapshots_valid" CHECK (("provider_snapshot" is null or jsonb_typeof("provider_snapshot") = 'object')
		and ("client_snapshot" is null or jsonb_typeof("client_snapshot") = 'object')),
	CONSTRAINT "invoices_issuance_valid" CHECK (case when "status" = 'draft' then
		"issued_at" is null and "pdf_file_id" is null and "total" = 0 and ("numbering_type" = 'custom' or "invoice_number" is null)
		else "issued_at" is not null and "invoice_number" is not null and "due_date" is not null and "show_logo" is not null
		and "provider_snapshot" is not null and "client_snapshot" is not null end)
);
--> statement-breakpoint
CREATE TABLE "amber_business"."providers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" text NOT NULL,
	"business_name" text,
	"business_code" text,
	"vat_code" text,
	"activity_type" text,
	"address" text,
	"email" text,
	"phone" text,
	"bank_name" text,
	"bank_account" text,
	"logo_url" text,
	"default_show_logo" boolean DEFAULT true NOT NULL,
	"invoice_prefix" text NOT NULL,
	"invoice_number_format" text DEFAULT 'PREFIX-YYYY-NNN' NOT NULL,
	"reset_numbering_yearly" boolean DEFAULT true NOT NULL,
	"default_payment_days" integer DEFAULT 30 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "providers_name_valid" CHECK (btrim("name") <> ''),
	CONSTRAINT "providers_prefix_valid" CHECK ("invoice_prefix" ~ '^[A-Za-z0-9]+([_-][A-Za-z0-9]+)*[-_]?$' and length("invoice_prefix") <= 32),
	CONSTRAINT "providers_format_valid" CHECK (length("invoice_number_format") <= 64
		and "invoice_number_format" ~ '^(PREFIX|YYYY|NNN)([-_/]?(PREFIX|YYYY|NNN))*$'
		and cardinality(string_to_array("invoice_number_format", 'NNN')) = 2
		and cardinality(string_to_array("invoice_number_format", 'PREFIX')) <= 2
		and cardinality(string_to_array("invoice_number_format", 'YYYY')) <= 2
		and (not "reset_numbering_yearly" or strpos("invoice_number_format", 'YYYY') > 0)),
	CONSTRAINT "providers_payment_days_valid" CHECK ("default_payment_days" between 0 and 3650)
);
--> statement-breakpoint
CREATE TABLE "amber_business"."services" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" text NOT NULL,
	"description" text,
	"default_unit" text NOT NULL,
	"default_quantity" numeric(18,4) DEFAULT '1' NOT NULL,
	"default_price" numeric(18,4) DEFAULT '0' NOT NULL,
	"default_vat_rate" numeric(7,4) DEFAULT '0' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "services_defaults_valid" CHECK (btrim("name") <> '' and btrim("default_unit") <> ''
		and "default_quantity" > 0 and "default_quantity" < 'NaN'::numeric
		and "default_price" >= 0 and "default_price" < 'NaN'::numeric
		and "default_vat_rate" between 0 and 100)
);
--> statement-breakpoint
CREATE INDEX "template_fields_version_order_idx" ON "amber_business"."contract_template_fields" ("template_version_id","sort_order");--> statement-breakpoint
CREATE INDEX "contracts_number_idx" ON "amber_business"."contracts" ("contract_number");--> statement-breakpoint
CREATE INDEX "contracts_client_idx" ON "amber_business"."contracts" ("client_id");--> statement-breakpoint
CREATE INDEX "contracts_status_idx" ON "amber_business"."contracts" ("status");--> statement-breakpoint
CREATE INDEX "contracts_template_version_idx" ON "amber_business"."contracts" ("template_id","template_version_id");--> statement-breakpoint
CREATE INDEX "invoice_emails_invoice_created_idx" ON "amber_business"."invoice_emails" ("invoice_id","created_at");--> statement-breakpoint
CREATE INDEX "invoice_items_invoice_order_idx" ON "amber_business"."invoice_items" ("invoice_id","sort_order");--> statement-breakpoint
CREATE INDEX "invoice_items_service_idx" ON "amber_business"."invoice_items" ("service_id");--> statement-breakpoint
CREATE INDEX "invoices_number_idx" ON "amber_business"."invoices" ("invoice_number");--> statement-breakpoint
CREATE INDEX "invoices_client_idx" ON "amber_business"."invoices" ("client_id");--> statement-breakpoint
CREATE INDEX "invoices_issue_date_idx" ON "amber_business"."invoices" ("issue_date");--> statement-breakpoint
CREATE INDEX "invoices_status_idx" ON "amber_business"."invoices" ("status");--> statement-breakpoint
ALTER TABLE "amber_business"."contract_template_fields" ADD CONSTRAINT "contract_template_fields_dqfkquQGFHGp_fkey" FOREIGN KEY ("template_version_id") REFERENCES "amber_business"."contract_template_versions"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "amber_business"."contract_template_versions" ADD CONSTRAINT "contract_template_versions_t5JfXJB7usqx_fkey" FOREIGN KEY ("template_id") REFERENCES "amber_business"."contract_templates"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "amber_business"."contracts" ADD CONSTRAINT "contracts_provider_id_providers_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "amber_business"."providers"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "amber_business"."contracts" ADD CONSTRAINT "contracts_client_id_clients_id_fkey" FOREIGN KEY ("client_id") REFERENCES "amber_business"."clients"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "amber_business"."contracts" ADD CONSTRAINT "contracts_template_version_fk" FOREIGN KEY ("template_id","template_version_id") REFERENCES "amber_business"."contract_template_versions"("template_id","id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "amber_business"."contracts" ADD CONSTRAINT "contracts_pdf_owner_fk" FOREIGN KEY ("id","pdf_file_id") REFERENCES "amber_business"."document_files"("contract_id","id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "amber_business"."document_files" ADD CONSTRAINT "document_files_invoice_id_invoices_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "amber_business"."invoices"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "amber_business"."document_files" ADD CONSTRAINT "document_files_contract_id_contracts_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "amber_business"."contracts"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "amber_business"."invoice_emails" ADD CONSTRAINT "invoice_emails_invoice_id_invoices_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "amber_business"."invoices"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "amber_business"."invoice_items" ADD CONSTRAINT "invoice_items_invoice_id_invoices_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "amber_business"."invoices"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "amber_business"."invoice_items" ADD CONSTRAINT "invoice_items_service_id_services_id_fkey" FOREIGN KEY ("service_id") REFERENCES "amber_business"."services"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "amber_business"."invoice_sequences" ADD CONSTRAINT "invoice_sequences_provider_id_providers_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "amber_business"."providers"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "amber_business"."invoices" ADD CONSTRAINT "invoices_provider_id_providers_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "amber_business"."providers"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "amber_business"."invoices" ADD CONSTRAINT "invoices_client_id_clients_id_fkey" FOREIGN KEY ("client_id") REFERENCES "amber_business"."clients"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "amber_business"."invoices" ADD CONSTRAINT "invoices_pdf_owner_fk" FOREIGN KEY ("id","pdf_file_id") REFERENCES "amber_business"."document_files"("invoice_id","id") ON DELETE RESTRICT;
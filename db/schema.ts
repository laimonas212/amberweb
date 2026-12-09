import { sql } from 'drizzle-orm';
import {
	bigint, boolean, check, date, foreignKey, index, integer, jsonb, numeric,
	pgSchema, text, timestamp, unique, uuid, type PgTableExtraConfigValue,
} from 'drizzle-orm/pg-core';

export const amber = pgSchema('amber_business');
const primaryId = () => uuid('id').defaultRandom().primaryKey();
const instant = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => instant('created_at').defaultNow().notNull();
const updatedAt = () => instant('updated_at').defaultNow().notNull();
const money = (name: string) => numeric(name, { precision: 18, scale: 2 });
const amount = (name: string) => numeric(name, { precision: 18, scale: 4 });
const rate = (name: string) => numeric(name, { precision: 7, scale: 4 });
const documentDate = (name: string) => date(name, { mode: 'string' });

export const clientType = amber.enum('client_type', ['individual', 'company']);
export const numberingType = amber.enum('numbering_type', ['automatic', 'custom']);
export const invoiceStatus = amber.enum('invoice_status', ['draft', 'issued', 'paid', 'cancelled']);
export const emailStatus = amber.enum('email_status', ['pending', 'sent', 'failed']);
export const fieldType = amber.enum('template_field_type', ['text', 'textarea', 'number', 'date', 'email', 'select']);
export const contractStatus = amber.enum('contract_status', ['draft', 'final', 'signed', 'cancelled']);
export const documentType = amber.enum('document_type', ['invoice', 'contract']);

export const providers = amber.table('providers', {
	id: primaryId(),
	name: text('name').notNull(),
	businessName: text('business_name'),
	businessCode: text('business_code'),
	vatCode: text('vat_code'),
	activityType: text('activity_type'),
	address: text('address'),
	email: text('email'),
	phone: text('phone'),
	bankName: text('bank_name'),
	bankAccount: text('bank_account'),
	logoUrl: text('logo_url'),
	defaultShowLogo: boolean('default_show_logo').default(true).notNull(),
	invoicePrefix: text('invoice_prefix').notNull(),
	invoiceNumberFormat: text('invoice_number_format').default('PREFIX-YYYY-NNN').notNull(),
	resetNumberingYearly: boolean('reset_numbering_yearly').default(true).notNull(),
	defaultPaymentDays: integer('default_payment_days').default(30).notNull(),
	isActive: boolean('is_active').default(true).notNull(),
	createdAt: createdAt(),
	updatedAt: updatedAt(),
}, (table) => [
	check('providers_name_valid', sql`btrim(${table.name}) <> ''`),
	check('providers_prefix_valid', sql`${table.invoicePrefix} ~ '^[A-Za-z0-9]+([_-][A-Za-z0-9]+)*[-_]?$' and length(${table.invoicePrefix}) <= 32`),
	check('providers_format_valid', sql`length(${table.invoiceNumberFormat}) <= 64
		and ${table.invoiceNumberFormat} ~ '^(PREFIX|YYYY|NNN)([-_/]?(PREFIX|YYYY|NNN))*$'
		and cardinality(string_to_array(${table.invoiceNumberFormat}, 'NNN')) = 2
		and cardinality(string_to_array(${table.invoiceNumberFormat}, 'PREFIX')) <= 2
		and cardinality(string_to_array(${table.invoiceNumberFormat}, 'YYYY')) <= 2
		and (not ${table.resetNumberingYearly} or strpos(${table.invoiceNumberFormat}, 'YYYY') > 0)`),
	check('providers_payment_days_valid', sql`${table.defaultPaymentDays} between 0 and 3650`),
]);

export const clients = amber.table('clients', {
	id: primaryId(),
	clientType: clientType('client_type').notNull(),
	name: text('name').notNull(),
	businessCode: text('business_code'),
	vatCode: text('vat_code'),
	address: text('address'),
	email: text('email'),
	phone: text('phone'),
	notes: text('notes'),
	createdAt: createdAt(),
	updatedAt: updatedAt(),
}, (table) => [check('clients_name_valid', sql`btrim(${table.name}) <> ''`)]);

export const services = amber.table('services', {
	id: primaryId(),
	name: text('name').notNull(),
	description: text('description'),
	defaultUnit: text('default_unit').notNull(),
	defaultQuantity: amount('default_quantity').default('1').notNull(),
	defaultPrice: amount('default_price').default('0').notNull(),
	defaultVatRate: rate('default_vat_rate').default('0').notNull(),
	isActive: boolean('is_active').default(true).notNull(),
	createdAt: createdAt(),
	updatedAt: updatedAt(),
}, (table) => [
	check('services_defaults_valid', sql`btrim(${table.name}) <> '' and btrim(${table.defaultUnit}) <> ''
		and ${table.defaultQuantity} > 0 and ${table.defaultQuantity} < 'NaN'::numeric
		and ${table.defaultPrice} >= 0 and ${table.defaultPrice} < 'NaN'::numeric
		and ${table.defaultVatRate} between 0 and 100`),
]);

export const invoiceSequences = amber.table('invoice_sequences', {
	id: primaryId(),
	providerId: uuid('provider_id').notNull().references(() => providers.id, { onDelete: 'restrict' }),
	year: integer('year').notNull(),
	nextNumber: bigint('next_number', { mode: 'bigint' }).default(1n).notNull(),
	createdAt: createdAt(),
	updatedAt: updatedAt(),
}, (table) => [
	unique('invoice_sequences_provider_year_key').on(table.providerId, table.year),
	check('invoice_sequences_range_valid', sql`${table.year} between 0 and 9999 and ${table.nextNumber} > 0`),
]);

export const invoices = amber.table('invoices', {
	id: primaryId(),
	providerId: uuid('provider_id').notNull().references(() => providers.id, { onDelete: 'restrict' }),
	clientId: uuid('client_id').notNull().references(() => clients.id, { onDelete: 'restrict' }),
	invoiceNumber: text('invoice_number'),
	numberingType: numberingType('numbering_type').default('automatic').notNull(),
	issueDate: documentDate('issue_date').notNull(),
	dueDate: documentDate('due_date'),
	currency: text('currency').default('EUR').notNull(),
	subtotal: money('subtotal').default('0').notNull(),
	vatTotal: money('vat_total').default('0').notNull(),
	total: money('total').default('0').notNull(),
	status: invoiceStatus('status').default('draft').notNull(),
	showLogo: boolean('show_logo'),
	notes: text('notes'),
	providerSnapshot: jsonb('provider_snapshot'),
	clientSnapshot: jsonb('client_snapshot'),
	pdfFileId: uuid('pdf_file_id'),
	createdAt: createdAt(),
	updatedAt: updatedAt(),
	issuedAt: instant('issued_at'),
}, (table): PgTableExtraConfigValue[] => [
	foreignKey({ name: 'invoices_pdf_owner_fk', columns: [table.id, table.pdfFileId], foreignColumns: [documentFiles.invoiceId, documentFiles.id] }).onDelete('restrict'),
	unique('invoices_provider_number_key').on(table.providerId, table.invoiceNumber),
	index('invoices_number_idx').on(table.invoiceNumber),
	index('invoices_client_idx').on(table.clientId),
	index('invoices_issue_date_idx').on(table.issueDate),
	index('invoices_status_idx').on(table.status),
	check('invoices_dates_valid', sql`${table.issueDate} between date '0001-01-01' and date '9999-12-31'
		and (${table.dueDate} is null or ${table.dueDate} between ${table.issueDate} and date '9999-12-31')`),
	check('invoices_number_valid', sql`${table.invoiceNumber} is null or (${table.invoiceNumber} = btrim(${table.invoiceNumber}) and length(${table.invoiceNumber}) between 1 and 128)`),
	check('invoices_currency_valid', sql`${table.currency} ~ '^[A-Z]{3}$'`),
	check('invoices_totals_valid', sql`${table.subtotal} >= 0 and ${table.vatTotal} >= 0 and ${table.total} < 'NaN'::numeric and ${table.total} = ${table.subtotal} + ${table.vatTotal}`),
	check('invoices_snapshots_valid', sql`(${table.providerSnapshot} is null or jsonb_typeof(${table.providerSnapshot}) = 'object')
		and (${table.clientSnapshot} is null or jsonb_typeof(${table.clientSnapshot}) = 'object')`),
	check('invoices_issuance_valid', sql`case when ${table.status} = 'draft' then
		${table.issuedAt} is null and ${table.pdfFileId} is null and ${table.total} = 0 and (${table.numberingType} = 'custom' or ${table.invoiceNumber} is null)
		else ${table.issuedAt} is not null and ${table.invoiceNumber} is not null and ${table.dueDate} is not null and ${table.showLogo} is not null
		and ${table.providerSnapshot} is not null and ${table.clientSnapshot} is not null end`),
]);

export const invoiceItems = amber.table('invoice_items', {
	id: primaryId(),
	invoiceId: uuid('invoice_id').notNull().references(() => invoices.id, { onDelete: 'cascade' }),
	serviceId: uuid('service_id').references(() => services.id, { onDelete: 'restrict' }),
	description: text('description').notNull(),
	quantity: amount('quantity').notNull(),
	unit: text('unit').notNull(),
	unitPrice: amount('unit_price').notNull(),
	discount: rate('discount').default('0').notNull(),
	vatRate: rate('vat_rate').default('0').notNull(),
	vatExempt: boolean('vat_exempt').default(false).notNull(),
	lineSubtotal: money('line_subtotal').generatedAlwaysAs(sql`round(quantity * unit_price * (100 - discount) * 0.01, 2)`).notNull(),
	lineVat: money('line_vat').generatedAlwaysAs(sql`round(round(quantity * unit_price * (100 - discount) * 0.01, 2) * vat_rate * 0.01, 2)`).notNull(),
	lineTotal: money('line_total').generatedAlwaysAs(sql`round(quantity * unit_price * (100 - discount) * 0.01, 2) + round(round(quantity * unit_price * (100 - discount) * 0.01, 2) * vat_rate * 0.01, 2)`).notNull(),
	sortOrder: integer('sort_order').default(0).notNull(),
	createdAt: createdAt(),
}, (table) => [
	index('invoice_items_invoice_order_idx').on(table.invoiceId, table.sortOrder),
	index('invoice_items_service_idx').on(table.serviceId),
	check('invoice_items_inputs_valid', sql`btrim(${table.description}) <> '' and btrim(${table.unit}) <> '' and ${table.sortOrder} >= 0
		and ${table.quantity} > 0 and ${table.quantity} < 'NaN'::numeric and ${table.unitPrice} >= 0 and ${table.unitPrice} < 'NaN'::numeric
		and ${table.discount} between 0 and 100 and ${table.vatRate} between 0 and 100 and (not ${table.vatExempt} or ${table.vatRate} = 0)`),
]);

export const invoiceEmails = amber.table('invoice_emails', {
	id: primaryId(),
	invoiceId: uuid('invoice_id').notNull().references(() => invoices.id, { onDelete: 'restrict' }),
	recipientEmail: text('recipient_email').notNull(),
	subject: text('subject').notNull(),
	message: text('message').notNull(),
	providerName: text('provider_name').notNull(),
	externalMessageId: text('external_message_id'),
	status: emailStatus('status').default('pending').notNull(),
	errorMessage: text('error_message'),
	sentAt: instant('sent_at'),
	createdAt: createdAt(),
}, (table) => [
	index('invoice_emails_invoice_created_idx').on(table.invoiceId, table.createdAt),
	check('invoice_emails_status_valid', sql`btrim(${table.recipientEmail}) <> '' and btrim(${table.providerName}) <> ''
		and (${table.status} = 'sent') = (${table.sentAt} is not null)
		and (${table.status} <> 'failed' or coalesce(btrim(${table.errorMessage}), '') <> '')`),
]);

export const contractTemplates = amber.table('contract_templates', {
	id: primaryId(),
	name: text('name').notNull(),
	description: text('description'),
	isActive: boolean('is_active').default(true).notNull(),
	createdAt: createdAt(),
	updatedAt: updatedAt(),
}, (table) => [check('contract_templates_name_valid', sql`btrim(${table.name}) <> ''`)]);

export const contractTemplateVersions = amber.table('contract_template_versions', {
	id: primaryId(),
	templateId: uuid('template_id').notNull().references(() => contractTemplates.id, { onDelete: 'restrict' }),
	versionNumber: integer('version_number').notNull(),
	originalHtml: text('original_html').notNull(),
	editorJson: jsonb('editor_json'),
	sealedAt: instant('sealed_at'),
	createdAt: createdAt(),
	updatedAt: updatedAt(),
}, (table) => [
	unique('template_versions_number_key').on(table.templateId, table.versionNumber),
	unique('template_versions_owner_key').on(table.templateId, table.id),
	check('template_versions_content_valid', sql`${table.versionNumber} > 0 and btrim(${table.originalHtml}) <> ''`),
]);

export const contractTemplateFields = amber.table('contract_template_fields', {
	id: primaryId(),
	templateVersionId: uuid('template_version_id').notNull().references(() => contractTemplateVersions.id, { onDelete: 'restrict' }),
	fieldKey: text('field_key').notNull(),
	fieldLabel: text('field_label').notNull(),
	fieldType: fieldType('field_type').notNull(),
	isRequired: boolean('is_required').default(false).notNull(),
	defaultValue: text('default_value'),
	options: jsonb('options'),
	sortOrder: integer('sort_order').default(0).notNull(),
}, (table) => [
	unique('template_fields_version_key').on(table.templateVersionId, table.fieldKey),
	index('template_fields_version_order_idx').on(table.templateVersionId, table.sortOrder),
	check('template_fields_shape_valid', sql`${table.fieldKey} ~ '^[a-z][a-z0-9_]*$' and btrim(${table.fieldLabel}) <> '' and ${table.sortOrder} >= 0
		and case when ${table.fieldType} = 'select' then
			case when jsonb_typeof(${table.options}) = 'array' then jsonb_array_length(${table.options}) > 0 else false end
		else ${table.options} is null end`),
]);

export const contracts = amber.table('contracts', {
	id: primaryId(),
	providerId: uuid('provider_id').notNull().references(() => providers.id, { onDelete: 'restrict' }),
	clientId: uuid('client_id').notNull().references(() => clients.id, { onDelete: 'restrict' }),
	templateId: uuid('template_id').notNull(),
	templateVersionId: uuid('template_version_id').notNull(),
	contractNumber: text('contract_number'),
	contractDate: documentDate('contract_date').notNull(),
	status: contractStatus('status').default('draft').notNull(),
	fieldValues: jsonb('field_values').default(sql`'{}'::jsonb`).notNull(),
	finalHtml: text('final_html'),
	pdfFileId: uuid('pdf_file_id'),
	createdAt: createdAt(),
	updatedAt: updatedAt(),
}, (table): PgTableExtraConfigValue[] => [
	foreignKey({ name: 'contracts_template_version_fk', columns: [table.templateId, table.templateVersionId], foreignColumns: [contractTemplateVersions.templateId, contractTemplateVersions.id] }).onDelete('restrict'),
	foreignKey({ name: 'contracts_pdf_owner_fk', columns: [table.id, table.pdfFileId], foreignColumns: [documentFiles.contractId, documentFiles.id] }).onDelete('restrict'),
	unique('contracts_provider_number_key').on(table.providerId, table.contractNumber),
	index('contracts_number_idx').on(table.contractNumber),
	index('contracts_client_idx').on(table.clientId),
	index('contracts_status_idx').on(table.status),
	index('contracts_template_version_idx').on(table.templateId, table.templateVersionId),
	check('contracts_shape_valid', sql`jsonb_typeof(${table.fieldValues}) = 'object'
		and (${table.contractNumber} is null or (${table.contractNumber} = btrim(${table.contractNumber}) and length(${table.contractNumber}) between 1 and 128))
		and ${table.contractDate} between date '0001-01-01' and date '9999-12-31'
		and case when ${table.status} = 'draft' then ${table.pdfFileId} is null
		else ${table.contractNumber} is not null and coalesce(btrim(${table.finalHtml}), '') <> '' end`),
]);

export const documentFiles = amber.table('document_files', {
	id: primaryId(),
	documentType: documentType('document_type').notNull(),
	documentId: uuid('document_id').notNull(),
	invoiceId: uuid('invoice_id').generatedAlwaysAs(sql`case when document_type = 'invoice' then document_id end`).references(() => invoices.id, { onDelete: 'restrict' }),
	contractId: uuid('contract_id').generatedAlwaysAs(sql`case when document_type = 'contract' then document_id end`).references(() => contracts.id, { onDelete: 'restrict' }),
	fileName: text('file_name').notNull(),
	storagePath: text('storage_path').notNull().unique(),
	mimeType: text('mime_type').notNull(),
	fileSize: bigint('file_size', { mode: 'bigint' }).notNull(),
	version: integer('version').default(1).notNull(),
	createdAt: createdAt(),
}, (table): PgTableExtraConfigValue[] => [
	unique('document_files_version_key').on(table.documentType, table.documentId, table.version),
	unique('document_files_invoice_owner_key').on(table.invoiceId, table.id),
	unique('document_files_contract_owner_key').on(table.contractId, table.id),
	check('document_files_metadata_valid', sql`btrim(${table.fileName}) <> '' and btrim(${table.storagePath}) <> ''
		and btrim(${table.mimeType}) <> '' and ${table.fileSize} > 0 and ${table.version} > 0`),
]);

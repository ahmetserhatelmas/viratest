-- Vira AI Auditor Platform — initial schema (Standard + Growth + Enterprise foundation)
-- Run in Supabase SQL Editor or via supabase db push

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Profiles (1:1 with auth.users)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  first_name TEXT,
  last_name TEXT,
  company_name TEXT NOT NULL DEFAULT '',
  itsm_platform TEXT CHECK (itsm_platform IN (
    'ServiceNow', 'Jira', 'SMAX', 'BMC_Helix', 'Other'
  )),
  role TEXT NOT NULL DEFAULT 'process_owner'
    CHECK (role IN ('process_owner', 'cio', 'admin')),
  tier_status TEXT NOT NULL DEFAULT 'STANDARD'
    CHECK (tier_status IN ('STANDARD', 'GROWTH_ACTIVE', 'ENTERPRISE')),
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Dynamic prompt templates (admin-managed, not hardcoded)
CREATE TABLE public.prompt_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platform_name TEXT NOT NULL,
  process_name TEXT NOT NULL CHECK (process_name IN ('Incident', 'Request', 'Change')),
  system_prompt TEXT NOT NULL,
  user_prompt TEXT NOT NULL,
  version TEXT NOT NULL DEFAULT '1.0',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (platform_name, process_name, version)
);

-- Schema IO variables for dynamic extraction
CREATE TABLE public.schema_fields (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platform_name TEXT NOT NULL,
  process_name TEXT NOT NULL,
  field_key TEXT NOT NULL,
  field_label TEXT NOT NULL,
  field_type TEXT NOT NULL DEFAULT 'string',
  direction TEXT NOT NULL CHECK (direction IN ('input', 'output', 'control')),
  is_required BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- BYOLLM credentials (encrypted at rest — store ciphertext only)
CREATE TABLE public.llm_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  api_endpoint TEXT NOT NULL,
  encrypted_api_key TEXT NOT NULL,
  model_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Process documents (markdown versions)
CREATE TABLE public.process_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  process_name TEXT NOT NULL CHECK (process_name IN ('Incident', 'Request', 'Change')),
  version_string TEXT NOT NULL,
  version_number NUMERIC(8,1) NOT NULL,
  markdown_content TEXT NOT NULL,
  updated_by_role TEXT NOT NULL CHECK (updated_by_role IN ('USER_UPLOAD', 'VIRA_PLATFORM')),
  storage_path TEXT,
  original_filename TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_process_documents_profile ON public.process_documents(profile_id, process_name);

-- Async analysis transactions
CREATE TABLE public.transactions (
  id TEXT PRIMARY KEY,
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform_name TEXT NOT NULL,
  target_process TEXT NOT NULL CHECK (target_process IN ('Incident', 'Request', 'Change')),
  analysis_type TEXT NOT NULL DEFAULT 'standard'
    CHECK (analysis_type IN ('standard', 'growth', 'enterprise')),
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED')),
  stage TEXT,
  error_message TEXT,
  document_id UUID REFERENCES public.process_documents(id) ON DELETE SET NULL,
  excel_storage_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_transactions_profile ON public.transactions(profile_id, created_at DESC);

-- Analysis results (JSONB payloads)
CREATE TABLE public.analysis_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id TEXT NOT NULL UNIQUE REFERENCES public.transactions(id) ON DELETE CASCADE,
  maturity_json JSONB,
  synthesis_json JSONB,
  validation_matrix_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  data_quality_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enterprise credentials
CREATE TABLE public.enterprise_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform_name TEXT NOT NULL,
  instance_url TEXT NOT NULL,
  encrypted_auth_payload TEXT NOT NULL,
  automation_settings JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Approval queue (Enterprise)
CREATE TABLE public.approval_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  transaction_id TEXT REFERENCES public.transactions(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  payload JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

-- Platform request form (unsupported ITSM)
CREATE TABLE public.platform_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform_name TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, first_name, last_name, company_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'first_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'last_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'company_name', '')
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- updated_at helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER transactions_updated_at
  BEFORE UPDATE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prompt_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schema_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.llm_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.process_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analysis_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enterprise_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own profile"
  ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users update own profile"
  ON public.profiles FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Anyone authenticated can read active prompts"
  ON public.prompt_templates FOR SELECT TO authenticated
  USING (is_active = TRUE);
CREATE POLICY "Admins manage prompts"
  ON public.prompt_templates FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'
  ));

CREATE POLICY "Read schema fields"
  ON public.schema_fields FOR SELECT TO authenticated USING (TRUE);

CREATE POLICY "Own llm credentials"
  ON public.llm_credentials FOR ALL USING (auth.uid() = profile_id);

CREATE POLICY "Own documents"
  ON public.process_documents FOR ALL USING (auth.uid() = profile_id);

CREATE POLICY "Own transactions"
  ON public.transactions FOR ALL USING (auth.uid() = profile_id);

CREATE POLICY "Own analysis results"
  ON public.analysis_results FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.transactions t
      WHERE t.id = transaction_id AND t.profile_id = auth.uid()
    )
  );
CREATE POLICY "Own insert analysis"
  ON public.analysis_results FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.transactions t
      WHERE t.id = transaction_id AND t.profile_id = auth.uid()
    )
  );

CREATE POLICY "Own update analysis"
  ON public.analysis_results FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.transactions t
      WHERE t.id = transaction_id AND t.profile_id = auth.uid()
    )
  );

CREATE POLICY "Own enterprise credentials"
  ON public.enterprise_credentials FOR ALL USING (auth.uid() = profile_id);

CREATE POLICY "Own approvals"
  ON public.approval_requests FOR ALL USING (auth.uid() = profile_id);

CREATE POLICY "Own platform requests"
  ON public.platform_requests FOR ALL USING (auth.uid() = profile_id);

-- Storage bucket (run once; policies below)
INSERT INTO storage.buckets (id, name, public)
VALUES ('documents', 'documents', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Users upload own docs"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users read own docs"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users delete own docs"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Seed default prompt templates
INSERT INTO public.prompt_templates (platform_name, process_name, system_prompt, user_prompt, version)
VALUES
(
  'ServiceNow',
  'Incident',
  'You are Vira AI Auditor, an ITSM process maturity expert. Analyze the process document against five dimensions: Architecture and Flow, Governance and RACI, Performance and Metrics, Integration and Interfaces, Policy and Compliance. Produce a color-coded checklist (green=pass, yellow=improvable, red=critical) and maturity scores 0-100. Respond in Turkish unless the document is English.',
  'Analyze the following ITSM process document (platform={{platform}}, process={{process}}):\n\n{{document}}',
  '1.0'
),
(
  'Jira',
  'Incident',
  'You are Vira AI Auditor, an ITSM process maturity expert specialized in Jira Service Management. Analyze against: Architecture and Flow, Governance and RACI, Performance and Metrics, Integration and Interfaces, Policy and Compliance. Produce checklist items and scores. Respond in Turkish unless the document is English.',
  'Analyze the following JSM process document (process={{process}}):\n\n{{document}}',
  '1.0'
),
(
  'SMAX',
  'Incident',
  'You are Vira AI Auditor for Micro Focus SMAX. Evaluate Architecture, Governance/RACI, Metrics/SLA, Integrations, and Policy/Compliance. Produce green/yellow/red checklist items and scores.',
  'Analyze this SMAX process document (process={{process}}):\n\n{{document}}',
  '1.0'
),
(
  'BMC_Helix',
  'Incident',
  'You are Vira AI Auditor for BMC Helix. Evaluate Architecture, Governance/RACI, Metrics/SLA, Integrations, and Policy/Compliance. Produce green/yellow/red checklist items and scores.',
  'Analyze this BMC Helix process document (process={{process}}):\n\n{{document}}',
  '1.0'
);

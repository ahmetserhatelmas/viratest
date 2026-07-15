-- Force Turkish output in active prompt templates
UPDATE public.prompt_templates
SET
  system_prompt = regexp_replace(
    system_prompt,
    'Respond in Turkish unless the document is English\.?',
    'Tüm çıktıyı (başlık, açıklama, gerekçe, faz) YALNIZCA Türkçe yaz. Doküman İngilizce olsa bile Türkçe yanıt ver.',
    'gi'
  ),
  updated_at = NOW()
WHERE is_active = TRUE;

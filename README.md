# Vira AI Auditor

ITSM süreç denetim platformu — **Next.js 16 + Supabase + Vercel AI SDK**.

Dokümandaki Standard / Growth / Enterprise katmanlarının MVP iskeleti.

## Mimari eşleme

| Doküman | Bu repo |
|---------|---------|
| PostgreSQL | Supabase Postgres + RLS |
| S3 | Supabase Storage (`documents`) |
| Auth | Supabase Auth |
| n8n analizi | AI Gateway (`openai/gpt-5.4`) **veya** opsiyonel n8n webhook |
| BullMQ | Aynı request içinde async analiz + status poll (kuyruk eklenebilir) |
| Stripe/Iyzico | `/api/payments/webhook` (+ demo unlock) |

## Kurulum

1. [Supabase](https://supabase.com) projesi oluşturun.
2. SQL Editor’da `supabase/migrations/001_initial_schema.sql` çalıştırın.
3. Env:

```bash
cp .env.example .env.local
```

Doldurun: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.

4. `DEMO_MODE=true` ile LLM anahtarı olmadan örnek checklist üretilir. Gerçek AI için:

```env
DEMO_MODE=false
AI_GATEWAY_API_KEY=...
```

5. Geliştirme:

```bash
npm run dev
```

6. Admin prompt ekranı için SQL:

```sql
UPDATE profiles SET role = 'admin' WHERE email = 'siz@firma.com';
```

## Akışlar

- **Standard:** Kayıt → Onboarding (ITSM) → Doküman yükle → PII mask → analiz → checklist
- **Growth:** Tier kilidi (blur) → Excel şablon → kalite skoru + SLA sızıntısı + sahipsiz efor
- **n8n:** `N8N_STANDARD_WEBHOOK_URL` doluysa built-in AI yerine webhook; sonuç `POST /api/webhooks/n8n`

## Sonraki adımlar (Enterprise)

- Canlı ITSM credential + cron
- Onay kuyruğu (`approval_requests`) → Change Request API
- Yıllık sentetik test raporu
- Redis/BullMQ veya Inngest kuyruğu

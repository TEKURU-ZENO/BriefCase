# Tools and dependencies

- Next.js 14 App Router
- Tailwind CSS
- Vercel AI SDK (`ai`, `@ai-sdk/openai`, `@ai-sdk/google`)
- Zod
- Model provider: OpenAI when `OPENAI_API_KEY` is present; otherwise Google Generative AI when `GOOGLE_GENERATIVE_AI_API_KEY` is present. The application can also run with neither key, using its labelled limited rules-only analyzer.
- AI coding tools used: OpenAI Codex and Anthropic Claude

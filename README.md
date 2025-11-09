# Neoflux.IA — NewsBot Global Autônomo v1

Este pacote contém o código e instruções para rodar o **NewsBot Global** que:
- Busca notícias via RSS/APIs;
- Reescreve, localiza (tradução/adequação) usando OpenAI;
- Publica automaticamente no seu repositório (branch principal) em diretórios por idioma: `/pt/`, `/en/`, `/es/`, `/fr/`, `/de/`;
- Roda automaticamente a cada 6 horas via GitHub Actions.

---

## Arquivos principais
- `scripts/newsbot.js` — script Node principal que busca feeds, reescreve com OpenAI e publica via GitHub.
- `.github/workflows/newsbot.yml` — workflow GitHub Actions para executar a cada 6 horas.
- `config.example.json` — modelo de configuração.
- `LICENSE` — MIT.

---

## Requisitos (gratuitos)
- Conta GitHub (repositório onde o site está hospedado).
- Token GitHub com `contents:write` (crie em https://github.com/settings/tokens).
- Chave OpenAI (ou HuggingFace) — variável de ambiente `OPENAI_API_KEY`.
- Node.js 18+ para executar localmente ou via Actions.

---

## Variáveis de ambiente (no GitHub repo / Secrets)
Adicione estes *Secrets* no GitHub:
- `OPENAI_API_KEY` — sua chave OpenAI.
- `GITHUB_TOKEN` — (GitHub Actions já fornece `GITHUB_TOKEN`; se preferir, use `PERSONAL_GH_TOKEN` com `contents:write`).
- `EMAIL_REPORT` — **neoflux.iaofecer@gmail.com** (ou outro).
- `POST_FREQUENCY` — cron schedule (padrão usado no workflow: every 6 hours).
- `RSS_SOURCES` — (opcional) lista separada por `|` de feeds adicionais.

---

## Como usar (deploy rápido)
1. Fork ou crie um novo repositório no GitHub e envie este pacote para o repo.
2. No GitHub, vá em Settings → Secrets and variables → Actions e crie:
   - `OPENAI_API_KEY` com sua chave.
   - `PERSONAL_GH_TOKEN` (opcional) com permissão `contents:write`.
   - `EMAIL_REPORT` = `neoflux.iaofecer@gmail.com`
3. Ative o GitHub Actions (o workflow `.github/workflows/newsbot.yml` roda automaticamente a cada 6 horas).
4. O script criará novos arquivos `.md` em `/pt/`, `/en/`, `/es/`, `/fr/`, `/de/` com posts otimizados.
5. Integre esses diretórios ao seu gerador estático/Netlify para publicar automaticamente.

---

## Observações de segurança e ética
- O NewsBot reescreve e localiza conteúdo com valor agregado; evite publicar cópias diretas que violem direitos autorais.
- Recomenda-se revisar inicialmente o conteúdo (modo semiautomático) até confiar na qualidade gerada.

Se quiser, eu já gero um Pull Request de teste neste repositório com 3 posts de exemplo. Peça e eu executo.

# Entrelaços

Plataforma de presentes digitais personalizados: o usuário monta uma experiência com fotos, vídeos, músicas, cartas, datas e surpresas, e compartilha com quem ama por um link exclusivo ou QR Code.

Funciona de ponta a ponta **sem dependências externas**: servidor HTTP, banco SQLite, autenticação, uploads, editor, visualizador dos 6 modelos, painel e conformidade com a LGPD.

> **Tudo é gratuito e aberto.** Não há compra, assinatura, checkout ou cobrança dentro da plataforma. Todos os recursos estão liberados para todas as contas: os 6 modelos, até 80 mídias por presente, link permanente, QR Code, senha opcional e modo privado.

---

## 1. Rodando o projeto

Requisito: **Node.js 22.5 ou superior** (o projeto usa o módulo `node:sqlite`, nativo).

### Windows (runtime já incluído nesta entrega)

```bat
iniciar.bat
```

O script usa `runtime\node.exe` (quando presente), abre o navegador e inicia o servidor em `http://localhost:3000`.

### Qualquer sistema

```bash
cp .env.example .env    # opcional: ajuste porta, BASE_URL, contato...
node server/index.js
```

Não há `npm install` obrigatório: zero dependências de produção.

> O `runtime/node.exe` é opcional e está no `.gitignore` por ser um binário grande. Se ele não existir, o `iniciar.bat` procura o Node no PATH ou em instalações padrão.

---

## 2. Configuração (`.env`)

Copie `.env.example` para `.env` e ajuste:

| Variável | Para quê |
| --- | --- |
| `PORT` / `HOST` | Porta e interface do servidor (padrão `3000` em `127.0.0.1`). Use `HOST=0.0.0.0` para acessar pela rede. |
| `BASE_URL` | Endereço público usado em links e QR Codes. Em produção: `https://seu-dominio.com.br`. |
| `SESSION_SECRET` | Segredo que assina sessões e acessos. Se vazio, é gerado uma vez em `data/session-secret`. |
| `CONTACT_EMAIL` | E-mail exibido na página de contato (opcional). |
| `SOCIAL_INSTAGRAM`, `SOCIAL_TIKTOK`, `SOCIAL_PINTEREST` | Links das redes sociais (só aparecem se preenchidos). |

Nunca comite o `.env`: ele já está no `.gitignore`.

---

## 3. Estrutura

```
entrelacos/
├─ iniciar.bat / backup.bat      atalhos no Windows
├─ .env.example
├─ package.json                 scripts (sem dependências)
├─ runtime/node.exe             runtime opcional desta entrega
├─ vendor/QRCode/               gerador de QR Code (MIT, ver NOTICE)
├─ server/
│  ├─ index.js                  servidor HTTP, rotas de páginas e estáticos
│  ├─ config.js                 .env, limites, caminhos
│  ├─ db.js                     SQLite + migrações versionadas
│  ├─ auth.js                   senha (scrypt), sessões, acesso a presente
│  ├─ gifts-service.js          regras de negócio dos presentes
│  ├─ backup.js / tools.js       operação e manutenção
│  ├─ multipart.js / qr.js       upload e QR Code
│  └─ routes/                   endpoints por domínio
├─ public/
│  ├─ index, modelos, entrar...  páginas do site
│  ├─ gift.html                 visualizador de presentes
│  ├─ criar.html / painel.html   editor e painel
│  ├─ css/                      design system e estilos
│  └─ js/
│     ├─ editor.js, painel.js    lógica das páginas
│     ├─ gift.js, music.js      experiência do presente
│     ├─ effects.js            partículas e confete
│     ├─ demo.js               conteúdo de demonstração
│     └─ templates/             os 6 modelos + utilitários
└─ data/                        criado em execução (banco + uploads)
```

### Arquivo único interativo (offline)

`index.html` (na raiz) e `docs/index.html` reúnem a galeria dos 6 modelos e as experiências completas em um só HTML, sem servidor e sem internet. Para regenerá-los depois de mudanças no front-end:

```bash
node tools/build-standalone.js
# ou: npm run build:standalone
```

### Os seis modelos

1. **Nossa História** — linha do tempo com fotos, datas e galeria.
2. **Retrospectiva do Amor** — player de stories com progresso, auto-avanço e contador final.
3. **Carta de Amor** — envelope com selo que se abre em uma carta com polaroides e corações.
4. **Nosso Tempo** — contador ao vivo (anos, meses, dias, horas, minutos e segundos).
5. **Caixa de Memórias** — caixa interativa com fotos, vídeos, cartinhas e surpresas.
6. **Pedido Especial** — cenas e pergunta com "sim/não" lúdico e celebração.

As demonstrações em `/demo/:modelo` usam **conteúdo de exemplo claramente identificado**, com fotos ilustrativas geradas pela plataforma.

---

## 4. Banco e backups

- Banco: SQLite em `data/entrelacos.db` (WAL ligado, chaves estrangeiras ativas, migrações por `PRAGMA user_version`).
- Arquivos enviados: `data/uploads/`.
- Backup consistente (funciona com o servidor no ar):

```bat
backup.bat
```

Gera `backups/entrelacos-backup-<data>.zip` com uma cópia íntegra do banco (`VACUUM INTO`) e dos uploads. Restaurar = parar o servidor, substituir `data/` pelo conteúdo do backup e iniciar de novo.

---

## 5. Segurança e privacidade

- Senhas com `scrypt` + salt; sessões com token aleatório de 256 bits, hash no banco, cookie `HttpOnly`, `SameSite=Lax`, expiração de 30 dias.
- Links de presente com slug aleatório de 14 caracteres (difícil de adivinhar), com opção de **senha** ou **presente privado**.
- Arquivos servidos por rota autenticada: só abre mídia quem tem acesso ao presente (dono, link público liberado ou senha validada).
- Uploads com validação do tipo real (magic bytes), limites de tamanho e nome aleatório em disco.
- Cabeçalhos CSP, `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`; verificação de origem em mutações.
- Rate limiting em cadastro, login, senha de presente e contato.
- LGPD: consentimento no cadastro, **exportação dos dados** e **exclusão da conta/presentes/arquivos** direto no painel, além da página de privacidade com bases legais e direitos. Mensagens de contato ficam no banco (`node server/tools.js messages`).
- Em produção use HTTPS (obrigatório para cookies `Secure`, que ativam automaticamente quando `BASE_URL` começa com `https://`).

O que ainda depende de infraestrutura externa: verificação de e-mail, recuperação de senha por e-mail e envio de e-mails transacionais. O código já separa essas responsabilidades no módulo de conta e pode receber um provedor SMTP depois.

---

## 6. Manutenção e uso

```bash
node server/tools.js stats      # contas, presentes, mídias, visualizações
node server/tools.js messages   # mensagens do formulário de contato
node server/tools.js cleanup    # limpa sessões expiradas
node server/backup.js <pasta>    # backup sem zipar
```

A manutenção roda ao iniciar e a cada hora para limpar sessões vencidas. Presentes não expiram: o link é permanente.

---

## 7. Deploy em produção

Guia detalhado com as opções (Render, VPS com Docker e túnel do Cloudflare): **[DEPLOY.md](DEPLOY.md)**.

1. Instale Node ≥ 22.5 no servidor.
2. Copie o projeto e crie o `.env` com `BASE_URL=https://...`, `HOST=0.0.0.0` e `SESSION_SECRET` forte.
3. Rode com um gerenciador de processos (ex.: `systemd`, PM2 ou NSSM no Windows): `node server/index.js`.
4. Coloque um proxy reverso (Nginx/Caddy) com HTTPS na frente da porta 3000.
5. Faça backups periódicos de `data/` e guarde-os fora do servidor.

### Publicar no GitHub Pages (versão estática)

O `docs/index.html` já está pronto para o GitHub Pages:

1. Crie um repositório no GitHub e envie o projeto (`git init`, `git add .`, `git commit`, `git push`). O `.gitignore` deixa de fora `runtime/`, `data/`, `backups/` e `.env`, então o repositório sobe leve.
2. No repositório, abra **Settings → Pages → Build and deployment**.
3. Em **Source**, escolha **Deploy from a branch**; em **Branch**, selecione `main` e a pasta **/docs**; clique em **Save**.
4. Em alguns instantes o site estará em `https://SEU-USUARIO.github.io/SEU-REPOSITORIO/`.

O GitHub Pages serve apenas arquivos estáticos: nele funciona a vitrine das 6 experiências (o `docs/index.html`). Cadastro, criação de presentes, uploads e links exclusivos precisam de um servidor Node, como descrito acima.

**Deu 404 no GitHub Pages?** Confira:

- A URL correta é `https://SEU-USUARIO.github.io/SEU-REPOSITORIO/` (com a barra final). Se o repositório se chama `SEU-USUARIO.github.io`, a URL não leva o nome do repositório.
- Em **Settings → Pages**, a branch e a pasta precisam ser as mesmas onde está o `index.html`. Este projeto tem `index.html` na raiz **e** em `docs/`: as duas opções funcionam.
- O primeiro deploy leva alguns instantes. Acompanhe na aba **Actions** ou na mensagem do Pages.
- Em conta gratuita, o repositório precisa ser público para o Pages funcionar.
- A página `404.html` incluída mostra um aviso amigável e leva de volta ao início quando algum caminho não existe.

---

## 8. Limitações conhecidas e onde expandir

- Sem envio de e-mail (confirmação de conta, reset de senha): precisa de um provedor SMTP/API e credenciais.
- Armazenamento local dos uploads: para múltiplas instâncias, trocar por S3/R2 (a camada de mídia está isolada em `server/routes/gift-routes.js`).
- Sem editor de legendas individuais por mídia: as legendas e textos são parte do conteúdo do presente.
- Autenticação por e-mail/senha; login social pode ser adicionado em `server/routes/auth-routes.js`.

---

## 9. Créditos

- Gerador de QR Code: [QRCode for JavaScript](http://www.d-project.com/) de Kazuhiko Arase, MIT, distribuído via `qrcode-terminal` — ver `vendor/QRCode/NOTICE.md`.
- Tipografia: fontes do sistema (Georgia/Palatino e Segoe) para funcionar offline.
- Todo o restante do código, textos, ilustrações em CSS/SVG e conteúdo de demonstração foram criados para este projeto.

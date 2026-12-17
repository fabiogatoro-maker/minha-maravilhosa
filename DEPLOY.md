# Publicar o Entrelaços original (com servidor)

O GitHub Pages hospeda **apenas arquivos estáticos**. Ele consegue mostrar a galeria e as 6 experiências (`docs/index.html`), mas não executa o servidor Node que faz cadastro, login, uploads, links exclusivos e o banco de dados.

Para publicar o site completo existem três caminhos:

| Caminho | Custo | Dificuldade | Dados (SQLite + uploads) | Indicado para |
| --- | --- | --- | --- | --- |
| **A. Render** (ou Railway) | Plano com disco é pago | Fácil, direto do GitHub | Disco persistente (necessário) | Quem quer publicar rápido |
| **B. VPS com Docker** | ~US$ 5/mês | Média | Persistente e com controle total | Uso real, vários presentes |
| **C. Cloudflare Tunnel no seu PC** | Grátis | Fácil | Fica no seu computador | Testar ou compartilhar por um tempo |

Em todos os casos o GitHub continua sendo onde o código mora. O GitHub Pages pode continuar servindo a demonstração estática.

---

## O que enviar para o GitHub

Para o projeto completo, envie estes itens (todos leves):

```
server/          public/          vendor/
package.json     Dockerfile       docker-compose.yml
.env.example     README.md        docs/ (opcional, para o Pages)
index.html       404.html         .gitignore
```

**Não envie** `runtime/`, `data/`, `backups/` nem `.env`. O `.gitignore` já cuida disso quando você usa Git. Pela interface do GitHub, evite subir o `runtime` (89 MB) porque o limite de upload pelo navegador é 25 MB por arquivo.

---

## A. Render (mais fácil partindo do GitHub)

> O pacote **`deploy-render.zip`** (136 KB, na raiz do projeto) já contém exatamente o que a Render precisa: `server/`, `public/`, `vendor/` e `package.json`. Extraia e envie essas pastas para o repositório no GitHub.

1. Crie a conta em <https://render.com> e conecte o GitHub.
2. **New → Web Service** e escolha o repositório.
3. Configure:
   - **Runtime:** Node
   - **Build Command:** `echo "sem dependencias"`
   - **Start Command:** `node server/index.js`
   - **Instance Type:** Starter (o plano gratuito não permite disco)
4. Em **Environment variables**:
   - `HOST` = `0.0.0.0`
   - `BASE_URL` = `https://SEU-SERVICO.onrender.com` (coloque a URL final, sem barra no fim)
   - `SESSION_SECRET` = uma frase longa e aleatória
   - `CONTACT_EMAIL` = seu e-mail (opcional)
5. Em **Disks**, adicione um disco:
   - **Name:** `entrelacos-data`
   - **Mount path:** `/opt/render/project/src/data`
   - **Size:** 1 GB
6. **Deploy**. A Render gera HTTPS automaticamente.

> Sem o disco, o banco e as fotos somem a cada deploy ou reinício. Com disco, o volume é persistente.

---

## B. VPS com Docker (recomendado para uso real)

Pré-requisito: uma VPS Linux (Ubuntu, Debian...) com Docker e Docker Compose, e um domínio apontando para o IP dela.

```bash
# 1. copie o projeto para a VPS (git clone, scp ou zip)
cd entrelacos

# 2. configure o ambiente
cp .env.example .env
# edite .env e defina, por exemplo:
#   BASE_URL=https://presentes.seudominio.com
#   SESSION_SECRET=(gere com: openssl rand -base64 48)
#   CONTACT_EMAIL=voce@seudominio.com

# 3. suba o site
docker compose up -d --build
```

O `docker-compose.yml` guarda banco e uploads no volume `entrelacos-data`, que sobrevive a atualizações.

### HTTPS com Caddy

```bash
sudo apt install caddy
```

`/etc/caddy/Caddyfile`:

```caddyfile
presentes.seudominio.com {
    reverse_proxy 127.0.0.1:3000
}
```

```bash
sudo systemctl reload caddy
```

O Caddy emite e renova o certificado HTTPS sozinho. Libere apenas as portas 80, 443 e SSH no firewall.

### Migrar os dados do seu computador

```bash
# no servidor, depois de subir uma vez:
docker cp ./data/. entrelacos:/app/data/
docker compose restart
```

Ou use o backup: `backup.bat` gera um ZIP com banco + uploads; restaure o conteúdo em `data/` no servidor.

### Atualizar o site

```bash
# substitua os arquivos pelo projeto novo e:
docker compose up -d --build
```

Os dados permanecem no volume.

### Backup na VPS

```bash
docker run --rm \
  -v entrelacos_entrelacos-data:/data \
  -v "$PWD/backups:/backup" \
  alpine tar czf /backup/entrelacos-$(date +%F).tgz -C /data .
```

---

## C. Cloudflare Tunnel (no seu computador)

Serve para publicar rapidamente o que já roda em `http://localhost:3000`, sem abrir portas no roteador.

1. Inicie o site: `iniciar.bat` (deixe a janela aberta).
2. Instale o `cloudflared`:
   ```bat
   winget install --id Cloudflare.cloudflared
   ```
3. Abra um terminal e rode:
   ```bat
   cloudflared tunnel --url http://localhost:3000
   ```
4. Ele exibe uma URL `https://algo.trycloudflare.com` acessível de qualquer lugar.

Limitações: seu computador precisa ficar ligado e a URL gratuita muda a cada execução. Para um endereço fixo, use uma conta Cloudflare com domínio e um *named tunnel*.

---

## Configuração importante

| Variável | Valor em produção |
| --- | --- |
| `HOST` | `0.0.0.0` |
| `PORT` | normalmente definida pela plataforma (a Render envia automaticamente) |
| `BASE_URL` | URL pública final, com `https://` e sem barra no final |
| `SESSION_SECRET` | segredo longo e aleatório |
| `DATA_DIR` | no Docker já é `/app/data` (volume) |

Com `BASE_URL` em HTTPS, os cookies usam `Secure` automaticamente. Se você trocar o endereço público depois, os QR Codes e links novos passam a usar o novo endereço.

## Qual escolher?

- Quer o site no ar hoje, sem servidor: **C** (túnel) ou **A** (Render com disco).
- Quer um endereço bonito e estável: **B** (VPS + domínio).
- Quer só mostrar os modelos: o **GitHub Pages** com o `docs/index.html` já resolve.

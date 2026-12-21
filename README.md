# Sogrape Projects Hub

App interna da Sogrape (Digital & Data) que junta num só sítio todos os projetos de D&D e IT. Tem duas secções, escolhidas no topo:

- **Projetos**: todos os projetos (os da folha "Projects" do Excel Digital Projects Status), com estado, % de execução, equipa, to-dos e comentários. Exporta o Excel igual ao original.
- **Agentic Hub**: as agentic applications, com um board Kanban por estado, a ficha completa de cada app (equipa, stack, ambientes, BDs, alojamento, repositório, governo) e um Credentials Vault de secrets cifrado no browser.

O repositório, o domínio da Vercel, o projeto Firebase e a base de dados mantêm o nome antigo (`agentic-apps-manager`, `agentic-apps-prod`).

Stack: Vite, React 19, TypeScript, Tailwind v4, Firebase Auth (Microsoft) e Firestore (base de dados `agentic-apps-prod` no projeto `sogrape-ai-studio`). O alojamento é estático na Vercel e não há backend.

---

## 1. Correr localmente

Precisas do Node 20 ou mais recente.

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # testes da criptografia, do parser de .env e do Excel dos projetos
npm run build    # build de produção para dist/
```

Para testar sem tocar na base de dados de produção, usa os emuladores do Firebase (precisa de Java 11 ou mais recente):

```bash
npm run emulators                       # Auth e Firestore locais, com as regras deste repositório
VITE_USE_EMULATORS=1 npm run dev        # a app passa a usar os emuladores
```

Com os emuladores ligados, entra-se pela consola do browser com `__emulatorSignIn('bruno.justa@sogrape.pt')` (só existe em desenvolvimento).

A configuração Firebase já vem no código (é pública por desenho). Para a mudar, copia `.env.example` para `.env.local` e preenche.

## 2. Configuração Firebase (uma vez)

1. **Authentication → Sign-in method → Microsoft**: já está ativo no `sogrape-ai-studio`. Recomendado: definir `VITE_MS_TENANT_ID` com o ID do diretório Entra da Sogrape, para o ecrã de login só aceitar contas da Sogrape.
2. **Authentication → Settings → Authorized domains**: acrescenta o domínio da Vercel (por exemplo `agentic-apps-manager.vercel.app`) e, se usares, o domínio próprio.
3. **Regras do Firestore**: publica `firestore.rules` na base de dados `agentic-apps-prod`. Sem isto, nada funciona.
   - Pela linha de comandos: `npx firebase-tools login` e depois `npm run deploy:rules`. O `firebase.json` já aponta para a base de dados certa.
   - Ou pela consola: Firestore, escolhe a base de dados **agentic-apps-prod** no seletor, separador Rules, cola o conteúdo de `firestore.rules` e publica.
4. Não precisas de índices compostos.

## 3. Deploy na Vercel

1. Importa o repositório `BrunoJusta/agentic-apps-manager` na Vercel.
2. Framework: **Vite**. Build: `npm run build`. Output: `dist`.
3. Variáveis de ambiente opcionais: `VITE_MS_TENANT_ID` (recomendada) e as do `.env.example`, se quiseres sobrepor a configuração.
4. O `vercel.json` já trata das rotas da SPA e de alguns cabeçalhos de segurança.

## 4. Primeiro arranque

1. Entra com `bruno.justa@sogrape.pt`. É o **Admin de arranque**: o documento dele é criado sozinho no primeiro login, e as regras nunca deixam que seja despromovido nem desativado.
   - Em **Projetos → Importar Excel** escolhe o Digital Projects Status. Só se lê a folha "Projects <ano>". Faz-se uma vez: importar de novo cria duplicados.
2. Vai a **Credentials Vault → Inicializar o Credentials Vault**. Escolhes a tua passphrase pessoal (12 caracteres ou mais). O browser gera as tuas chaves e a chave do Credentials Vault, e ficas com o Credentials Vault aberto.
3. Vai a **Access Control → Dar acesso** e acrescenta as pessoas (só emails `@sogrape.pt`), com o papel certo. Quem não está nesta lista não entra.
4. Cada Editor entra, abre o **Credentials Vault** e cria as suas chaves pessoais. Aparece-lhe uma impressão digital (por exemplo `3F2A 91C0 77B1 0D4E`).
5. Em **Access Control**, carregas em **Dar acesso ao Credentials Vault** e confirmas com a pessoa que a impressão digital é a mesma. Esse acesso é dado para a chave **daquela** pessoa.
6. Recomendação: ter sempre **pelo menos 2 Admins com acesso ao Credentials Vault**. Se o único Admin esquecer a passphrase, os secrets perdem-se.

## 5. Papéis

No Agentic Hub manda o papel global:

| Papel  | Board e fichas | Editar apps | Secrets | Access Control e rotação |
|--------|----------------|-------------|---------|----------------------------------|
| Viewer | Sim            | Não         | Nunca (nem os nomes das variáveis e secrets) | Não |
| Editor | Sim            | Sim         | Se um Admin lhe der acesso ao Credentials Vault | Não     |
| Admin  | Sim            | Sim, e apagar | Sim   | Sim                              |

Nos Projetos manda a pertença a cada projeto:

| Quem | Ver | Comentar | To-dos | Editar ficha, estado e % | Criar projeto | Apagar |
|------|-----|----------|--------|--------------------------|---------------|--------|
| Qualquer utilizador ativo | Tudo | Sim | Não | Não | Só Editors e Admins | Não |
| Membro do projeto | Tudo | Sim | Sim | Não | | Não |
| Editor do projeto (o PM, e os membros marcados "Edita") | Tudo | Sim | Sim | Sim | | Não |
| Admin | Tudo | Sim | Sim | Sim | Sim | Sim |

- O PM tem nome (obrigatório) e conta (opcional). Na importação só vem o nome; enquanto o PM não tiver conta ligada, só os Admins editam o projeto.
- Approver, Supporter, Consulted e Steering são texto livre, como no Excel, e não dão acesso a nada.
- Cada um apaga os seus comentários; os Admins apagam qualquer um. As entradas automáticas de estado só os Admins apagam.

## 6. Como funciona a segurança

- **Login**: Microsoft, só `@sogrape.pt` e só quem estiver na coleção `users` com `active: true`. Isto é garantido nas regras do Firestore, não só na interface.
- **Credentials Vault, cifrado no browser**: o Firestore só guarda texto cifrado.
  - Cada pessoa tem um par de chaves RSA-OAEP 3072. A chave privada é cifrada com AES-256-GCM, com uma chave derivada da passphrase pessoal (PBKDF2-SHA256, 600 000 iterações). A passphrase nunca sai do browser.
  - Existe uma chave do Credentials Vault (AES-256-GCM). Para cada pessoa com acesso, essa chave é embrulhada com a chave pública dela (`vaultGrants/{email}`).
  - Cada item do Credentials Vault (variável ou secret) é cifrado com a chave do Credentials Vault, com IV aleatório e AAD igual ao caminho do documento (`vaultItems/{id}`), para que um texto cifrado não possa ser trocado de sítio.
  - Nem o Firebase, nem a Vercel, nem quem tiver acesso à consola consegue ler os valores.
- **Bloqueio automático** após 15 minutos sem atividade. Ao recarregar a página, o Credentials Vault também volta a bloquear (a chave só vive em memória).
- **Valores revelados** escondem-se sozinhos após 30 segundos.
- **Auditoria**: revelar, copiar, exportar, importar, criar, alterar e apagar secrets, dar e retirar acesso, rodar a chave, gerir utilizadores e logins ficam registados na coleção `audit`. Ninguém pode editar nem apagar registos. Para já não há página na app para os consultar; consultam-se na consola do Firebase.
- **Rotação**: em Access Control, "Rodar chave" gera uma chave nova, volta a cifrar todos os secrets e renova os acessos numa única escrita atómica. Faz isto quando alguém que tinha acesso sai da equipa.
- **Variáveis e secrets vivem só no Credentials Vault**, ambos cifrados. As apps guardam apenas a ligação (o id do item) por ambiente; na ficha vê-se o nome, nunca o valor. Valores só se revelam, copiam ou editam na página Credentials Vault.

## 7. Funcionalidades

### Projetos

- **Todos os projetos**: tabela igual ao Excel (por defeito, agrupada por macro projeto) ou Kanban por estado.
  - Os 7 estados do Excel: Not Started, On-Track, Delayed, At Risk, On hold, Hypercare e Completed. A barra "Estado do portfólio" mostra quantos há de cada e também filtra.
  - Os Completed ficam escondidos até se escolher Completed na barra.
  - Filtros (pesquisa, equipa, estado, "só os meus", agrupar) e a vista ficam no URL.
  - No Kanban, arrastar um cartão abre "Atualizar estado" já com a nova coluna escolhida. Só se arrastam os projetos que se podem editar.
- **Ficha do projeto** com Visão geral (descrição, deliverables, planeamento, apps ligadas, equipa, governação, próximos to-dos), To-dos e Comentários.
- **Atualizar estado**: estado, % de execução (de 5 em 5) e status description. Cada mudança fica registada nos comentários, com quem mudou, de que estado para qual e a %.
- **To-dos**: texto, responsável (um membro), data e feito. Os membros criam e fecham. **Os meus to-dos** junta, de todos os projetos, o que está atribuído a cada um, com os atrasados a vermelho. Não há notificações.
- **Apps ligadas**: cada app do Agentic Hub pode estar ligada a um projeto, no máximo. A ligação vê-se na ficha do projeto e na ficha da app.
- **Exportar Excel**: gera o Digital Projects Status com a folha "Projects <ano> (ATUALIZAR)", igual ao original: colunas B a V com os mesmos títulos, colunas escondidas, larguras, painéis fixos, filtro, lista de estados com as cores, % de 0 a 1, datas como datas e "Status a dd/mm" com a data da exportação. O molde é `public/projetos-template.xlsx`, gerado a partir do Excel original com `node scripts/make-excel-template.mjs <ficheiro.xlsx>` (sem dados nem ligações ao SharePoint).
- **Importar Excel** (só Admins, uma vez): lê a mesma folha e cria um projeto por linha.

### Agentic Hub

- **Lifecycle Management**: o pipeline em curso, numa só tab com dois modos (Kanban ou Tabela), escolhidos no fim da barra de filtros.
  - Kanban com as colunas Idea, Discovery, In Development e QA / UAT, que se ajustam à largura do ecrã. Arrastar um cartão muda o estado; largar na zona "Production" passa a app para o Production Portfolio.
  - Pode ser agrupado por estado, maturidade, conta do repositório ou área.
  - Os filtros (maturidade, prioridade, conta do repositório, stack, "as minhas") e o modo ficam no URL, por isso dá para partilhar o link.
- **Production Portfolio**: apps em Production ou Shelved saem do board e ficam nesta tab, em cartões ou tabela, com filtro Production / Shelved.
- **Pedidos**: em cada app (sobretudo as que estão em produção) registam-se alterações, updates, novos módulos e bugs, com estado (Novo, Em análise, Em curso, Concluído, Rejeitado), prioridade, quem pediu e data pretendida. Qualquer utilizador ativo regista; Editors e Admins mudam o estado.
- **Owner**: cada app tem um owner, editado e mostrado em Governance.
- **Gate de Production**: uma app só passa para Production com owner e ambiente de produção (alojamento, URL e BD) preenchidos. O repositório é opcional, porque algumas apps do Google AI Studio têm o código dentro do ambiente Google; nesse caso escolhe a conta "Google AI Studio".
- **URLs da app por ambiente** (DEV, QA, PROD): preenchidos na ficha (Editar, secção Ambientes), aparecem em "URLs da app" na visão geral, como atalhos no topo da ficha e como links na tabela.
- **Ficha da app** com os separadores Visão geral, Pedidos, Ambientes e Credentials Vault (DEV, QA e PROD), Governance.
- **Credentials Vault** (página própria): cria-se aqui cada variável ou secret, com nome, tipo, nota e data de "rodar até" (aviso a 30 dias). Mostra onde cada item está ligado e permite revelar, copiar, editar e apagar. Apagar um item tira-o de todas as apps.
  - Importar um `.env` colado: o parser sugere o que é secret, e os itens podem ficar logo ligados a uma app e ambiente.
  - Um mesmo item pode ser ligado a várias apps (por exemplo, uma chave partilhada). Nomes repetidos são permitidos; a nota serve para os distinguir.
- **Variáveis e secrets na ficha**: em Ambientes e Credentials Vault, "Ligar do Credentials Vault" deixa escolher itens pelo nome; "Desligar" tira a ligação sem apagar o item. "Exportar .env" junta os itens ligados a esse ambiente (precisa do Credentials Vault aberto, fica registado na auditoria).
- **Migração**: variáveis e secrets do modelo antigo (dentro de cada app) aparecem num aviso no Credentials Vault; "Migrar para o Credentials Vault" cifra-os e liga-os às mesmas apps e ambientes.
- **Pesquisa global** com Ctrl K ou ⌘K: projetos, apps e nomes dos itens do Credentials Vault (só para Editors e Admins). Os valores nunca são pesquisáveis.
- **Importar JSON** de apps (sem secrets).

### Linguagem visual

Estilo do backoffice (inspirado no DESIGN.md da Vercel): tinta `#171717` e cinzas, linhas finas e sombras empilhadas (`--ring`, `--e2`, `--e4`, `--shadow`) em vez de bordas. Tudo o que se clica é pill. A única cor viva vem dos dados: cada fase (estado) e cada área tem a sua cor da paleta terrosa da Sogrape, passada ao CSS por `--c` e usada só em pontos, tints e etiquetas. Fontes: Outfit (títulos e controlos), Geist (texto) e Geist Mono (números). Os tokens estão em `src/index.css` e as cores das entidades em `src/lib/colors.ts`.

## 8. Modelo de dados (Firestore `agentic-apps-prod`)

```
users/{email}                 perfil, papel, ativo
userKeys/{email}              chave pública + chave privada cifrada com a passphrase
vault/meta                    versão da chave do Credentials Vault + bloco de verificação
vaultGrants/{email}           chave do Credentials Vault embrulhada para essa pessoa
apps/{appId}                  ficha da app (ambientes com as ligações ao Credentials Vault em vaultRefs)
vaultItems/{id}               variável ou secret: nome, tipo, nota, rodar até, iv, ct (cifrado)
apps/{appId}/secrets/{id}     antigo: só existe até ser migrado para o Credentials Vault
apps/{appId}/requests/{id}    pedidos (alterações, updates, novos módulos, bugs)
apps/{appId}/history/{id}     antigo: histórico, já não é escrito nem mostrado
audit/{id}                    registo de auditoria (só acrescentar)
projects/{id}                 projeto: colunas do Excel, pm {name,email}, members, memberEmails, editorEmails, appIds
projects/{id}/todos/{id}      to-do: texto, assignee {name,email}, due, done
projects/{id}/comments/{id}   comentário (kind "comment") ou mudança de estado (kind "status", com from, to, pctFrom, pctTo)
```

## 9. Testes das regras (opcional)

Os testes em `rules-tests/` validam as regras contra o emulador do Firestore. Precisam de Java 11 ou mais recente.

```bash
npm run test:rules
```

## 10. Limites conhecidos

- Se alguém esquecer a passphrase, não há recuperação. A pessoa repõe as chaves e um Admin volta a dar acesso. Os secrets não se perdem enquanto houver outra pessoa com acesso.
- A rotação atómica suporta até cerca de 500 escritas (itens do Credentials Vault + acessos) numa só operação.
- Ao copiar um secret, a app não consegue limpar a área de transferência do sistema depois.
- O login depende de a conta Microsoft ter o email preenchido (as contas da Sogrape têm).
- Nos Projetos, só Editors e Admins leem a lista de utilizadores. Um PM que seja Viewer escolhe membros escrevendo o email.
- A lista de estados do Excel original (validação de dados) não inclui Hypercare; a exportação mantém-na assim.

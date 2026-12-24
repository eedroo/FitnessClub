# FitnessClub — Decisões de arquitectura

App de treino independente, nascido do "Foco no corpo" do MYGLOW (commit `73f7028` do MYGLOW; plano em `docs/FOCO-NO-CORPO-SEPARACAO.md` do repositório `eedroo/myglow`). PWA, PT-PT, PT-BR e EN (cada uma escrita de forma nativa), tema claro/escuro/sistema.

## Separação do MYGLOW (decisões tomadas)
- **Contas:** próprias — banco (Neon novo) e login separados do MYGLOW. Sem partilha de base de dados.
- **Utilizadores:** só a dona do projeto usava o Foco no corpo: não há migração de contas. O histórico dela pode ser copiado com `scripts/copy-my-data.ts` (opcional).
- **Premium:** interruptor próprio no admin (recurso `pro`, que cobre o app inteiro). A dona do projeto é admin (`ADMIN_EMAILS`).
- **Nome:** FitnessClub (repositório `eedroo/FitnessClub`). Domínio a definir.
- **Sem diário:** terminar uma sessão já não marca os checks do diário do MYGLOW; uma ponte futura seria uma API pequena com token por utilizador e autorização explícita (§8 do plano), nunca o banco partilhado.
- **Rotas na raiz:** o que no MYGLOW vivia em `/body/*` passa para a raiz (`/`, `/session`, `/exercises`, …); as boas-vindas do treino são o onboarding (`/welcome`).

## Linguagem visual
- **App nativo do iPhone** (pedido da dona do projecto): segue as Human Interface Guidelines — fonte do sistema, cores de sistema claras e escuras, listas agrupadas, barra de navegação com título grande, tab bar e barras translúcidas, folhas que sobem de baixo, interruptores e segmented control do iOS, um único acento grafite. Sem fontes externas, dourado, vidro nem sombras nos cartões. O tema segue o do sistema por defeito (`User.theme` = `SYSTEM`).
- **Vidro líquido** (pedido da dona do projecto): superfícies translúcidas e desfocadas sobre orbes tingidas pelo acento, cápsulas, tab bar flutuante. Cor oficial grafite (prata no escuro), escolhida pela dona do projecto, sem escolha de cor pela pessoa; azul (`--highlight`) só nos detalhes do corpo (mapa muscular, exercício em foco, descanso, gráficos). Ícone: haltere prateado sobre placa de grafite.
- **Página de entrada** (`/start`) para quem chega sem sessão, no padrão do ecrã de boas-vindas das apps da Apple.

## Stack
- Next.js 14 App Router + TypeScript, Prisma + Neon (Postgres), Auth.js v5 (Credentials, JWT), Zod, Vercel
- CSS próprio com CSS variables + classes de componente (sem Tailwind, sem shadcn); prefixo `mg-` herdado do MYGLOW
- next-intl (sem prefixo de locale no URL, locale via cookie + preferência do user; `PT_PT`, `PT_BR`, `EN`)
- next-themes (`data-theme`, opções LIGHT / DARK / SYSTEM, sistema por defeito)
- Luxon (datas e fusos)
- Inngest (aviso de fim de descanso), Web Push (VAPID), Resend (emails), Upstash (rate limit), Sentry (UE)
- Vitest

## Regras
- CSS: mapear componentes primeiro → cada componente tem classes em `src/styles/components/*.css` com prefixo `mg-`. Inline style só para ajuste pontual de uma instância reutilizada.
- Tokens de cor/espaço/raio/sombra só em `tokens.css` (claro e escuro).
- Server Components para páginas e leitura de dados (Prisma só corre no servidor). `'use client'` apenas em componentes interactivos. Mutações por Server Actions validadas com Zod.
- Datas de calendário são strings `YYYY-MM-DD` (`DateISO`) no fuso do user; conversão para `Date` só com `toDbDate`/`fromDbDate`; timestamps em UTC.
- Semana começa ao **domingo**; lógica de semanas só em `src/lib/weeks.ts`.
- Peso em gramas inteiras; introduzido em kg (aceita vírgula ou ponto).
- Commits: um commit por passo, no fim, com `vitest`, `tsc --noEmit` e build a passar. Alterações cirúrgicas.
- Testes: só Vitest + lista de verificação manual (sem Playwright).

## Conta e privacidade
- Emails transaccionais via Resend: 6 templates (confirmação, recuperação, confirmar email novo, aviso ao email antigo, palavra-passe alterada, conta apagada) nas 3 línguas.
- Tokens de email guardados só como hash SHA-256, de uso único: confirmação 24 h, recuperação e alteração de email 1 h.
- `sessionVersion` invalida os JWT (verificada a cada 5 min): reset/alteração de palavra-passe, alteração de email e "terminar sessão em todos os dispositivos".
- A confirmação de email não bloqueia o uso (só um aviso no topo, escondível 3 dias).
- Exportação de dados em JSON `fitnessclub-export-v1`.
- Apagar a conta = remoção imediata em cascata.
- Peso e meta são dados de saúde: consentimento explícito (`wellbeingConsentAt`), pedido no registo e retirável; sem ele o peso e a meta ficam desactivados (nem se mostram nem se gravam).
- Idade mínima 16 anos (nos Termos).
- Versões dos Termos e da Política de Privacidade com re-aceitação quando mudam. Textos legais são rascunho até revisão jurídica. Responsável pelos dados: Onda.
- IA (Fase B) só com consentimento próprio (`User.aiConsentAt`), pedido antes do primeiro uso e retirável nas Definições. Vai para o Gemini só o perfil de treino e os números dos treinos; nunca o nome, o email, o peso do corpo, a meta nem fotos.

## Premium e operação
- Plano `FREE`/`PREMIUM` lido do servidor por pedido (nunca no JWT), com origem (`MANUAL`, `GIFT`, `PAID` mais tarde) e data de fim opcional. Sem pagamentos por agora.
- Um recurso, `pro`, com interruptor global (`HIDDEN`/`PREMIUM`/`ALL`, sem novo deploy, por defeito `ALL` — o app está aberto a todos; cada funcionalidade nova decide-se grátis ou premium quando for lançada) e excepções por pessoa; a verificação que conta é sempre no servidor (`requireFeature`). Sem acesso: os treinos mostram o cadeado; as definições, a exportação e apagar a conta continuam abertas.
- Administração em `/admin` só para `ADMIN_EMAILS` (os outros recebem 404), sem acesso aos treinos nem ao peso de ninguém.
- Actividade diária em `UserActiveDay` (um registo por dia no fuso da pessoa) para DAU/WAU/MAU.
- Sentry na região UE, sem dados pessoais (só o id interno) nem Session Replay.
- Vercel Analytics (sem cookies) só nas páginas públicas.
- Notificações: só o push de fim de descanso; a permissão só é pedida depois de um gesto ("Activar"); iOS só com o app instalado no ecrã inicial (16.4+). Subscrições que respondem 404/410 são apagadas.

## Treino (do Foco no corpo do MYGLOW, F16)
- **Acesso:** todo o treino é do recurso `pro`. Sem ele, as páginas levam a `/locked` (cadeado premium) e as acções respondem 404.
- **Biblioteca:** free-exercise-db (Unlicense) importada para a DB pelo seed em cada deploy, com imagens no Vercel Blob (na v1 os URLs do Blob do MYGLOW; `scripts/fitness/import-images.ts --reupload` cria a cópia própria). Exercícios próprios por pessoa.
- **Exercícios da casa:** `content/exercises/extra/exercises.json` (ids `FC_*`, textos escritos nas 3 línguas, medida explícita) entram no mesmo seed como LIBRARY; mobilidade, ginástica e alongamentos ficam fora da gamificação (sem padrão de força). Fotos próprias, nunca de terceiros: em `images.json` pelo id quando existirem.
- **Modelo «Mobilidade, flexibilidade e ginástica»:** 8 treinos, um «Antes» (ativação e ginástica) e um «Depois» (alongamento) para cada dia (Pull, Pernas 1, Push, Pernas 2); séries «por lado» = 1 série por lado. Os modelos podem trazer notas de programa e de treino (`notes: true` → `fitness.templates.<id>.notes` e `workoutNotes.<key>`), que ao copiar ficam como notas da pessoa.
- **Estrutura:** Programa → Treino → Item. As séries ficam em `SessionSet`, ligadas ao exercício (histórico por data).
- **Sessão:** uma activa de cada vez; tempos sempre a partir de timestamps; descanso por item, depois por exercício, depois pela preferência; sessão esquecida há mais de 6 h termina na última série.
- **Aviso de fim de descanso:** push só com o app em segundo plano (job Inngest `fitness-rest-alert`, TTL 60 s).
- **Fim da sessão:** abre o resumo da sessão (já não marca checks de nenhum diário).

## Peso e evolução (do Corpo II do MYGLOW, F17)
- **Peso diário** (com consentimento de dados de saúde): 1 registo por dia; a média semanal (domingo a sábado) é o número principal; tendência de 7 dias; objectivo ganhar / manter / perder com ritmos fixos e linguagem neutra.
- **Recordes:** peso, e1RM (Epley, até 12 reps) e reps por peso, gravados na série e recalculados ao editar.
- **Comparação** com a sessão anterior por exercício.
- **Mapa muscular** com recuperação: menos de 48 h, 48 a 72 h, mais de 72 h.
- Nunca sugere dietas nem suplementos.

## Treino (pedidos da dona do projecto, já no MYGLOW)
- O exercício em foco (borda acesa) é o último com série registada; cumpridas as séries do alvo, o foco passa logo ao exercício seguinte por fazer, mesmo durante o descanso (`focusExercise`).
- A comparação com a anterior é um cartão 2×2 (séries, reps, volume, kg por rep; ▲ verde quando sobe, o resto neutro) na página do exercício e em cada exercício da sessão (contra a última vez).
- As séries aparecem em linhas com a hora e os números grandes com a unidade pequena; no histórico, da mais recente para a mais antiga.
- Na página do exercício, só uma linha curta debaixo do nome; o resto em "Detalhes e ações". "Voltar" regressa à página anterior.
- O gráfico do peso liga as pesagens (sem a média de 7 dias).
- Navegação com 4 itens: Treinos · Sessões · Dia · Corpo; os exercícios abrem-se a partir de Treinos.

## Boas-vindas, definições e conta
- **Onboarding = boas-vindas do treino** (`/welcome`, 4 passos: olá, descanso, aviso de fim de descanso, modelo ou do zero). Concluir grava as preferências e `User.onboardedAt`; sem `pro` também se conclui (o modelo de programa só se copia com `pro`) e a pessoa vê o cadeado.
- **Definições** (`/settings`, abertas com ou sem `pro`): perfil, conta (email, palavra-passe), preferências (língua, tema, fuso), treino (descanso por defeito, aviso, ecrã aceso — só com `pro`), aviso de fim de descanso neste dispositivo, privacidade (consentimento de saúde, exportação, documentos), sessões e zona de perigo.
- **Apagar a conta:** remove séries e programas antes do utilizador (as séries e os itens apontam para exercícios sem cascata; um exercício próprio já usado bloqueava a remoção — bug herdado do MYGLOW).

## Progressão e comparação (pedido da dona do projecto)
- **Progressão dupla:** com um alvo de reps (ex.: 3 × 5–8), cada sessão soma uma rep à última vez na primeira série que a pode receber sem ficar mais de 1 rep acima da seguinte (6,5,5 → 6,6,5 → 7,6,5 → … → 8,8,8). Tudo no máximo → sobe a carga (+2,5 kg; halteres e kettlebells +2 kg) e as reps voltam ao mínimo. Da última vez com séries em falta → primeiro completá-las. Peso do corpo no topo → "torna-o mais difícil". Lógica pura em `src/lib/fitness/progression.ts`; a próxima série vem preenchida com a sugestão.
- **Comparação nos resumos:** o resumo da sessão compara volume, carga máxima, reps e séries com a última vez do mesmo treino (treino livre: o treino livre anterior) e cada exercício com a última vez; na tab Dia, cada sessão do dia compara-se da mesma forma (nunca com o dia anterior, que pode ser de descanso ou de outro treino).
- **Notas pessoais:** programa (`FitnessProgram.notes`), treino (`FitnessWorkout.notes`) e exercício (`ExerciseNote`, uma por pessoa e exercício, também da biblioteca), escritas pela pessoa ou pela IA (`notesByAi`/`byAi`; editar à mão tira a marca). Entram na exportação.

## Perfil de treino (Fase A)
- `TrainingProfile` (1 por pessoa): objectivos, nível, equipamento, músculos em foco (partes do mapa), dias da semana, tempo por treino, pedidos e o que evitar. Preenchido nas boas-vindas e editável em `/training-profile`; aberto a todos (sem `pro`). Entra na exportação.
- O peso dado no perfil vai para o peso diário de hoje, só com o consentimento de dados de saúde.
- Sem IA, o perfil escolhe o modelo sugerido (`recommendTemplate`): 4+ dias → superior/inferior; 3 → push · pull · legs (iniciante: corpo inteiro); 1–2 → corpo inteiro; só saúde sem ginásio → alongamentos.
- "Voltar" na página do exercício regressa à página de onde se veio (histórico do app em `sessionStorage`; o `document.referrer` não muda nas navegações do Next).

## IA (Fase B)
- **Modelo:** Gemini 3.8 Flash por REST (o 2.5 Flash deixou de estar disponível para contas novas; `GEMINI_MODEL` muda-o sem deploy de código) (`src/lib/ai/gemini.ts`), chave só na Vercel (`GEMINI_API_KEY`), saída JSON com `responseSchema` e validação com Zod. `AI_FAKE=1` (só fora de produção) responde sem chave, para testar.
- **Acesso:** recurso `ai`, por defeito só Premium; o consentimento e a chave também contam. Política de Privacidade e Termos na versão `2026-11-19` (re-aceitação); a versão do código ganha a uma `LEGAL_*_VERSION` mais antiga na Vercel.
- **Jobs:** a IA corre só no Inngest (`ai-program`, `ai-insight`, `ai-insight-cron` de hora a hora); sem Inngest, fora de produção, o job corre no próprio processo; em produção o pedido fica "falhado".
- **Perguntas a cada programa (pedido da dona do projecto):** um programa pode ser 2× por semana, outro de segunda a sexta, outro na praça. As perguntas (objectivos, nível, equipamento, foco, dias e tempo, pedidos) fazem-se em "Novo programa" → "Criar com IA", sugeridas com as respostas da última vez, e ficam no pedido (`AiRequest.facts`); as boas-vindas já não as fazem. "Pedir outro" repete as mesmas respostas. Pedidos falhados ou presos não gastam o limite; admins sem limite.
- **Programa:** candidatos da biblioteca filtrados pelo equipamento e nível (até 320, primeiro os dos modelos e com imagens); a IA só pode usar esses ids — os outros caem fora e, acima de 20 %, o pedido falha (uma nova tentativa com o motivo). A pessoa revê antes de guardar; ao guardar, as notas do programa e dos treinos ficam marcadas como da IA e as notas de exercício só entram onde a pessoa não escreveu a sua. Limite: 3 por dia, 15 por mês.
- **Retrospectiva semanal:** ao domingo às 9h no fuso da pessoa, para a semana (domingo a sábado) que acabou, só se houve treinos; também pedida à mão (uma por semana). A app calcula os factos (`weekFacts`: sessões, séries, reps, volume contra a semana anterior, recordes, exercícios principais, exercícios parados há 3+ semanas); a IA só interpreta e cada número do texto tem de existir nos factos (`checkInsight`). Push "A tua semana em revista" a quem tem notificações.
- **Custo:** cada pedido guarda tokens e custo (US$ 0,75 / 3,75 por milhão de tokens de entrada / saída, preço do nível pago; no gratuito não se paga); `/admin/ai` mostra o mês, os 30 dias por tipo e por pessoa. Nunca se guarda o prompt.

## Gamificação (Fase D)
- **Tudo calculado do histórico** (nada guardado): editar ou apagar uma sessão corrige XP e emblemas; as sessões copiadas do MYGLOW contam.
- **XP (externo):** sessão terminada 50; série 2 (até 30 por sessão); recorde 15 (até 3 por sessão); semana cumprida 100. Semana cumprida = os treinos do plano (dias do perfil), no máximo 2; a semana em curso não parte a sequência. Nunca carga absoluta.
- **Níveis só com números, sem tecto (decisão da dona do projecto):** até ao 10 sobe depressa (2 = 100 XP … 10 = 4500), daí cada nível custa 1000 XP (~2–3 semanas de treino regular).
- **Emblemas:** 1.º treino, 10/50/100/250 treinos, 1.º recorde, 25/100 recordes, 1000 séries, 4/12/26 semanas seguidas (metas de grupo na Fase C). Arte em `public/game/` (WebP 256 px, limpa e recortada a partir dos PNG enviados pela dona do projecto): molduras de nível por faixa (1, 10, 25, 50, 100), 12 emblemas (por ganhar: cinzento e transparente) e 5 medalhas de força.
- **Nível de força (interno, só a pessoa vê):** Bronze → Prata → Ouro → Platina → Diamante. Com carga: 1RM estimado ÷ peso do corpo mais recente (só com o consentimento de saúde); com o peso do corpo: melhor nº de repetições numa série. Só exercícios com padrão (`STRENGTH_STANDARDS`): básicos com barra, alguns com halteres (carga registada = soma dos dois halteres), barra fixa, flexões e paralelas. **Um padrão único para todas as pessoas, sem pedir género**, com rácios subidos 25 % em 2026-11-22 a pedido da dona (ex.: supino com barra 0,5 / 0,75 / 1,0 / 1,25 / 1,55 × o peso).
- **Na sessão:** selo do nível de força ao lado do nome do exercício, recalculado no cliente logo a seguir a cada série. O resumo da sessão mostra o XP ganho, a subida de nível e os emblemas novos.
- Mostrar os níveis de força no perfil público fica para a Fase C (desligado por defeito).

## Atividades (pedido da dona do projecto)
- **Outros treinos, como no app Saúde do iPhone:** ~80 tipos em 13 grupos (força, cardio, caminhada e corrida, ciclismo, água, corpo e mente, dança, lutas, desportos de equipa, raquetes, neve, ar livre, outros), registados à mão em `Activity`: dia e hora de início, duração, esforço 1–10 (leve, moderado, difícil, máximo) e distância nos tipos que a têm.
- Aparecem nas Sessões (misturadas com as sessões, por data), no Dia (e contam como dia com treino) e na retrospectiva semanal da IA. Até um ano para trás, nunca no futuro.
- **XP:** 1 por minuto (até 90); contam como treino para a semana cumprida e para os emblemas de treinos; não dão recordes nem nível de força.
- Entram na exportação e apagam-se com a conta.

## Rede social — Fase C1
- **Toda a conta é um perfil (pedido da dona do projecto):** o @ (3–20 de a-z, 0-9, _ e ., alguns reservados) e o nome escolhem-se nas boas-vindas; contas antigas recebem um @ automático (a partir do nome) que podem mudar no Eu. As regras da comunidade estão nos Termos (aceites no registo). Publicar é sempre opcional.
- **Feed:** as publicações em destaque; o "+" abre a nova publicação (texto, fotos, treino, quem vê).
- **Visibilidade por publicação:** pública (qualquer pessoa com conta) ou só amigos (por defeito). Feed = as minhas, as dos amigos e as públicas, filtro Todos/Amigos. Nunca sem sessão iniciada (nada é público na web).
- **Amizade mútua** (pedido e aceitação; pedir a quem já me pediu aceita logo). **Bloquear** esconde as duas pessoas uma da outra (perfil, posts, comentários, pesquisa, avisos) e desfaz a amizade.
- **Treino partilhado:** retrato guardado no post (nome, data, duração, séries, volume, recordes e exercícios; ou tipo, duração e distância da atividade) — nunca o peso do corpo. "Partilhar no feed" no resumo da sessão e na atividade.
- **Perfil público:** @, nome, bio, nível, emblemas ganhos e nº de amigos; níveis de força só se a pessoa ligar "Mostrar os meus níveis de força" (desligado por defeito).
- **Avisos:** sino no Feed (pedido, amizade aceite, gosto, comentário); push só para pedido, aceite e comentário.
- **Moderação:** denúncias (8 motivos) de posts, comentários e pessoas; `/admin/reports` esconde ou volta a mostrar e fecha as denúncias. O autor vê o seu post escondido com o aviso.
- **Limites por dia:** 20 posts, 200 comentários, 50 pedidos de amizade, 30 denúncias.
- **Navegação:** 5 separadores — Feed · Treinos · Sessões · Dia · Eu (o Corpo passou a Eu: o meu perfil e o corpo).
- Termos e Política na versão `2026-11-19.2` (regras da comunidade e dados sociais). Entra tudo na exportação; apagar a conta apaga tudo em cascata.
- **Treinos:** cabeçalho com o nível e a barra de XP; depois os programas, "Novo programa", os meus exercícios e a retrospectiva da semana. Na página do exercício o selo do nível de força (leva às conquistas) e, em "Detalhes e ações", a progressão até à medalha seguinte em kg de 1RM estimado (ou repetições/segundos) e o que falta.

## Fotos — Fase C2
- **Vercel Blob** (store público; a variável `BLOB_READ_WRITE_TOKEN` vem da integração). Os URLs são longos e impossíveis de adivinhar; uma foto de uma publicação "só amigos" abre para quem tiver o link (como noutras redes).
- **Envio directo do telemóvel** (`@vercel/blob/client`): o servidor (`/api/blob/upload`) só dá o token depois de verificar a sessão, o caminho da própria pessoa (`posts/<id>/…`, `avatars/<id>/…`), o tipo (JPEG, PNG, WebP) e o tamanho (6 MB). Antes de enviar, o browser reduz para 1600 px (avatar 512 px) em WebP.
- **Até 4 fotos por publicação** e uma foto de perfil; ao publicar, cada URL é conferido (nosso Blob e da própria pessoa). Apagar a publicação, trocar a foto de perfil ou apagar a conta apaga as fotos do Blob.

## Grupos — Fase C3
- **Meta semanal por pessoa:** treinos (sessões com séries + atividades), minutos ou XP, escolhida por quem cria (limites: 1–14 treinos, 10–1500 min, 50–5000 XP). Semana de domingo a sábado.
- **Ranking da semana** pela meta (empates por XP e minutos), com a barra até à meta e "X de N já cumpriram". Só os membros vêem o ranking.
- **Entrar:** grupos públicos aparecem na lista e entra-se logo; privados só com o link de convite (`/groups/join/<código>`). Máx. 50 pessoas por grupo e 20 grupos por pessoa; 5 grupos novos por dia.
- O dono edita, apaga e tira membros; quem não é dono sai quando quer. Entra na exportação.

## Treinos marcados — Fase C4
- **Convite de treino:** título, tipo (lista das atividades), dia e hora (até 60 dias), duração, máximo de pessoas, detalhes e o **local escolhido numa pesquisa** (academia, parque ou bairro), arredondado a ~100 m. Nunca a posição GPS de ninguém.
- **Quem vê:** público (qualquer pessoa com conta pode pedir para ir), amigos do anfitrião, ou só convidados. Convidam-se amigos; os outros pedem "Quero ir" e o anfitrião aceita ou recusa. O anfitrião cancela.
- **Mapa:** OpenStreetMap com Leaflet (créditos no mapa), pinos próprios; "Perto de mim" usa a localização só no telemóvel para centrar o mapa (não é guardada nem enviada). A pesquisa de locais usa o Nominatim (só o texto escrito, com o pedido explícito "Procurar", sem pesquisa a cada letra).
- **Avisos:** convite, pedido para ir e confirmação, no sino e por push.
- Política na versão `2026-11-19.4` (OpenStreetMap como subcontratante; dados dos grupos e treinos marcados).
- **Eu (ordem):** cabeçalho do perfil (avatar, @, amigos, nível, barra de XP, editar perfil) e, a seguir, separadores: Corpo (peso e mapa muscular; abre aqui) · Publicações · Emblemas (emblemas, vitórias no ranking, "Ver todas as conquistas") · Força. No perfil de outra pessoa abre em Publicações.
- **Página do exercício:** o selo de força em tamanho médio; a nota só aparece se existir (sem nota, adiciona-se em "Detalhes e ações").
- **Selos por nível (1–25):** desenhados pela dona do projecto, já com o número (`public/game/levels/level-<n>.webp`, limpos e em WebP); a app não escreve o número por cima. Do 26 em diante, as molduras por faixa com o número da app. Para voltar às molduras: `PER_LEVEL_ART = 0` em `src/lib/gamification/art.ts`.
- **Ícones das atividades:** um por tipo (66 desenhos dos Material Symbols, Google, Apache 2.0, versão arredondada preenchida; gerados em `src/lib/activities/glyphs.ts`), na cor do grupo como no app Saúde (ginásio verde, cardio/caminhada/ciclismo laranja, água e neve azul, corpo e mente turquesa, dança rosa, lutas vermelho, equipa e raquetes amarelo, ar livre roxo).
- **Programa da IA ao nível de um treinador:** notas do programa em secções (para quem é, estrutura e lógica, sobrecarga progressiva com RIR e progressão dupla, séries por músculo por semana, descanso, aquecimento, substituições); notas de cada treino (objectivo do dia e ordem); por exercício, **uma só nota** com o esforço e a progressão ("@ 1–2 RIR. Sobe a carga quando…") e uma dica de técnica — sem repetir séries, reps e descanso, que já aparecem ao lado — guardada no item do treino (lista do treino e sessão); as notas pessoais do exercício não são tocadas.
- **Tempo dos pedidos à IA:** pensamento baixo e notas do programa com 250–400 palavras (respostas em segundos); o job pode durar até 5 min (`maxDuration` 300 em `/api/inngest`) e o pedido só passa a falhado aos 3 min sem resposta. Passados 40 s, a página avisa que se pode sair; quando o programa fica pronto chega um push.
- **Barra de navegação numa só linha (pedido da dona do projecto):** nas páginas de topo, o título grande e ⚙ na mesma linha; nas de dentro, botão redondo ‹ (o nome da secção só para leitores de ecrã), o título ao lado e as acções à direita.
- O programa proposto pela IA já não diz "Criado pela IA" (a pessoa pediu-o).
- **Uma só nota por exercício (pedido da dona do projecto):** a nota do exercício (`ExerciseNote`) é a mesma na página do exercício, na lista do treino e na sessão; a IA só a preenche onde a pessoa não escreveu a sua. As notas que a IA tinha posto nos itens passaram para aí (migração `notes_unify`).
- **Trocar exercício num treino:** mantém séries, reps e descanso; a nota do antigo passa para o novo se este não tiver nota.
- **Mover o histórico** de um exercício para outro (em "Detalhes e ações", só com histórico): só na conta da pessoa, entre exercícios medidos da mesma forma; os recordes recalculam-se nos dois.
- **Medalhas de força na lista do treino**, ao lado de cada exercício com padrão.
- **Mais exercícios com nível de força** (os dos treinos da dona do projecto, nunca alongamentos): agachamento completo, leg press, passadas e afundos, flexoras, abdutora, pull-through, gémeos, puxada, remadas, elevações laterais e posteriores, press de ombros com halteres, tríceps na polia, martelo, elevação de pernas suspenso (reps) e prancha (tempo).

## Uso sem rede (2026-11-23)
- **App instalável** (manifest `standalone`, ícones, `appleWebApp`) e **service worker** `public/sw.js`, só em produção.
- **Cache:** ficheiros do build, ícones e arte em cache primeiro; páginas com rede primeiro (4 s) e, sem rede, a última versão guardada (até 60 páginas) ou `/offline`. As páginas abertas pela navegação interna guardam-se a pedido da app (no máximo uma vez a cada 10 min por página). Nunca `/api`, `/admin`, POST nem RSC.
- **Escritas sem rede:** as do treino em curso (séries, esconder, notas da sessão) e o **fim do treino**, na fila do dispositivo (`sessionQueue`), reenviadas quando a rede volta por `PendingSync` em qualquer página (séries primeiro, depois o fim com a hora real, entre a última série e o envio). Séries que chegam depois de a sessão fechar (terminada sem rede ou fechada por inactividade) entram se foram feitas dentro da janela da sessão (até 6 h do início, até 7 dias depois) e alargam o fim. Começar um treino e as outras gravações (peso, notas, publicações) precisam de rede.
- **Privacidade:** as páginas guardadas têm dados da pessoa; apagam-se no login, registo e despedida (`ClearPrivateCache`). Imagens do Blob (outra origem) não ficam guardadas.

## Lembrete de pesagem (2026-11-24)
- `FitnessPrefs.weighInFrequency`: `OFF`, `DAILY` ou `WEEKLY` (escolhido nas boas-vindas e nas definições; quem tinha `weighInReminder` passou a diário). `weighInReminder` fica obsoleto.
- Ao abrir a app, enquanto não houver peso no período (hoje, ou a semana de domingo a sábado), a folha `WeighInPrompt` pede o peso de hoje. "Agora não" vale até ao período seguinte, neste dispositivo. Nunca durante um treino, nem por cima dos Termos ou do tour.
- Só com o consentimento de dados de saúde: nas boas-vindas, escolher um lembrete sem consentimento mostra a caixa para o dar; sem ela, fica desligado.
- Boas-vindas: "por onde começas" abre com "A IA monta o meu programa" em destaque (com o recurso `ai`), que leva a `/ai/new` depois de concluir.

## Tour do app, IA em destaque e partilha no resumo (2026-11-24)
- **Tour:** depois das boas-vindas (e uma vez para quem já tinha conta), em Treinos: Bem-vindo → Treinos → "Novo programa" (Criar com IA) → Feed → Sessões → Dia → Eu → Definições. Guardado em `FitnessPrefs.tourDoneAt`. Na abertura com tour não aparece o pedido de pesagem.
- **IA em destaque:** "Criar com IA" continua dentro de "Novo programa", agora com mais destaque (azul mais forte, contorno, ícone cheio e seta); e é a primeira opção (pré-escolhida) de "por onde começas" nas boas-vindas.
- **Partilhar o treino:** no resumo da sessão, logo a seguir às métricas, `QuickShare` publica o treino com um toque (texto opcional, só amigos por defeito); "Mais opções" abre o editor com fotos.

## Pedido de Premium (2026-11-24)
- Sem pagamentos: quem não é Premium vê que a IA é exclusiva do Premium e pode tocar "Quero o Premium" (boas-vindas, "Novo programa", `/ai/new`). Fica `User.premiumRequestedAt` e os admins (`ADMIN_EMAILS`) recebem um push.
- Em `/admin/users`, a lista "Pedidos de Premium" (e o aviso nas Métricas): "Dar Premium" põe o plano manual sem fim, limpa o pedido e avisa a pessoa por push; "Recusar" só limpa o pedido.
- Nas boas-vindas, "Criar com IA" fica dentro de "Novo programa" (sem cartão no topo de Treinos), com mais destaque.

## Ranking semanal por ligas, partilha de conquistas e carrossel (2026-11-24)
- **Ligas pelo nível** (XP de sempre): Bronze 1–5, Prata 6–10, Ouro 11–20, Platina 21–35, Diamante 36+. Posição pelo **XP desta semana** (as mesmas regras e limites do XP: treinos, séries, recordes, atividades e a semana cumprida), domingo a sábado nas datas de cada pessoa; empates na mesma posição. Entra quem treinou na semana e está no ranking (`SocialProfile.inRanking`, ligado por defeito, desligável no perfil). Sem quem bloqueou ou foi bloqueado.
- **Fecho da semana:** Inngest `league-weekly`, domingo às 12h UTC: grava o pódio de cada liga (`LeagueResult`, só os 3 primeiros com XP) e envia push: vitória a quem ficou no pódio, "começou uma nova semana" aos outros que estão no ranking. O anúncio de lançamento é um botão no admin (uma vez).
- **Vitórias no perfil** (todos veem, menos quem está bloqueado) e partilháveis.
- **Partilhar conquistas e o dia:** anexos `day:<data>`, `badge:<id>`, `level`, `tier:<exercício>`, `league:<domingo>`; o servidor confirma que foram ganhos antes de publicar (retrato guardado no post).
- **Carrossel:** com fotos e um anexo, o editor oferece "Carrossel" (ligado por defeito): a primeira foto na capa, o slide editorial a seguir e as outras fotos depois (`Post.carousel`).

## Landing do beta e blog (2026-11-25)
- `/start` passa a ser a landing completa (antes: o ecrã curto de boas-vindas): o que o app faz, como começar, como instalar a app web, FAQ, os últimos artigos e as ligações legais. Quem tem sessão continua a ir direto para o app.
- **Blog** público (com ou sem sessão) em `/blog`: artigos em `content/blog/<slug>/<pt-PT|pt-BR|en>.md` (cabeçalho `title`, `description`, `date`; markdown mínimo dos documentos legais), na língua da pessoa. Entram no `sitemap.xml` e o `robots.txt` deixa indexar `/start`, `/blog`, `/terms` e `/privacy`.
- Os Termos e a Política continuam marcados como rascunho: rever com jurista antes de abrir além dos amigos.

## Bots (contas de demonstração) (2026-11-25)
- Para o feed e o ranking não estarem vazios no beta e para haver com quem competir (e perder): 9 contas (`src/lib/bots/roster.ts`): 5 no Bronze, como quem acabou de chegar (nível 1, um único treino, feito no dia em que são criados; depois treinam ao acaso, ~3 vezes por semana), e 4 na Prata, no nível 7; nenhuma no Ouro. Aparecem como perfis normais, sem etiqueta (decisão da dona do projecto, a ocultar quando houver pessoas suficientes).
- Por dentro são `User.isBot`: sem login (o `authorize` recusa-os) e fora das métricas do admin. **Competem a sério e podem ficar no pódio** (o acaso dos treinos decide); os pedidos de amizade feitos a bots são aceites no dia seguinte.
- **Criar** (admin): cada bot recebe um programa de um modelo e o histórico das últimas semanas, ao seu ritmo (3 a 5 treinos por semana) e com progressão dupla, até ao nível dele; algumas publicações da última semana.
- **Todos os dias** ao meio-dia de Lisboa (Inngest `bots-daily`): cada bot, ao acaso e ao seu ritmo, faz o treino seguinte (de manhã, antes da hora actual) e às vezes publica (textos em `content/bots/posts.json`). Os dias dos bots seguem Lisboa. **Cada bot fica no seu nível:** se passar dele, saem os treinos mais antigos (nunca os da última semana, que contam no ranking).
- **Ocultar** (admin, `AppSetting` `bots` = `{ visible: false }`): os bots entram na lista de bloqueados de toda a gente (`blockedIds`), por isso somem do feed, perfis, pesquisa, comentários e ranking (e do pódio), e deixam de treinar. "Mostrar" volta atrás; "Apagar" remove-os de vez.

## Emblemas celebrados, ordem das sessões e da força (2026-11-25)
- **Pop-up de emblema novo:** `FitnessPrefs.badgesSeen` (já celebrados) e `badgesSeenAt`. A app só recalcula os emblemas quando houve um treino terminado ou uma atividade desde a última verificação; na primeira verificação os emblemas que a pessoa já tinha contam como vistos (sem pop-up). Na abertura com pop-up não aparece o pedido de pesagem; com o tour, não aparece o pop-up.
- **Sessões:** ordenadas pelo dia do treino (o mais recente em cima) e, no mesmo dia, pela hora — um treino registado mais tarde com a data de outro dia fica no dia dele.
- **Força no perfil:** de Diamante a Bronze; no mesmo nível, primeiro o mais perto da medalha seguinte.

## Admin: repor tentativas e gerar de novo o programa com IA (2026-11-25)
- Na ficha da pessoa (`/admin/users/[id]`), cartão «IA (programas)»: acesso, consentimento, chave, tentativas (hoje e 30 dias), os últimos pedidos com o motivo das falhas.
- «Repor tentativas»: `User.aiQuotaResetAt` = agora; o limite só conta pedidos depois disso. «Gerar de novo»: repete o último pedido dela com as mesmas respostas, fora do limite (precisa do acesso à IA e do consentimento dela); ela recebe o aviso quando fica pronto.
- Em Treinos, enquanto houver um programa com IA pronto para rever (ou a ser gerado), aparece uma linha em destaque que leva à revisão.

## Avisos da comunidade e aba Força pública (2026-11-27)
- **Fecho da semana do ranking:** quem ficou no pódio recebe a vitória; todos os outros que estão no ranking (e têm notificações) recebem o pódio da **sua** liga (🥇 · 🥈 · 🥉, com os nomes) e que começou uma nova semana. Sem pódio na liga, só "começou uma nova semana".
- **«Fulana treinou» 💪:** ao terminar um treino com séries (também o terminado sem rede e os dos bots), os amigos recebem um aviso, pelo Inngest (`social/friend.trained`; sem Inngest, no momento). No máximo um por amigo e por dia (`NotificationLog` FRIEND_WORKOUT, `autor:data`); nunca a quem bloqueou; desligável em Definições › Notificações (`FitnessPrefs.notifyFriendWorkouts`).
- **Aba Força pública:** a opção do perfil passa a chamar-se "Mostrar a aba Força no meu perfil" e aparece também dentro da própria aba; os outros veem as medalhas por exercício, nunca o peso.

## Sessões e recuperação de conta sem email (2026-11-30)
- **Sessões:** a verificação periódica da sessão (de 5 em 5 min, `sessionVersion`) só termina a sessão com uma resposta certa da base. Se a base falhar por instantes (ex.: o Neon a acordar), a sessão continua e volta a verificar no pedido seguinte — antes, um erro destes terminava a sessão de toda a gente.
- **Link de recuperação sem email:** workflow `reset-link` (GitHub › Actions › Run workflow, com o email e o endereço do app) cria um link de recuperação de palavra-passe (1 hora, uso único) e mostra-o no resumo da execução; diz também se a base responde. Usa o segredo `FITNESSCLUB_DATABASE_URL`. A recuperação pelo app precisa do Resend (`RESEND_API_KEY` na Vercel).
- **Horas do Neon:** a retrospectiva automática (`ai-insight-cron`) corre de hora a hora só ao sábado e ao domingo (UTC), em vez de todos os dias: a base fica parada nos outros dias. Em 30/11 a base do Neon deixou de responder (P1001 nos registos e no build) e todas as sessões terminaram.

- **Transferência de dados do Neon:** o limite que parou a base em 30/11 foi a transferência mensal (5 GB), não as horas. A causa principal era a sessão de treino: cada série feita refrescava a página e relia a biblioteca inteira (~900 exercícios). Agora a biblioteca fica em cache no servidor (24 h, `unstable_cache`), o ranking da liga fica em cache 5 min por semana (só a linha de quem ainda não treinou é lida à parte) e o seed dos exercícios em cada deploy compara um hash (`AppSetting` `exercise-seed`) e não reescreve nada se a biblioteca não mudou.

## Vitória no ranking, aba Conquistas e retrospectiva ao domingo (2026-12-01)
- **Vitória:** quem fica no pódio da liga recebe o aviso "Você ganhou o ranking da semana!" (2.º/3.º: "ficou em Xº no ranking da semana"), que abre as Conquistas. Ao abrir o app aparece uma vez o pop-up `LeagueWinCelebration` com a medalha da liga (`LeagueResult.seenAt` marca-o como visto; só vitórias das últimas 2 semanas). Nunca na sessão nem por cima da retrospectiva; um emblema novo tem prioridade (a vitória fica para a abertura seguinte).
- **Medalhas guardadas:** a página Conquistas tem a secção "Vitórias no ranking" com todas as medalhas (liga, posição, semana, XP, partilhar). O fecho da semana usa os números sem cache.
- **Perfil:** a aba "Emblemas" passou a "Conquistas": resumo (treinos, séries, recordes, semanas cumpridas), emblemas e vitórias, com o link para a página completa. A Força continua na sua aba.
- **Retrospectiva ao domingo:** ao domingo (fuso da pessoa), se a retrospectiva da semana que acabou ainda não foi lida, abrir o app (Treinos, `/`) leva direto a ela; abri-la marca-a como lida, por isso só acontece uma vez.
- **Lista de treinos do programa:** nomes longos com letra 15 px em negrito, até 2 linhas; a linha encolhe e as setas de ordenar ficam sempre no cartão.

## Publicação com conquista e foto; Terminar no fim da sessão (2026-12-01)
- **Foto como fundo:** numa publicação com treino, dia ou conquista e fotos, a 1.ª foto passa a ser o fundo do slide editorial (escurecida, texto em branco por cima) em vez de uma capa à parte. Com uma só foto não há carrossel; com mais fotos, as restantes seguem no carrossel.
- **Sessão:** o botão "Terminar" passou para o fim da página (depois de "+ Exercício"), no caminho de quem faz o treino de cima para baixo. O menu "…" continua no topo.

## Pensar já na versão nativa (iOS em Swift, Android) — orientação, sem implementar
Daqui a uns meses: app iOS em Swift (Apple Watch, Live Activities no ecrã bloqueado, widgets) e Android; a web continua. Postgres (Neon) e Vercel mantêm-se, em plano pago quando for preciso. Até lá, o que se faz de novo segue isto:
- **Regras e cálculos em `src/lib`**, nunca só em componentes ou Server Actions: as actions ficam finas (sessão → Zod → função de `lib`), para uma API `/api/v1` futura chamar as mesmas funções.
- **Validações Zod partilháveis** (em `lib/.../rules.ts` ou parecido), não dentro do componente: servem para gerar o contrato da API.
- **Respostas em JSON simples**: datas `YYYY-MM-DD`, horas ISO, pesos em gramas inteiras, IDs estáveis; nada que dependa de HTML ou de traduções no servidor quando o dado é para mostrar (enviar chaves/valores, o cliente traduz).
- **Estado da sessão de treino no servidor** (início, descanso até, séries): é o que alimenta uma Live Activity e o relógio. Não guardar só no browser.
- **Avisos com um tipo e dados** (`kind` + payload), além do texto: o nativo vai mandá-los por APNs/FCM e usá-los em widgets.
- **Imagens no Blob por URL**: o nativo carrega as mesmas.

## Story do Instagram (2026-12-02)
- **"Story" nas minhas publicações:** gera no próprio aparelho (canvas, sem servidor nem base de dados) uma imagem 1080×1920 com o mesmo conteúdo do slide editorial — a 1.ª foto de fundo escurecida, arte, título, números, exercícios e a assinatura —, mostra a pré-visualização e, ao tocar em "Compartilhar", abre a folha de partilha do telemóvel com a imagem (aí escolhe-se Instagram › Story). Sem treino: a foto e/ou o texto. Topo e fundo ficam livres para os botões do Instagram.
- **Porquê a folha de partilha:** uma página web/PWA não pode abrir o editor de Stories do Instagram já com a imagem (isso exige app nativa e um App ID da Meta). A folha de partilha do sistema é o caminho que funciona no iPhone e no Android. Sem partilha de ficheiros (computador), o botão guarda a imagem.
- **Só as minhas publicações:** as fotos dos outros não se publicam no Story de outra pessoa.
- **Fotos externas pelo `/_next/image`:** mesma origem, para o canvas poder exportar a imagem.
- **Versão nativa (futuro):** no iOS em Swift, o mesmo desenho pode ir direto para o editor de Stories (`instagram-stories://` com a imagem na área de transferência), com um App ID da Meta.
- **Dia de treino partilhado (2026-12-02):** o título do slide/Story é o dia da semana ("Quarta-feira") e a lista em baixo são os exercícios feitos nesse dia, pela ordem (mais as atividades), em vez dos nomes dos treinos. O instantâneo `day` ganhou `exercises` (opcional): publicações antigas, sem ele, continuam a mostrar os nomes dos treinos.
- **Calendário de treinos (2026-12-04):** os meses vão do mais antigo (em cima) ao actual (em baixo) e a folha abre já no mês actual.
- **Comentar:** o ícone de comentário leva à caixa — no Feed abre o post com `?comment=1`; na página do post desliza até ela. A caixa recebe o cursor e acende com um anel azul (`--body-accent`) que apaga devagar; enquanto se escreve fica com o anel de foco.

### Calendário e semana: hoje em destaque, futuro sem link
- O calendário de treinos abre com o foco e o scroll no dia de hoje (no frame seguinte ao `showModal`, para o diálogo não focar o 1.º dia do mês mais antigo); o mês actual tem o título em destaque e hoje tem contorno de 2px em `--body-accent`.
- Na faixa da semana (`DayStrip`), os dias futuros aparecem esbatidos e sem link — `/day/[date]` não existe para datas futuras.
- O destaque da caixa de comentário (ao saltar para ela) é um anel fino de 1,5px que se desvanece.

### Ranking: fecho da semana certa; peso em janela de 7 dias
- O job de domingo fecha `lastFinishedWeekStart(hoje UTC)` — a semana que acabou no sábado. Até aqui usava `shiftWeek(x, -1)`, que é a semana **seguinte** (vazia): ninguém ganhava pódio e todos recebiam "nova semana". Admin → Notificações tem "Recuperar pódios das últimas semanas" (fecha as últimas 4, idempotente; só a mais recente tem pop-up e aviso). O nível usado na recuperação é o actual.
- O peso mostra a média móvel dos últimos 7 dias (com os registos que houver, 1 a 7), comparada com os 7 dias anteriores; não zera ao domingo. A meta compara as mesmas janelas e começa da média dos últimos 7 dias.

### Parabéns entre amigos
- O aviso «Fulana treinou» abre `/cheer/[sessão]`. Ao abrir, dá os parabéns (`Cheer`, um por amigo e por treino; só amigos, sem bloqueios, treinos dos últimos 7 dias) com confetes e só «Fechar» / «Ver perfil» (sem atalho para treinar); quem treinou recebe um aviso e, no app, um pop-up com confetes.
- «Bora também?» só aparece a quem ainda não treinou hoje (sessão com séries ou atividade ≥ 1 min, no seu fuso); a quem já treinou o aviso só convida a dar os parabéns.
- Cada parabéns vale 5 XP a quem treinou, até 10 por treino (50 XP). Conta para o nível e para o XP da semana no ranking, calculado a partir das linhas (`cheers` no `XpSession`), como o resto do XP.
- Admin → «Quem treinou»: treinos terminados nas últimas 48 h (sem bots), com o nº de parabéns e o botão «Parabéns» (`/cheer/[sessão]`) para os amigos de quem está no admin.

## Módulo Coach (beta)

### Entrega 1 — fundações
- **Um app, dois papéis.** Ser coach é ter um `CoachProfile` (estado PENDING / VERIFIED / REJECTED, país PT/BR, bio, documento, vagas, beta). «Aluno» não é tipo de conta: é um `CoachLink` (INVITED / ACTIVE / ENDED, com data e versão do consentimento e os dias planeados). Um aluno tem no máximo um vínculo ACTIVE (índice único parcial). Convites (`CoachInvite`) têm código curto e token longo, reutilizáveis até o coach revogar.
- **Direitos com 4 fontes** (`lib/entitlements/pro.ts`): `ProGrant` com SUBSCRIPTION, FOUNDER e MANUAL (com início, fim e revogação); o Pro do vínculo não tem linha — vale enquanto houver vínculo ACTIVE com consentimento, por isso acaba no mesmo instante em que o vínculo termina. O Premium manual existente passou a `ProGrant` MANUAL (mesma data de fim). `User.plan` fica só como espelho para as listas do admin; `setUserPlan` revoga e cria a liberação manual.
- **Limites e valores em configuração** (`lib/config`): valores por omissão no código, e o admin guarda só o que muda em `AppSetting.config` (Admin → Funcionalidades → Configuração). Limites do grátis definidos com o paywall **desligado** (2 programas × 5 treinos, 3 meses de gráficos, 10 exercícios próprios, progressão/comparação nos primeiros 10 treinos; registar treinos sempre ilimitado). Vagas do coach: 3 por omissão.
- **Programas com autor e dono**: `userId` é o dono; `authorId` (os existentes = o próprio dono), `ownerCanEdit` (prescrito = false), `coachLinkId`, `coachDraft` (rascunho só visível ao coach), `sentAt`. Todas as actions de edição de programas, treinos, itens e notas passam por `editableProgram/Workout/Item`; treinar um programa prescrito é sempre do dono.
- **Flag `coach`** (linha `FeatureFlag`, fora dos recursos Pro): Escondida / Beta / Todos. Beta = só coaches marcados como beta e os alunos deles. Começa Escondida.
- **IA de utilizador desligada** por configuração: a migração pôs o interruptor `ai` em Escondida (o código fica). Sem o recurso e com a flag em Escondida desaparecem «Criar com IA», o pedido de Premium, `/ai/new`, a retrospectiva semanal, o passo da IA no tour e o cartão da IA nas Definições; quem já tinha retrospectivas continua a vê-las.

### Entrega 2 — virar coach e verificação
- **Ficheiros privados**: o `@vercel/blob` foi atualizado para a 2.x, que tem acesso `private`. Documentos, fotos do chat e anexos dos chamados vão para um store **privado** (`BLOB_PRIVATE_READ_WRITE_TOKEN`); cada ficheiro é um `MediaFile` e o URL do Blob nunca sai do servidor. Quem vê recebe `/api/media/<id>?e=…&s=…` (HMAC com o `AUTH_SECRET`, validade em `coach.mediaLinkTtlSec`, 1 h por omissão) e a rota volta a verificar a sessão e a permissão em cada pedido (dono; admin no documento; a outra parte do vínculo no chat e nos chamados). Os envios vão diretos do telemóvel para o Blob (vídeos não passam pelo servidor), com caminho `coach/<tipo>/<pessoa>/…`, tipo e tamanho verificados no token. Alternativa sem store privado: o store das fotos com caminho aleatório, também só por proxy (pior: quem tiver o URL do Blob abre-o). Em desenvolvimento sem Blob, disco local (`.data/`; com `next start` só com `MEDIA_LOCAL=1`, nunca na Vercel).
- O coach pede a verificação em Definições → Coach (visível com o módulo em Todos, ou em Beta para coaches beta). PT: título profissional de técnico de exercício físico; BR: CREF. O admin verifica ou recusa com motivo em Admin → Coaches (aviso push nos dois casos), define as vagas e o beta, e pode acrescentar um coach beta pelo email (incluindo a si próprio) e aprová-lo logo.

### Entrega 3 — convites, consentimento e fim da ligação
- Convite reutilizável por coach: código de 8 caracteres (sem 0/O/1/I/L) e link `/c/<token>`; «Gerar novo» revoga o anterior. Só convida quem está verificado, com o módulo visível e com vagas (mensagem clara em cada caso).
- Quem abre o link sem conta (ou a meio das boas-vindas) vai para o registo com um cookie `fc_coach_invite` (7 dias); no fim das boas-vindas, a página inicial devolve-o ao ecrã de consentimento, que apaga o cookie.
- Aceitar grava `consentAt` e `consentVersion` (`coach.consentVersion` na configuração). Se o aluno já tinha coach, o vínculo anterior termina primeiro (um coach ativo de cada vez).
- Terminar (qualquer lado, com confirmação) aplica a tabela de fim: o aluno fica com tudo e os programas prescritos ficam só de leitura; o coach fica com cópias arquivadas dos programas que fez; rascunhos não enviados saem da conta do aluno; acesso, Pro do vínculo e chat terminam no mesmo instante (as regras leem o estado do vínculo); a vaga liberta-se; a outra parte é avisada. Apagar a conta termina os vínculos antes de apagar.

### Entrega 4 — anamnese
- A anamnese = o perfil de treino que já existia (as mesmas perguntas das boas-vindas) + `CoachAnamnesis` (saúde: lesões ou dores, limitações de movimento, condições, liberação médica SIM/NÃO/NÃO SEI, observações). Uma por aluno: fica guardada e o aluno pode atualizá-la; só o coach com vínculo ativo a lê. As respostas de saúde nunca entram nos dados enviados à IA.
- Depois de aceitar o convite, o aluno vai direto para `/anamnesis`; no Eu aparece «Responder à anamnese» até responder (ou quando o coach pede atualização). Responder avisa o coach; «Pedir atualização» avisa o aluno.
- A ficha do coach (`/coach/students/[id]`) verifica o vínculo ativo e o consentimento em cada pedido (404 sem eles).

### Entrega 5 — rascunho da IA → revisão do coach → envio
- Ao responder à anamnese, se o vínculo ainda não tem programa nem pedido pendente, a IA gera um rascunho (`AiRequest` COACH_PROGRAM com `coachId`, via Inngest `ai/coach-program.requested`; conta na quota mensal do coach). Só o perfil de treino segue para a IA (`aiSafeProfile`): nada de saúde nem dados pessoais. O rascunho é um `FitnessProgram` na conta do aluno com `authorId` = coach, `ownerCanEdit` = false, `coachDraft` = true: o aluno não o vê (consultas, sessões e páginas excluem rascunhos). O coach recebe «X respondeu à anamnese — rascunho pronto».
- O coach revê no editor que já existe (`/programs/[id]`, `/workouts/[id]`): trocar exercícios, séries, reps, descanso, dica por exercício para o aluno (`WorkoutItem.notes`), notas; «Pedir outro» (apaga e pede novo), «Descartar», e na ficha «Começar do zero» ou «Usar modelo». Os dias planeados ficam no vínculo (`CoachLink.plannedDays`), por defeito os da anamnese.
- «Enviar ao aluno» tira o rascunho e avisa o aluno; o programa fica só de leitura para ele (autor = coach), com «Começar treino». Depois de enviado, o que o coach muda aparece logo ao aluno; «Enviar atualização» avisa-o. O histórico de sessões não depende do programa, por isso mantém-se.
- `AI_FAKE=1` com `JOBS_LOCAL=1` também funciona num `next start` local (nunca na Vercel), para testar o fluxo sem chave.

### Entrega 6 — área do coach
- `/coach` = **Hoje**: contadores (alunos/vagas, treino planeado hoje, já treinaram, alertas), «Para hoje» (quem tem dia planeado hoje ou alertas, com «Lembrar de treinar») e treinos recentes para comentar. `/coach/students` = **Alunos**: estado, último treino, treinos esta semana e média das 4 semanas anteriores, semanas seguidas, dias planeados, alertas; ordenar (alertas, último treino, sequência, nome) e filtrar (todos, com alertas, treino hoje) por parâmetros do URL; convite; alertas configuráveis por coach (`CoachProfile.alertDays`/`alertDropPct`, por defeito os da config).
- Indicadores calculados em `src/lib/coach/stats.ts` (puro, testado) a partir de uma só consulta às sessões terminadas das últimas 6 semanas dos alunos ativos; «hoje» é sempre o dia local de cada aluno. Sequência e dia da semana em `weeks.ts` (`weekStreak`, `weekdayIndex`).
- Neon: sem polling no servidor; Hoje usa `AutoRefresh` (router.refresh) a cada `coach.panelPollSec` (90 s) só com a página aberta e visível.
- Ficha: indicadores + lembrete, anamnese, programas, dias planeados, histórico (treinos com séries e recordes em `/coach/students/[id]/sessions/[sid]`), peso só com o consentimento de saúde do aluno (`canCoachSeeWeight`), notas privadas (`CoachLink.privateNotes`, o aluno nunca vê).
- Comentário a um treino (`CoachComment`): o aluno recebe aviso e vê-o no resumo do treino (marca como visto ao abrir); continua lá depois do vínculo terminar, porque o treino é dele.
- «Lembrar de treinar» (`CoachReminder`, único por aluno e dia local): regras em `src/lib/coach/reminder.ts` (puro, testado) — vínculo ativo, aluno não silenciou (Definições › Coach, `FitnessPrefs.muteCoachReminders`), ainda não treinou hoje, nenhum lembrete hoje (o limite da config nunca passa de 1). Push «{coach} quer te ver treinando hoje 💪» abre o programa mais recente do coach.

### Entrega 7 — chat 1:1
- `CoachMessage` por vínculo (texto e/ou foto `MediaFile` CHAT privada). Escrever só com vínculo ativo e consentimento (`canChat`); depois do fim, os dois leem o arquivo e ninguém escreve (`canReadChatArchive`). Nunca há chat entre duas pessoas comuns. Regras de envio em `src/lib/coach/chat-rules.ts` (puras, testadas): limite diário `coach.chatPerDay` (por remetente, últimas 24 h), mensagem vazia, arquivo.
- Lido/não lido: abrir a conversa marca como lidas as mensagens da outra pessoa; o remetente vê «lida». Push agrupado com a tag `coach-chat-<vínculo>` (o seguinte substitui o anterior): uma mensagem por ler mostra o texto, várias mostram a contagem.
- Neon: sem WebSocket nem polling no servidor; o ecrã do chat pede só as mensagens novas (`fetchChatMessages` depois do último id) de `coach.chatPollSec` em `coach.chatPollSec` segundos (20 s), só enquanto está aberto e visível.
- Fotos: envio direto para o Blob privado; o cliente só recebe links `/api/media/<id>` assinados que expiram; cada pedido volta a verificar que quem pede pode ler a conversa (`mediaSharedWith`).
- Denunciar uma mensagem usa a moderação existente (`Report` com alvo `COACH_MESSAGE`); em Admin › Denúncias aparece só a mensagem denunciada, e «Esconder» põe `hiddenAt` (fica «Mensagem escondida pela moderação» para os dois).
- Entradas: no Eu (aluno) «Mensagens com {coach}» com contagem de novas e as conversas arquivadas; na área do coach, «Mensagens» em cada aluno e «Conversas arquivadas» em Alunos.

### Entrega 8 — dúvidas por exercício (chamados)
- «Dúvida para o coach» em cada exercício da sessão e no detalhe do exercício, só com coach ativo → `/tickets/new`. Texto obrigatório + foto ou vídeo (`MediaFile` TICKET privado, até `coach.videoMaxSec` = 30 s e `coach.videoMaxBytes`; fotos até `coach.imageMaxBytes`). A duração do vídeo é lida no browser antes de enviar e validada outra vez na action. Limite diário `coach.ticketsPerDay`.
- Sem rede: aviso e o texto fica como rascunho neste dispositivo (`localStorage`, por exercício); o envio só fica ativo com ligação. O anexo tem de ser escolhido de novo.
- `CoachTicket` (OPEN à espera, ANSWERED respondida, RESOLVED resolvida) + `CoachTicketReply`. Resposta do coach → respondida; resposta do aluno → volta a abrir. O coach responde com texto ou foto; o aluno pode juntar foto ou vídeo. Avisos nos dois sentidos (nova dúvida, nova resposta, resolvida), agrupados por chamado.
- Fila do coach (`/coach/tickets`, separador «Dúvidas»): abertas (as mais antigas primeiro), respondidas, resolvidas; contador «Dúvidas abertas» em Hoje. Só alunos com vínculo ativo: o fim do vínculo corta o acesso do coach logo; o aluno continua a ler as suas em «As minhas dúvidas» (`/tickets`), sem responder.
- Regras puras e testadas em `src/lib/coach/ticket-rules.ts`; anexos abrem por link assinado e cada pedido verifica aluno do chamado ou coach com vínculo ativo (`mediaSharedWith`).

### Entrega 9 — IA assistente do coach
- **Resumo semanal** (só do coach): ao domingo às 18h UTC (cron `ai-coach-weekly-cron`) ou «Gerar resumo agora» em Hoje. Uma chamada por coach (`AiRequest` COACH_WEEKLY, `userId` = coach, `weekStart` = última semana completa) com os factos de cada aluno ativo calculados pela app (treinos, média, sequência, dias desde o último, recordes, dias planeados, alertas, dúvidas abertas). A IA só vê aliases (A1, A2…), nunca nomes, emails, peso, fotos nem saúde; a app traduz os aliases de volta.
- **Retrospetiva por aluno**: vem na mesma chamada (uma por aluno, validado) e fica como `AiRequest` COACH_RETRO com `approvedAt` = null. Fila `/coach/ai`: rever, editar, «Aprovar», «Descartar», «Aprovar todas» (com os textos editados). Só depois de aprovada o aluno recebe aviso e a vê no Eu («Mensagem da semana de {coach}», 14 dias) — `aiVisibleToStudent`, testado.
- **Relatório mensal** (só do coach) por aluno: no dia 1 às 7h UTC (cron `ai-coach-monthly-cron`) ou «Gerar relatório» na ficha; factos do mês vs. mês anterior, semanas com treino, recordes, exercícios mais feitos, dúvidas.
- **Quota**: `ai.coachMonthlyQuota` (config) por coach e por mês UTC; as retrospetivas não contam à parte. Admin › IA mostra «Coaches: quota da IA (este mês)» com usado/limite e custo.
- Neon: dois crons (semanal e mensal) e jobs Inngest; nada corre em pedidos de página. Sem Inngest em produção, o pedido fica FAILED (como os outros pedidos de IA).

### Entrega 10 — pedir funcionalidade
- Formulário «Pedir funcionalidade» em Definições (secção `#requests`) e na área do coach (Alunos, marcado `fromCoach`). Categoria (Treino, Coach, Comunidade, Outro) + texto de 10 a 1000 caracteres; até `REQUESTS_PER_DAY` = 5 pedidos por utilizador e por dia (regras puras e testadas em `src/lib/feedback/requests.ts`).
- `FeatureRequest` (migração aditiva `20261211070000_feature_requests`), estados NEW, PLANNED, DONE, DECLINED. Admin › Pedidos (`/admin/requests`) lista por estado, com autor, origem e data, e muda o estado. Sem aviso ao utilizador quando o estado muda (fica para depois).

## Revisão do Módulo Coach (dezembro)

### R1 — correções rápidas
- Os avisos de IA e privacidade saem do convite e da anamnese e passam para os Termos («Acompanhamento por coach») e a Política (secção 4); o convite tem só o link para os Termos. Versão legal `2026-12-11.1` (toda a gente aceita outra vez).
- O coach é sempre avisado quando a anamnese é respondida (antes o aviso perdia-se quando se pedia rascunho à IA).
- O lembrete de pesagem não abre no convite (`/c/`), na anamnese nem no arranque com coach.
- O coach pode mudar o nome e a descrição do programa que cria para o aluno (sem «Arquivar»; descarta-se pelo rascunho).
- Notas do programa e do treino aparecem antes dos treinos/exercícios.
- Página da sessão com a miniatura quadrada do exercício, como na lista do treino.
- Modelo «Mobilidade, flexibilidade e ginástica» só para admins (`templatesFor`, `templateAllowed`).
- Perfil de treino: «Dias fixos» ou «Só a frequência» (`TrainingProfile.daysPerWeek`, migração aditiva `20261212000000_profile_days_per_week`); `weeklyFrequency()` é a fonte única do número de treinos por semana.

### R2 — o meu coach e perfil de coach
- No Eu, «O meu coach» é retrátil (`<details>`): fechado mostra o coach, a seta e o número de mensagens novas; aberto, Mensagens, As minhas dúvidas e Ver perfil do coach. A anamnese por responder continua sempre à vista.
- Perfil de coach em `/coaches/[id]` (bio e galeria); vê o próprio coach e quem tem ou teve vínculo com consentimento (`canViewCoachProfile`, testado). «Encerrar vínculo» passou para o fundo do perfil, discreto; Definições › Coach tem o atalho «Perfil do meu coach».
- Galeria até 4 fotos públicas (`CoachProfile.gallery`) só para coaches com plano pago (`CoachProfile.paid`, à mão em Admin › Coaches; ainda sem pagamentos) — `galleryAllowed`, testado. Aparece também no ecrã do convite. Migração aditiva `20261212010000_coach_profile_gallery`.

### R3 — arranque com coach (`/coach-start`)
- Conta nova que chega por um convite: registo → convite (consentimento) → anamnese, que faz também de boas-vindas (nome público, descanso entre séries, perfil de treino e saúde; sem modelo de programa nem lembrete de pesagem) → «a anamnese foi enviada; o coach vai analisar e devolver um programa, e pode abrir uma conversa» → animação «o que muda com um coach» → app, onde corre o tour com destaques. Recusar o convite leva às boas-vindas normais.
- Conta que já usa o app: convite → escolha «Acompanhar o que já faço» ou «Quero um programa novo» (`CoachLink.wantsProgram`, migração aditiva `20261212020000_coach_link_goal`) → anamnese → animação → Eu (sem tour). O rascunho automático da IA só se pede a quem quer programa novo; o aviso ao coach diz o que o aluno quer e a ficha mostra-o.
- O middleware, o registo e o login levam a `/coach-start` enquanto houver convite à espera (cookie); o cookie só se apaga no fim do arranque ou ao recusar. Voltar ao link a meio retoma o arranque.
- Animação feita em código (`CoachExplainer`), não em vídeo: pesa quase nada, sai nas três línguas e nos dois temas, mostra o nome e a foto do coach, avança sozinha como stories, deixa saltar e respeita o movimento reduzido.

### R4 — modo coach
- Definições › Coach tem um interruptor «Para mim / Como coach» (`FitnessPrefs.coachMode`, migração aditiva `20261212030000_coach_mode`; regra `coachModeActive` em `permissions.ts`). Só conta com perfil de coach e o módulo visível.
- No modo coach a barra de baixo passa a Hoje (`/coach`), Alunos, Programas (`/coach/programs`), Mensagens (`/coach/inbox`, com número de mensagens por ler + dúvidas abertas) e Eu. A raiz `/` leva a `/coach`. Os separadores de cima da área do coach somem (a barra faz esse papel) e as páginas de topo mostram a roda dentada, por onde se volta ao modo normal. Os treinos próprios e o coach do próprio coach continuam em Eu; só muda a interface.
- Fora do modo coach, a área do coach continua com separadores: Hoje, Alunos, Programas e Mensagens (as dúvidas estão dentro de Mensagens).
- Programas: rascunhos por enviar, alunos que pediram programa e ainda não têm, pedidos à IA em curso e os últimos enviados, sem entrar na ficha.
- A anamnese tem página própria (`/coach/students/[id]/anamnesis`); na ficha fica um cartão com o estado e o aviso de saúde.

### R5 — geração de programas pelo coach
- Acabou o rascunho automático da IA quando a anamnese chega. O aviso ao coach leva a «Gerar programa» (`/coach/students/[id]/generate`): cartão da anamnese, aviso quando há notas de saúde (a IA continua sem as receber), quota do mês e um briefing com divisão, treinos por semana, minutos, ênfase, músculos em foco (no mapa) e notas para a IA.
- Cada pergunta traz uma sugestão e o porquê, calculados por regras a partir da anamnese (`suggestBrief` em `src/lib/coach/brief.ts`, testado). Assim é instantâneo e não gasta quota; o coach decide. O briefing vai em `AiRequest.facts.brief` e sobrepõe-se ao perfil no prompt. «Pedir outro» reutiliza o mesmo briefing.
- O rascunho do coach traz um guia em seis cartões (`FitnessProgram.guide`): visão geral, estrutura e lógica, sobrecarga progressiva, séries por músculo, descanso e aquecimento, substituições. Cada exercício traz também o porquê (`WorkoutItem.coachWhy`), que só o coach vê. A migração `20261213000000_coach_program_guide` é aditiva. O coach edita o guia antes de enviar.
- As séries semanais por músculo calculam-se a partir dos treinos reais (`weeklySetsByMuscle`: primário conta a série inteira, secundário meia; faixas < 10, 10–20, > 20) e mostram-se no mapa muscular e numa tabela. O aluno vê o guia antes dos treinos; o coach vê também o volume em qualquer programa que esteja a planear.

### R6 — biblioteca do coach, limites do grátis e aviso do plano
- A biblioteca do coach é feita de programas do próprio coach marcados `library` e com `level` (iniciante, intermédio, avançado). Usam o editor normal e ficam fora das listas de treino. O coach cria-os em Programas › Biblioteca ou guarda lá uma cópia de um programa que fez para um aluno. Atribuir copia treinos, exercícios, guia e porquês para o aluno como rascunho, para rever e enviar.
- Coach sem plano pago (`CoachProfile.paid`): até `coach.freeLibraryPrograms` (2) programas na biblioteca e `coach.freeAiPerMonth` (3) pedidos à IA por mês. Com plano pago: biblioteca sem limite e a quota geral `ai.coachMonthlyQuota`. A regra está em `coachLimits` (`src/lib/entitlements/limits.ts`, testada).
- O paywall passa a estar ligado por omissão (`paywall.enabled: true`). Com o plano grátis, é recusado criar além de `freePrograms` programas próprios, `freeWorkoutsPerProgram` treinos por programa próprio e `freeCustomExercises` exercícios personalizados (`freeLimitHit`). Programas do coach e da biblioteca não contam. A IA continua só no Premium (rollout `ai` = PREMIUM). O gráfico de meses e a progressão limitada ficam por fazer.
- Aviso do plano (`PlanNotice`) no Início e no Hoje do coach, até «Entendido» (`FitnessPrefs.planNoticeAt`). Mostra grátis com os limites, ou Premium e de onde vem (coach), e para coaches o plano de coach.
- Os modelos prontos (PPL, corpo inteiro, superior/inferior, alongamentos, mobilidade) passam a ser só do admin. Os coaches usam a biblioteca. A migração `20261213010000_coach_library_plan_notice` é aditiva.

### R7 — moldura de nível nos avatares
- No feed e no perfil, o avatar leva uma moldura pela faixa do nível (`avatarFrame` em `src/lib/gamification/art.ts`, testada): 1–9 bronze, 10–24 prata, 25–49 ouro, 50–99 platina, 100+ diamante. Leva também o número do nível num selo pequeno. O nível dos autores do feed vem de `levelsFor`, numa consulta por página.
- Por agora a moldura é feita em CSS (anel com a cor da faixa; o diamante brilha). Quando houver arte, ficam cinco PNG/WebP transparentes de 512 px em `public/game/frames/frame-<faixa>.webp` e liga-se `AVATAR_FRAME_ART`. A imagem fica por cima do avatar, a 130 % do tamanho.

### R8 — planos do coach, IA só para coaches, configuração em formulário, custos
- **Coach grátis**: 1 aluno ativo (`coach.freeSeats`; as vagas efetivas são `coachSeats` = mínimo entre as do perfil e o limite grátis). Pode gerar até 3 programas pela IA por mês (`coach.freeAiPerMonth`). Tem os resumos semanais e o relatório mensal. Para mais alunos ou mais IA, passa ao plano pago. **Coach pago**: as vagas do perfil e `ai.coachMonthlyQuota` gerações por mês (por omissão 60, editável no admin).
- **Quota**: só contam as gerações de programa (`COACH_PROGRAM`) concluídas ou ainda a correr. Um pedido que falha não gasta tentativa. Um pedido pendente há mais de 15 minutos (`AI_PENDING_STALE_MS`) passa a falhado (`timeout`) na própria leitura da quota. A página de geração avisa quando o último pedido falhou e não contou.
- **Resumo semanal** (um por semana) e **relatório mensal** (um por aluno e por mês) não contam na quota. O mensal só se repete se o anterior falhou. O botão some quando o do mês anterior já está feito ou a ser feito.
- **Plano grátis**: os gráficos de peso e de progressão do exercício mostram só os últimos `paywall.freeChartMonths` meses (por omissão 3). `chartWindow`/`chartFrom` fazem esse corte no servidor, com aviso por baixo do gráfico.
- **IA dos utilizadores desligada** (`ai.usersEnabled: false`): `getEntitlements` põe `features.ai` e `offered.ai` a falso (`withUserAi`), mesmo no Premium. Assim desaparecem o programa gerado, as análises, o passo do tour e o cartão nas definições. A IA do coach não depende disto. Para voltar a ligar basta um interruptor no admin.
- **Admin sem JSON**: a configuração edita-se num formulário por grupos (`CONFIG_GROUPS` em `src/lib/config/fields.ts`). Guarda só o que difere dos valores por omissão. Para expor um valor novo, acrescenta-se um campo ali. A configuração fica em cache entre pedidos (tag `app-config`, 10 min), e guardar no admin invalida a cache logo.
- **Custos**: as fotos já eram reduzidas no browser (1600 px; avatares 512 px; WebP a 0,8; fica a original se já for mais pequena). As imagens otimizadas ficam 30 dias em cache (`images.minimumCacheTTL`). O nível dos autores do feed passou a vir guardado (ver R9).

### R9 — nível e XP guardados
- O nível, o XP e os emblemas de cada pessoa ficam guardados em `UserGame` (migração aditiva `20261214000000_user_game`). O feed, o perfil, o início, as conquistas e o ranking leem daí e já não recalculam o histórico todo a cada abertura. As sessões continuam a ser a fonte da verdade.
- Cada escrita que muda o XP chama `markGameDirty`: treino terminado (à mão ou fechado sozinho), série editada ou apagada, recordes recalculados, atividade criada/editada/apagada, parabéns recebido, dias planeados alterados e bots. Na leitura seguinte, essa pessoa é recalculada e guardada.
- Também se recalcula quando a semana vira (a meta semanal e as sequências dependem dela) e ao fim de 24 h, como rede de segurança (`gameFresh`, testada). Quem ainda não tem linha é calculado na primeira leitura, 4 pessoas de cada vez.
- `sessionRewards` (o XP ganho mostrado no resumo do treino) continua a calcular na hora: é uma vez por treino.

### R10 — consumo e aviso «voltámos»
- **Sem pré-carregamento automático de links.** Medido: abrir o início fazia 11 pedidos ao servidor e o feed 16, um por link visível. Cada pedido corria a sessão, os direitos e consultas à base. Agora todos os links usam `@/components/ui/Link` (prefetch desligado; o ESLint proíbe importar `next/link` diretamente) e só o link tocado vai ao servidor.
- A retrospectiva automática de IA não percorre ninguém enquanto `ai.usersEnabled` estiver desligado (o cron de fim de semana deixa de acordar a base à toa).
- **Aviso geral «voltámos»** (Admin › Notificações): push a todos com notificações ligadas, sem bots, na língua de cada um. Não repete dentro de 12 h (hora guardada em `AppSetting` `broadcast:app-back`).

### R11 — volume corrigido, guia retrátil e pedido de troca
- **Volume semanal corrigido.** A base de exercícios só diz «ombros» e «abdominais». Antes, cada série de ombro ia inteira para o deltoide anterior e para o posterior (e o abdominal para abdominais e oblíquos), o que parecia o dobro. Agora o volume conta por grupo (`VOLUME_GROUPS` em `src/lib/fitness/volume.ts`), com «Ombros» e «Abdominais» como um grupo só.
- Com mais treinos no programa do que os dias por semana do aluno (perfil de treino), cada treino conta só a fração que cabe numa semana (ex.: 6 treinos em 4 dias → 4/6). Os valores são arredondados a meias séries. Há testes em `brief.test.ts`.
- **O mapa e a tabela de séries são só do coach** (a planear o programa do aluno ou na biblioteca). O aluno não os vê.
- **Guia retrátil para o aluno:** no programa, o guia começa fechado («Antes de começar · N secções»), para chegar logo aos treinos. O coach continua a vê-lo aberto.
- **Pedido de troca de exercício** (`CoachSwapRequest`, migração aditiva `20261215000000_coach_swap_request`). Num programa do coach, o aluno toca em «Pedir troca» e escolhe o exercício novo. O coach recebe o aviso e vê o pedido na ficha do aluno. Aprovar faz a troca, mantendo séries, reps e descanso (a nota do exercício antigo passa para o novo se este não tiver). Recusar mantém o exercício. O aluno é avisado nos dois casos.
- Há um pedido pendente por item; pedir de novo muda o exercício pedido. A regra `canRequestSwap` está em `permissions.ts`, testada. Nos programas próprios, o aluno continua a trocar diretamente.

### R12 — definições, ficha em separadores, próximos treinos e fecho semanal
- **Definições:** o cartão Coach passa a ser o primeiro (a seguir ao da administração, só para admins), com o interruptor «Para mim / Como coach» no topo. O pedido para virar coach (`CoachApplyCard`) fica escondido a quem ainda não tem perfil de coach: por agora todos os coaches são convidados e verificados pelo admin. Quem já tem perfil continua a ver o estado e a bio.
- **Coach convidado pelo admin** (Admin › Coaches › acrescentar pelo email) começa com o plano pago ativo (`paid: true` na criação); o admin pode desligá-lo.
- **Fecho semanal: «que dias vais treinar?»** (`CoachWeekPlan`, migração aditiva `20261216000000_coach_week_plan`). O coach pergunta a um aluno (ficha › Resumo), a todos (Hoje) ou ao aprovar a retrospetiva (interruptor «Perguntar também os dias da próxima semana», ligado por defeito). A semana é a seguinte no fuso do aluno (ao domingo, a que começa nesse dia: `upcomingWeekStart` em `weeks.ts`). Um pedido por vínculo e semana; se já respondeu, não se pergunta outra vez. O formulário começa com os dias habituais.
- A resposta vale só para essa semana: `daysForWeek` (`src/lib/coach/week-plan.ts`, testado) usa os dias respondidos e, sem resposta, os habituais do vínculo. «Treino hoje», os contadores e os próximos treinos passam a usar estes dias; na lista aparece «confirmado pelo aluno». O coach é avisado quando o aluno responde.
- **Relatório da semana do aluno** (`/coach-report`): a mensagem aprovada pelo coach, as séries por músculo dessa semana (ou dos últimos 7 dias, sem mensagem) e, por baixo, o formulário dos dias. No Eu, a mensagem da semana abre o relatório e o pedido por responder aparece como tarefa. O aviso da retrospetiva aprovada abre o relatório.
- **Volume feito** (`doneVolume` em `src/lib/fitness/volume-done.ts`): séries registadas por grupo muscular num intervalo, com as regras do volume planeado (primário inteiro, secundário meia). Ao contrário do mapa do programa (só do coach), este volume vai também para o aluno, no relatório da semana.
- **Ficha do aluno em separadores:** Resumo (anamnese, trocas, programas, dias, fecho semanal, relatório mensal, notas) · Treinos (próximos 7 dias e todos os treinos; «Ver todos» abre `/coach/students/[id]/sessions`, 50 de cada vez) · Volume (últimos 7 dias, no dia local do aluno) · Corpo (gráfico e registos de peso, só com o consentimento de saúde) · Força (resumo das conquistas e níveis de força; como dependem do peso, só com o consentimento de saúde ou se o aluno os mostra no perfil). `?tab=` abre um separador.
- **Hoje › Próximos treinos:** de amanhã a 7 dias, por dia, quem tem treino planeado e o treino seguinte do último programa enviado pelo coach (rotação pela ordem, depois do último feito: `nextWorkouts`, testado).

### R13 — fotos de acompanhamento e comparação lado a lado
- **Foto no registo de peso** (opcional): `BodyWeightEntry.photoId` → `MediaFile` do tipo novo `PROGRESS` (migração aditiva `20261216010000_progress_photos`), no store privado (`coach/progress/<pessoa>/…`), como as fotos do chat. Só envia quem deu o consentimento de dados de saúde. Uma foto por registo: uma nova substitui a anterior, que é apagada do armazenamento. Apagar o registo, «Tirar a foto» ou retirar o consentimento com «apagar os dados» apaga também as fotos.
- **Quem vê:** o próprio e o coach com vínculo ativo e o consentimento de saúde do aluno (a mesma regra do peso, `canCoachSeeWeight`), verificado de novo em cada pedido à rota de média.
- **Pedido do coach:** «Pedir foto de acompanhamento» na ficha › Corpo (`CoachLink.photoRequestedAt`). O aluno recebe o aviso, que abre o registo de peso com a nota do pedido, e no Eu fica a tarefa. Ao enviar um registo com foto, o pedido fica respondido e o coach é avisado.
- **Comparação** (`ProgressCompare`): no Eu, separador «Evolução» (`/corpo?tab=photos`), e na ficha › Corpo. Toca-se em duas fotos; ficam lado a lado (a mais antiga à esquerda) com a data, o peso e a diferença («−4,6 kg em 59 dias»).
- **Publicar:** só o próprio publica (as fotos são dele). A imagem «antes e depois» é desenhada no aparelho (`renderComparison`, canvas 1080×1350, como o Story), com o peso só se a pessoa quiser («Mostrar o peso»), e vai como foto de uma publicação (amigos ou público, texto opcional). Daí, o Story da publicação já existente leva-a para o Instagram. Só nessa altura a imagem passa a pública; as fotos originais continuam privadas.
- **O coach não publica** fotos do aluno: escolhe duas e «Envia a comparação ao aluno», que recebe um aviso que abre o Eu já com essas duas lado a lado e decide se publica.

### R14 — formulários do coach (plano pago)
- **Formulários próprios** (`CoachForm`, `CoachFormResponse`, migração aditiva `20261216020000_coach_forms`): o coach cria modelos em `/coach/forms` (link em Programas), a partir do modelo base (14 perguntas de anamnese: objetivo, experiência, dias, duração, local, lesões, limitações, doenças, medicação, autorização médica, sono, stress, alimentação, outras) ou em branco. Edita, reordena, apaga e acrescenta perguntas; duplica e arquiva modelos.
- **Tipos de pergunta:** texto curto, texto longo, número, sim/não, escolha única, várias escolhas e escala 1–5; cada uma pode ser obrigatória e ter ajuda. Regras e limites em `src/lib/coach/forms.ts` (Zod, `validateAnswers`, testado). O modelo base é guardado com os textos na língua do coach no momento da criação; depois é dele.
- **Só coaches pagos e verificados** (`formsAllowed` em `permissions.ts`, testado). Os gratuitos não veem a página nem o botão. A anamnese da plataforma continua igual para todos.
- **Enviar:** na ficha › Resumo, «Enviar formulário». O envio guarda uma cópia das perguntas (snapshot): mudar ou arquivar o modelo não altera o que o aluno já recebeu nem as respostas. O aluno é avisado; o formulário abre em `/forms/[id]` e fica como tarefa no Eu até responder. Responde-se uma vez; o coach é avisado e vê as respostas na ficha (`/coach/students/[id]/forms/[rid]`). Só o aluno do vínculo responde e só o coach do vínculo vê.

### R15 — séries semanais dentro do treino
- Na página de cada treino, o coach (a rever o programa de um aluno ou na biblioteca) vê a tabela «Séries semanais por músculo» do programa todo, como no guia do programa, mas só a tabela: sem o mapa muscular nem a legenda. O aluno não a vê.
- O cálculo passou para `programVolume` (`src/lib/fitness/volume-program.ts`), usado pela página do programa e pela do treino; continua ajustado aos dias por semana do aluno.

### R16 — treino do aluno visto pelo coach, «Hoje» na ficha e comentário pela IA
- **Ficha › Treinos › Hoje:** o treino de hoje do aluno, por fazer (o seguinte da rotação, se hoje é dia planeado) ou já feito (abre a sessão). Os «Próximos treinos» começam amanhã.
- **Exercício a partir do treino do aluno:** no treino visto pelo coach, tocar num exercício abre o histórico desse exercício **do aluno** (`/coach/students/[id]/exercises/[eid]`: séries, evolução e recordes), e já não o do coach.
- **Revisão por exercício (só o coach):** debaixo de cada exercício, o alvo do treino (séries × faixa · descanso, os valores atuais do programa), o que a app sugeria para esse dia (a progressão dupla a partir da vez anterior), o resultado face à faixa de reps (dentro, N séries abaixo/acima, séries em falta) e o que a app vai sugerir na próxima vez. Puro em `src/lib/coach/session-review.ts` (testado). O aluno não vê esta revisão.
- **Comentário pela IA (plano avançado):** «Sugerir comentário com IA» escreve um rascunho na caixa do comentário; o coach revê e só chega ao aluno quando carrega em «Comentar». Estrutura do rascunho (como o coach faz à mão): abertura curta com séries, volume, duração, descanso médio e recordes; depois uma linha por exercício com a direção para a próxima vez, comparando o feito com o alvo e com a sugestão da app. Curto, na língua do coach, sem dados pessoais nem de saúde (`src/lib/coach/session-comment.ts`, testado).
- **Plano avançado** (`CoachProfile.pro`, migração aditiva `20261217000000_coach_pro_comment`, que também acrescenta `AiKind.COACH_COMMENT`): à mão no Admin › Coaches («Marcar plano avançado»). Nem o plano pago de entrada tem a IA nos comentários. O admin tem-na sempre, para testar (`aiCommentAllowed`, testado). Cada rascunho fica registado (`AiRequest` `COACH_COMMENT`, com o custo); limite de 40 rascunhos por coach em 24 h e 5 por treino.
- **Volume semanal (esclarecimento, sem mudança):** o músculo principal conta a série inteira e o secundário meia (contagem fracionada, a mais usada na literatura). «Ombros» junta deltoide anterior, lateral e posterior, porque a base de exercícios não os separa: por isso soma o trabalho direto (desenvolvimento, elevações, crucifixo invertido) com meia série dos supinos e da puxada.
- Registo de peso: o campo da foto passa a ser um botão da app («Escolher foto»), em vez do campo nativo do navegador.

### R17 — ficha › Resumo em cartões e pedido dos dias no topo
- **Resumo da ficha em cartões** (`StudentCard`): cada bloco tem ícone, título e um estado curto à direita (ex.: «À espera», «Respondido», «Saúde», «1 por responder»). Ordem: trocas por rever (só se houver) · Programas (com o objetivo do aluno) · Dias de treino (dias habituais e, por baixo, a resposta da próxima semana) · Anamnese e formulários · Relatório do mês (IA, dobrável) · Notas privadas (dobrável; aberto se já houver notas).
- As ações passam a ter aspeto de botão (`ghost`): perguntar os dias, gerar relatório, lembrar de treinar, enviar formulário, criar o primeiro formulário. Antes eram só texto, com a cor do acento (quase preto) e sem fundo.
- **«Sugerir comentário com IA»** é um cartão-botão próprio (`mg-ai-draft`): ícone, título e explicação. Enquanto escreve, mostra «A escrever o rascunho…»; com texto na caixa, passa a «Sugerir outro rascunho».
- **Pedido dos dias sem relatório da semana:** o aviso abre `/coach-report`, e o formulário dos dias aparece agora **no topo**, haja ou não mensagem da semana aprovada. Sem relatório, por baixo vêm só as séries dos últimos 7 dias. Também fica como tarefa no Eu até o aluno responder.
### R18 — cardio em minutos
- Exercícios de **cardio** (categoria `cardio` da biblioteca: esteira, bicicleta, elíptico, remo, escada, corda…) mostram e pedem o tempo em **minutos** (até uma casa decimal: 25,5 min). Pranchas e alongamentos continuam em segundos. A base guarda sempre `durationSec`; a conversão vive em `src/lib/fitness/duration.ts` (`timeUnit`, `toSeconds`, `formatDuration`, testado). Os registos antigos não mudam.
- Os minutos aparecem na série (registar e editar, stepper ±1 min), no alvo do treino («1 × 20 min» e o campo «Minutos» ao editar), na «última vez», no resumo da sessão e no histórico do exercício; do lado do coach, na revisão do treino do aluno e no histórico do exercício do aluno.
- Alvo por defeito ao juntar cardio a um treino (e nos programas da IA sem tempo indicado): 1 × 20 min. O limite de uma série de tempo passa de 1 h para 4 h.
- Exercícios próprios de tempo continuam a ser criados como alongamento (em segundos); cardio próprio fica para depois, se for pedido.

### R19 — carga com halteres explicada no treino
- **Regra mantida:** com **dois** halteres regista-se a soma (2 × 22,5 kg = 45 kg); com **um** só (unilateral, goblet, pullover…), o peso desse halter. É essa a carga das medalhas de força. A dona preferiu manter a regra a mudar para «peso de cada lado».
- `src/lib/fitness/load.ts` (`freeWeightLoad`, testado) decide dois/um pelo id da biblioteca e pelo nome (exercícios próprios: «unilateral», «um braço», «1 halter»). Kettlebells: dois só com «double/two/alternating».
- Na sessão, cada exercício com halteres mostra a nota por cima do registo («Dois halteres: registre a soma…» / «Um halter: registre o peso dele»). Na página do exercício, a dica das medalhas segue a mesma regra.
- Progressão coerente com a soma: com dois halteres a carga sobe +4 kg (2 kg em cada); com um, +2 kg.

### R20 — dobrar os registos antigos com halteres
- Na página de um exercício com **dois halteres** (com histórico), «Detalhes e ações» tem «Dobrar os registros antigos»: para quem registou o peso de um halter antes da nota da soma. Dobra a carga de todas as séries já feitas desse exercício (nada passa do limite de 500 kg), recalcula recordes e medalha.
- **Uma vez por exercício e por pessoa:** a marca `load-doubled:<userId>:<exerciseId>` em `AppSetting` é criada na mesma transação (dois toques não dobram duas vezes); depois o botão dá lugar ao aviso «já foram dobrados». Lógica em `src/lib/fitness/load-fix.ts`, ação `doubleDumbbellHistory`.
- Feito como botão na app porque o Claude não acede à base de produção (os segredos vivem só na Vercel).

### R21 — Evolução dentro de Corpo e alvos antigos do cardio
- **Evolução deixa de ser um separador do Eu:** as fotos de acompanhamento e a comparação ficam dentro de **Corpo**, por baixo do peso (`#evolucao`). Os separadores do Eu voltam a ser Corpo · Publicações · Conquistas · Força. O aviso «comparação do coach» abre `/corpo?a=…&b=…#evolucao`; o link da página do peso abre `/corpo#evolucao`.
- **Alvos antigos do cardio** (migração só de dados `20261217010000_cardio_minutes`): os itens de cardio que ainda tinham o alvo por defeito antigo (3 × 30 s) passam a 1 × 20 min, como os novos (R18). Os alvos que a pessoa mudou ficam como estão.

### R22 — corpo na anamnese: altura, idade, IMC, meta de peso e fotos do antes
- **No convite do coach (e na Anamnese do Corpo)**, depois do peso, o cartão «O teu corpo» pede: altura (cm), idade pelo **ano de nascimento ou escrita** (guarda-se sempre o ano; com a idade, ano atual − idade), sexo **opcional** (só para a estimativa de gordura), a **meta de peso** (manter e tonificar / perder / ganhar, com peso-alvo opcional) e as **fotos do antes** (de frente e de lado). As fotos enviam-se ao escolher e dá para as mandar mais tarde (a anamnese continua aberta no Corpo).
- **Dados de saúde:** tudo isto segue a regra do peso — só com `wellbeingConsentAt`. Quem chega pelo convite sem esse consentimento vê o botão «Autorizar dados de saúde» no próprio cartão (que também liberta o campo do peso). Retirar o consentimento com «apagar dados» limpa altura, ano e sexo; as fotos do antes vão com as outras fotos PROGRESS.
- **Esquema** (migração aditiva `20261218000000_anamnesis_body`): `CoachAnamnesis.heightCm`, `birthYear`, `sex` (`BodySex`), `beforeFrontId` e `beforeSideId` (`MediaFile` PROGRESS, `SET NULL`). A meta reutiliza `BodyGoal`: nova direção começa no último peso com ritmo por defeito (ganhar 250 g/sem., perder 500 g/sem.; ajusta-se depois no Corpo); a mesma direção só troca o alvo. Sem nenhum peso registado, a meta pede o peso.
- **O coach vê** na ficha › Anamnese o cartão «Corpo»: «Fulano está com IMC 24,7 (peso adequado). Para 180 cm, o peso adequado fica entre 59,9 e 80,7 kg. Gordura corporal estimada entre 16% e 24%.», mais os números, a meta e as fotos (links assinados; o acesso às fotos segue `canCoachSeeWeight`). Sem consentimento, só o aviso.
- **Cálculos** (`src/lib/body/bmi.ts`, testado): IMC com uma casa e faixas da OMS; peso adequado = IMC 18,5–24,9 para a altura; gordura pela fórmula de Deurenberg (1,2·IMC + 0,23·idade − 10,8·sexo − 5,4) com ±4 pontos, e sem sexo junta as duas faixas. Abaixo dos 18 anos só aparece o número do IMC (as faixas são para adultos). Sempre marcado como estimativa: não mede composição corporal.

### R23 — o ritmo da meta de peso é do coach
- Com **coach ativo**, o aluno escolhe a direção da meta (manter e tonificar / perder / ganhar) e o peso-alvo, mas **não o ritmo semanal**: é o coach que o define na ficha › Corpo (`CoachGoalRate`, ação `setStudentGoalRate`, com o mesmo acesso das fotos: vínculo ativo e consentimento de saúde do aluno). O aluno recebe o aviso «Ritmo da meta definido».
- Enquanto o coach não define, o ritmo fica **por definir** (`BodyGoal.weeklyRateGrams` passa a aceitar `null`, migração aditiva `20261218010000_goal_rate_by_coach`). Nesse estado a meta não diz «dentro/acima/abaixo do ritmo» (estado `pending` em `goalStatus`, testado): o cartão do aluno mostra «ritmo a definir pelo coach» e a ficha › Corpo mostra o cartão da meta em destaque. Na anamnese, a linha da meta diz o ritmo ou «ritmo a definir».
- Na página do peso, o aluno com coach continua a poder mudar a direção e o alvo; os chips do ritmo dão lugar a «O ritmo semanal é definido por {coach}». Mudar de direção volta a deixar o ritmo por definir; manter a direção conserva o ritmo do coach. Sem coach, tudo como antes (o próprio escolhe o ritmo).
- Substitui o ritmo por defeito do R22 (250/500 g por semana).

### R24 — novidades da beta 1.1 e dados do corpo para todos
- Ao abrir o app, **toda a gente que já usava o app** vê uma vez o diálogo «Lançamos a versão beta 1.1» (`ReleaseDialog`): o **Módulo Coach** em destaque (com «Tenho um código de coach» para quem não tem coach; «Você já treina com X» para alunos; «A sua área de coach está em Eu» para coaches; só se o módulo estiver visível para a pessoa), o corpo/IMC, a evolução dentro de Corpo e o cardio em minutos.
- «Completar meu perfil» pede o **peso de hoje, altura, idade (ano ou idade), sexo opcional e a meta** (manter e tonificar / perder / ganhar, alvo opcional). Sem coach, a pessoa escolhe também o ritmo; com coach, o ritmo é dele (R23). Sem consentimento de saúde, o próprio diálogo pede-o. Ação `saveBodyProfile` (Zod, consentimento obrigatório); a meta usa `applyBodyGoal` (`src/lib/body/goal-server.ts`), o mesmo da anamnese.
- **Onde ficam:** altura, ano e sexo vão para `CoachAnamnesis` também para quem não tem coach (sem `completedAt`, por isso não conta como anamnese respondida). Se a pessoa ligar a um coach mais tarde, a anamnese já vem preenchida e o coach vê o corpo/IMC.
- **Uma vez por conta:** `FitnessPrefs.releaseSeen` (migração aditiva `20261218020000_release_seen`) guarda a versão vista; «Agora não», fechar ou guardar marcam como visto. Contas novas ficam com a versão marcada ao terminar as boas-vindas (não faz sentido anunciar novidades a quem chega agora). Nessa abertura não aparecem emblemas, pódio, parabéns nem o pedido de pesagem; nunca durante um treino nem nos fluxos do coach. Para a próxima versão basta mudar `CURRENT_RELEASE` e os textos de `release.*`.

### R25 — relatório da semana na ficha, sempre revisto pelo coach
- **Regra:** o relatório semanal da IA **nunca é enviado sozinho ao aluno**. A IA gera o rascunho, o coach é avisado, revê um a um, edita se quiser e envia; só então o aluno recebe o aviso e o lê em «Relatório da semana» (`/coach-report`).
- É a retrospetiva que já existia (`COACH_RETRO`): ao domingo, o resumo semanal do coach cria um rascunho por aluno e avisa o coach (fila em `/coach/ai`). Agora aparece também na **ficha › Resumo**, no cartão «Relatório da semana (IA)», acima do mensal: «Para revisar» (com o texto editável, «Aprovar» e «Descartar», sem «Aprovar todas»), «Enviado» (com o texto e a data) ou, se ainda não houver, «Gerar relatório da semana».
- «Gerar relatório da semana» (ação `generateStudentRetro`) faz o rascunho só desse aluno para a semana que acabou (`requestStudentRetro`/`runStudentRetro`, evento `ai/coach-retro.requested`), com os mesmos factos sem nome e o mesmo estilo; quando fica pronto, o coach recebe «Relatório para revisar» e abre a ficha. Um por aluno e por semana: só se pede outro se o anterior foi descartado ou falhou.
- O relatório mensal continua só para o coach. Substitui a primeira versão do R25 (um relatório semanal só para o coach), que não chegou ao deploy.

### R26 — o coach vê e edita todos os programas do aluno
- Com **vínculo ativo e consentimento**, o coach vê e edita **todos** os programas não arquivados do aluno, não só os que fez: os do próprio aluno e os de um coach anterior. Serve sobretudo quem escolheu «Acompanhar o que já faço». Os **rascunhos** continuam a ser só do coach que os fez.
- Regra em `canViewProgram`/`canEditProgram` (`permissions.ts`, testada): novo argumento `ownerLink` (vínculo ativo entre quem vê e o dono), carregado em `programAccess`. Terminado o vínculo, o acesso acaba logo.
- Na ficha › Resumo, os programas do aluno aparecem com a etiqueta «Do aluno». Na página do programa, o coach edita-os como os seus, mas sem a barra de rascunho/envio nem «Guardar na biblioteca» (`ProgramAccess.coachAuthor`; as actions `sendProgram`, `saveToLibrary`, etc. só aceitam programas feitos pelo próprio coach). O aluno continua a poder editar os seus.
- **Modo de edição com aviso ao fechar:** os programas do aluno abrem só para ler. Na barra do coach (`CoachDraftBar` com `byStudent`, também nas páginas dos treinos desse programa), «Editar» abre o modo de edição e «Concluir edição» fecha-o; se o programa ficou diferente, o aluno recebe o aviso «Programa atualizado» (um só, não um por cada mudança). Ações `startStudentProgramEdit`/`finishStudentProgramEdit`.
- A sessão de edição é um cookie httpOnly (`src/lib/coach/edit-session.ts`) com o programa e uma impressão digital (sha256) do conteúdo ao abrir: programa, treinos e exercícios (inclui ordem, arquivados e apagados), sem precisar de `updatedAt` nem de migração. Uma de cada vez: abrir outra fecha a anterior (com aviso, se mudou). Esquecida aberta, expira em 12 h sem aviso. É só interface: a permissão continua em `programAccess`. Se o próprio aluno mexer no programa durante a edição, a mudança dele também conta como alteração.
- Ainda não: «Próximos treinos» continua a usar só o último programa enviado pelo coach.

### R27 — transição ao mudar de modo e contas de teste que treinam sozinhas
- **Mudar de modo** continua só em Definições › Coach (sem atalho novo, para não acrescentar mais um elemento às interfaces). Ao mudar, o ecrã da marca (`ModeTransition`: orbes, ícone da app, «FitnessClub», «Modo coach»/«Modo pessoal», barra a carregar) cobre a troca durante pelo menos 1,2 s e abre logo a página principal do modo: **Hoje** (`/coach`) ou **Treinos** (`/`). Com movimento reduzido, 0,4 s e sem animação. Se a troca falhar, o ecrã fecha e o interruptor volta atrás com o erro.
- **Contas de teste com treinos automáticos** (Admin › Bots): o admin marca uma conta real pelo email (nunca um bot). No job dos bots (`bots-daily`, meio-dia de Lisboa), ~3 vezes por semana e no máximo uma por dia, faz o treino seguinte do **programa ativo** — o último enviado pelo coach do vínculo ativo; sem esse, o primeiro programa próprio com exercícios — com a progressão dupla dos bots, recordes recalculados e o aviso aos amigos. Não publica e não mexe no nível. «Treinar agora» grava já um treino em cada conta (mesmo que já tenha treinado hoje).
- A lista vive em `AppSetting` (`autotrain`: `{ userIds }`), sem migração, e não depende de os bots estarem visíveis. A conta continua a fazer login normal. Lógica em `src/lib/bots/server.ts` (`runAutoTrainDay`, `setAutoTrain`), ação `autoTrainAction`.

### R28 — verificação de email desligada e apagar contas no admin
- **Verificação de email** passa a ser uma opção da configuração (Admin › Funcionalidades › Configuração › Conta, `account.emailVerification`), **desligada por defeito** enquanto o envio de emails (Resend) não está ligado. Desligada: sem o aviso «confirma o teu email», sem o estado «não verificado» nem «reenviar» nas Definições, e o registo não envia o email de confirmação. Liga-se sem deploy quando os emails estiverem a funcionar. O login nunca dependeu da verificação.
- **Apagar conta no admin** (Admin › Utilizadores › a pessoa › «Apagar conta»): confirma-se escrevendo o email; a mesma remoção em cascata do «Apagar conta» das Definições (`removeUserAccount` em `src/lib/account/delete.ts`), sem email de despedida. O email fica livre para um registo novo. Nunca a própria conta do admin nem bots; sai também da lista das contas de teste que treinam sozinhas.

### R29 — produção no branch `main`
- O repositório passa a ter o branch `main`, que é o branch por defeito no GitHub e o único que a Vercel publica em Production (Environments › Production › Branch Tracking). Antes a produção saía de `claude/lucid-noether-rf7812`, o branch de uma sessão antiga.
- Várias sessões trabalham em paralelo, cada uma no seu branch `claude/…`; no fim de cada fase juntam o `main`, verificam e enviam para o `main` só em avanço simples (regra no `CLAUDE.md`). Os previews dos outros branches falham por falta de `DIRECT_URL` e podem ser ignorados.


### R30 — convite do coach primeiro, sem falar de IA nem de dados no caminho
- **Sem IA nem tratamento de dados à vista** no convite, no arranque com coach, nas boas-vindas e no perfil de treino. Isso fica só nos **Termos** e na **Política**, aceites no registo pela caixa «Li e aceito os Termos e a Política de Privacidade» (com os nomes como links), como em qualquer app; o consentimento de dados de saúde do registo continua. Saíram: «Como o coach e a IA usam seus dados (Termos)» e «O peso não: você não deu o consentimento…» do convite (a linha do peso só aparece quando a pessoa o partilha), «A IA monta meu programa» (passa a «Um programa sob medida para mim»), as menções à IA no perfil de treino, e o aviso sobre o peso nas boas-vindas ficou curto. O tour de quem tem coach não mostra o passo do programa pela IA (o coach é que faz os programas). Os textos do lado do coach não mudam.
- **Convite primeiro, conta depois.** Sem sessão, `/c/<token>` leva a `/invite/<token>` (público, guarda o convite no cookie `fc_coach_invite`): o coach (foto, selo, bio, galeria) → «Ver como funciona» → a animação → «Criar minha conta». Já tem conta? «Entrar». No registo aparece «Crie sua conta para começar a treinar com X». Com sessão, `/invite/<token>` volta a `/c/<token>`. Convite inválido, coach indisponível ou plano lotado: a mensagem e «Conhecer o FitnessClub». Função `inspectPublicInvite` (sem dados de nenhum aluno).
- **Animação com pausa:** cada cena dura 8,5 s (era 5,2 s); «Pausar» para a cena e as animações e retoma de onde parou; «Voltar» repete a anterior; tocar na cena continua a mudar de cena e manter o dedo pousado pausa.
- **Arranque com coach da conta nova:** vincular (cartão curto, sem repetir bio e galeria) → **instalar o app** → anamnese → «Anamnese enviada» → app com o tour. Quem já usava o app continua como antes (escolha → anamnese → animação).
- **Instalar o app** (`AppInstallGuide`): um telemóvel desenhado em código mostra os três passos da plataforma (iPhone: Compartilhar → «Adicionar à Tela de Início»; Android: menu ⋮ → «Instalar app»; computador: ícone na barra de endereço), em ciclo; tocar num passo fixa-o. Com o `beforeinstallprompt`, «Instalar o app» abre o pedido do sistema. Aberto já como app (`display-mode: standalone`), o passo salta sozinho para a anamnese. No iPhone avisa que no app se entra com o mesmo e-mail e senha. Aberto dentro de outra app (Instagram, Facebook…), pede para abrir no Safari ou no Chrome. «Continuar no navegador» fica discreto, para não deixar ninguém preso (computador, navegadores sem instalação).
- **App instalado sem o cookie do convite** (no iPhone o app tem cookies próprios): as boas-vindas mandam para `/coach-start` quem já tem vínculo ativo com consentimento, e o arranque retoma no passo de instalar, que salta para a anamnese.

### R31 — pedir as notificações logo depois de instalar e de tempos em tempos
- **Arranque com coach:** logo depois de instalar o app vem o passo «Ative as notificações» («Saiba na hora quando {coach} enviar seu programa…»), antes da anamnese. Só aparece com o app aberto e o navegador com notificações por ativar; já ativas, bloqueadas ou sem suporte, salta sozinho. «Agora não» segue para a anamnese.
- **De tempos em tempos** (`NotificationsNudge` no layout do app): quem ainda não tem notificações ativas **neste dispositivo** vê, ao abrir o app, a folha «Ative as notificações». «Agora não» volta a perguntar daqui a 7 dias (cookie `mg-notify-nudge`; o «Agora não» do cartão das definições também conta, 14 dias). Bloqueadas no navegador, não insiste (a pessoa ativa nas definições do site). No iPhone fora do app instalado, a folha ensina a instalar. Nunca no mesmo momento que o tour, as novidades, os emblemas, o pódio, os parabéns ou o pedido de pesagem, nem durante um treino ou nos fluxos do coach. A permissão do sistema só é pedida depois de tocar em «Ativar notificações».
- **Correção do R30:** o componente de instalação do arranque com coach passa a `AppInstallGuide` com classes `mg-app-install__*`; com `mg-install__*` estragava o `InstallGuide` das notificações (definições e boas-vindas no iPhone).
- **IA dos utilizadores:** continua como no R9 — desligada por omissão na configuração (`ai.usersEnabled`), por isso ninguém vê o programa pela IA, nem no Premium, até o admin a ligar. Com ela ligada, o tour mostra esse passo só a quem não tem coach (R30).

### R32 — pedidos à IA ficam na fila quando o modelo está sobrecarregado
- **Problema:** com o Gemini a responder 429 (muitos pedidos), o pedido passava logo a FAILED. Na tela Treinos o cartão «A IA está montando seu programa» sumia sem aviso e pedir outro dava o mesmo erro.
- **Regra:** um erro que passa com o tempo (429, 408, 5xx, tempo esgotado, falha de rede) **não falha o pedido**. Ele fica PENDING na fila com `attempts` e `retryAt` (migração aditiva `20261221000000_ai_retry_queue`), e o job tenta de novo sozinho depois de 1, 3, 10, 20, 30 min, 1 h, 1 h, 2 h, 4 h, 8 h e 12 h (≈ 29 h, `AI_RETRY_MINUTES` em `src/lib/ai/queue.ts`, testado). No Inngest, as esperas são `step.sleep` (`withQueue` em `src/inngest/functions/ai.ts`), sem ocupar nenhuma função; localmente, sem Inngest, `runLocally` faz o mesmo com temporizadores. Só falham logo os erros que não passam com o tempo: pedido inválido (4xx), resposta que não valida duas vezes, sem acesso ou poucos exercícios.
- **Vale para todos os pedidos que correm em job:** programa da pessoa, retrospectiva, rascunho de programa do coach, resumo semanal, relatório da semana do aluno e relatório mensal (`failOrQueue` em `src/lib/ai/server.ts`). O comentário de treino do coach é imediato (o coach espera pela caixa): em sobrecarga diz «A IA está com muita procura agora. Tente de novo em alguns minutos.» em vez de «indisponível».
- **Nada some sem aviso:** na tela Treinos, o cartão do programa mostra «A IA está montando…», «Seu programa está na fila…» (com a explicação) ou «Não deu para criar seu programa — toque para pedir de novo» (falhas dos últimos 7 dias, até pedir outro ou descartar). A página do pedido mostra o mesmo e relê de 30 em 30 s enquanto estiver na fila. Pedir de novo com um pedido na fila devolve esse mesmo pedido (não cria outro). Quando falha de vez, a pessoa recebe o aviso «Não deu para criar seu programa» e o coach recebe «Rascunho não gerado». Na página Programas do coach, o pedido na fila aparece como «Na fila: a IA está com muita procura…».
- **Prazos e quota:** os prazos que davam um pedido por perdido (3 min no programa, 15 min no coach) contam a partir da próxima tentativa (`retryAt`) e não da criação (`pendingAlive`/`pendingAliveWhere`/`pendingStaleWhere`). Um pedido na fila conta na quota (vai ser feito); falhado não conta.
- **Admin › IA:** novo cartão «Na fila» com a próxima tentativa, o tipo, as tentativas e o último erro.
- **Testar localmente:** `AI_FAKE=1 AI_FAKE_FAILS=1` faz a primeira chamada dar 429; o pedido aparece na fila e fica pronto na tentativa seguinte, um minuto depois.

### R33 — contagens de programas e treinos na ficha do admin
- Admin › Utilizadores › a pessoa › «Conta» mostra também os **programas** (dela, de coach, arquivados), os **treinos registados** e o **coach** ativo (email e data). Só contagens, sem nomes nem conteúdo, como o resto da ficha.
- Serve para casos como «a aluna ligou-se a mim e não vejo o programa que ela tinha»: a ficha do aluno no coach já mostra todos os programas não arquivados do aluno (R26), por isso, se aqui aparece «0 dela(e)», a conta ligada é nova (por exemplo, criada pelo convite com outro email) e o programa está na conta antiga.

### R34 — comentário de treino com resposta, relatórios escritos pelo coach, «Os meus relatórios» e planeamento da semana em curso
- **Comentário num treino:** o aviso push diz que treino foi comentado e abre o app; lá, um pop-up (`CoachCommentSheet`, antes das celebrações e do pedido de pesagem) mostra o treino e o dia, o comentário e deixa responder. A resposta vai para o **chat** com o coach como mensagem com o comentário citado por cima (`CoachMessage.commentId`), como quem partilha o comentário na conversa. «Fechar» marca-o como visto; havendo mais por ver (14 dias, vínculo ativo), abrem um de cada vez.
- **Relatórios enviados ao aluno** ficam num modelo próprio, `CoachReport` (vínculo, tipo semanal/mensal, início do período, texto, pontos de foco, se veio da IA, enviado/visto), um por vínculo, tipo e período. Os rascunhos da IA continuam em `AiRequest`; aprovar cria o `CoachReport`. A migração copia os relatórios semanais já aprovados (já vistos).
- **O coach escreve ele mesmo** o relatório da semana ou do mês na ficha (com ou sem IA disponível); escrever descarta o rascunho da IA desse período. O relatório do mês (antes só para o coach) passa também a poder ser revisto e **enviado ao aluno**.
- **Semana do relatório:** de segunda a sábado, a semana em curso (o coach adianta-se); ao domingo, a que acabou (`reportWeekStart`). A automação de domingo continua: gera o resumo e rascunhos só para quem ainda não recebeu o relatório dessa semana. Os números do rascunho pedido na ficha contam os treinos da própria semana do relatório (`weekInProgress` avisa a IA se ainda decorre), os mesmos que o aluno vê nas séries por músculo.
- **Séries por músculo a zero com um treino:** acontece quando o treino foi terminado sem nenhuma série marcada (conta como treino, 0 séries). A página do relatório passa a dizê-lo em vez de «nenhuma série registada nesses dias».
- **Aluno:** «Os meus relatórios» (`/coach-reports`, no menu retrátil «O meu coach», com o número de novos), separados em semanais e mensais; cada um abre em `/coach-reports/[id]` (semanal com as séries por músculo dessa semana; mensal com os focos e os treinos do mês) e fica visto. O cartão do último relatório em «Eu» só aparece enquanto está por ler.
- **Planeamento da semana** tem página própria (`/coach-plan`), separada do relatório. O coach pode perguntar os dias **desta semana** (para o aluno que chegou a meio), além da seguinte; na semana em curso os dias que já passaram não se escolhem. `/coach-report` (avisos antigos) redireciona para o planeamento por responder, o último relatório ou a lista.
- **Hoje do coach:** o resumo da semana da IA fica retrátil: fechado mostra o começo do resumo; «Ver por aluno (n)» abre tudo.
- **Admin › pessoa › Testes:** «Repor o dia de hoje» apaga os treinos de hoje (no fuso da pessoa, com séries, comentários e parabéns) e os lembretes do coach de hoje, para voltar a testar o lembrete.

### R35 — convite do coach: «Já tenho conta» ou «Não tenho conta» logo no início
- Quem já tinha conta seguia «Ver como funciona», acabava no registo, via «email já em uso» e criava outra conta. Agora o convite pergunta primeiro, com dois botões do mesmo tamanho: **«Já tenho conta»** e **«Não tenho conta»**. Os dois veem a mesma animação; no fim, um vai para **entrar** e o outro para **criar a conta**. Por baixo dos botões, a frase da marca: «Bem-vindo ao Club. Aqui ninguém treina sozinho.»
- O login mostra o coach do convite («Entre com a sua conta para aceitar o convite de X»); depois de entrar, o convite continua (o cookie leva a `/c/<token>`, como antes).
- No registo, «já existe uma conta com esse e-mail» passa a vir com «Se a conta é sua, é só entrar com ela» e o link para entrar (o convite, se houver, continua depois de entrar).

### R36 — o coach sabe quando o aluno treina; avisos abrem a página certa; encerrar vínculo só na ficha
- **Aviso «{aluno} treinou 💪»** ao coach do vínculo ativo quando o aluno termina um treino com séries (nome do treino e número de séries). Tocar abre esse treino na ficha do aluno (`/coach/students/<aluno>/sessions/<treino>`), onde vê as séries e comenta. Só na primeira vez que o treino termina; também quando o treino fecha sozinho (a pessoa esqueceu-se de terminar). Vai no mesmo job do «amigo treinou» (Inngest; sem Inngest, na hora).
- **Tocar num aviso abre sempre a página dele.** O service worker focava a janela aberta e pedia `navigate`, que falha em janelas que não controla (e no iPhone), e a pessoa ficava onde estava. Agora, se `navigate` falhar, manda uma mensagem à página (`fc-navigate`) e é ela que navega. Revistos os endereços de todos os avisos que o coach recebe: todos abrem uma página a que o coach tem acesso com essa informação.
- **Encerrar o vínculo** saiu da lista de alunos (era fácil tocar sem querer) e passou a ser o último botão da ficha de cada aluno, depois dos separadores, com uma frase do que acontece; a confirmação continua.

### R37 — convite para se tornar coach
- Ser coach continua a ser **só por convite**, mas agora com um link: em **Admin › Coaches › «Convidar coach»** o admin cria um link por pessoa (com uma nota para saber para quem é), que só funciona uma vez e pode ser revogado enquanto não for usado. O «Acrescentar coach» pelo email continua para contas que já existem.
- O link (`/coach-join/<token>`, `CoachSignupInvite`, migração aditiva `20261222010000_coach_signup_invite`) abre uma página pública, fora do layout do app: explica os 3 passos (conta → documento → verificação). Sem conta: «Criar conta» ou «Já tenho conta»; o middleware guarda o convite num cookie (`fc_coach_join`, 14 dias) e, depois do registo e das boas-vindas (ou do login), a página inicial volta a abri-lo enquanto houver o que fazer. Com conta: «Aceitar convite» gasta o convite numa transação e cria o perfil de coach PENDING (beta e plano pago, como os acrescentados pelo admin); a mesma página mostra logo o pedido de verificação (`CoachApplyCard`: país, documento profissional privado, bio), com um texto de abertura próprio do convite (`intro`). «Agora não» esquece o cookie.
- Quem já é coach verificado vê «Já és coach» e não gasta o convite; um convite usado por outra pessoa ou revogado mostra «Convite indisponível». Regras em `src/lib/coach/signup-invite.ts` (puro, testado).
- Ao enviar o documento, os admins recebem um push «Pedido de coach» que abre Admin › Coaches; aprovar ou recusar continua na fila. O envio do pedido já não depende de o módulo estar visível: basta ter perfil de coach (que só existe por convite).

### R38 — nomes dos exercícios em pt-BR
- Os **876 nomes** da biblioteca estão traduzidos em `content/exercises/i18n/pt-BR.json` (as instruções ficam vazias, por isso continuam em inglês até à fase delas). O seed do deploy leva-os para a base. O **pt-PT mostra os nomes em pt-BR** até ter os seus (ordem de recurso que já existia).
- **Glossário pt-BR:** termos de academia (supino, rosca, crucifixo, tríceps testa/francês/coice/corda, puxada, remada, desenvolvimento, encolhimento, panturrilha, stiff, afundo; «passada» é o afundo andando; elevação pélvica; cadeira/mesa flexora). No levantamento olímpico, «arranco» para snatch e «arremesso» para clean and jerk; clean, jerk, push press e split ficam em inglês. SMR é «liberação miofascial»; alongamentos dizem «Alongamento de…».
- **Nomes únicos:** cada exercício tem um nome diferente (também dos da casa); a pegada ou o banco entre parênteses só onde distingue. A pesquisa continua a encontrar também pelo inglês.
- **A tradução não muda regras:** a medida vem do nome em inglês, e um teste garante que «dois halteres/um halter» (`freeWeightLoad`) dá o mesmo com o nome traduzido.
- **IA:** a escolha dos exercícios continua pelo nome em inglês, mas o catálogo leva também o nome que a pessoa vê, para as notas o citarem assim.
- Publicações e notas já guardadas ficam com o nome que tinham.

### R39 — design system (fase 1: cores, tipografia, raios, materiais e componentes base)
- O design system está em `docs/design-system/` (cópia do pacote entregue; referência, não se importa). **Só muda o aspeto:** rotas, textos, dados e comportamento ficam iguais; nenhum elemento foi tirado.
- **Tokens:** os nomes iguais recebem os valores novos (claro `#eceef4`, escuro `#05060b`; acento prata/grafite; azul `--highlight` mais fundo no claro). Novos: `--glow-1/2`, `--surface`, `--surface-2`, `--glass-float`, `--steel-*`, `--on-highlight`, `--border-control`, `--info`, `--warning`, `--warning-bg`, `--on-danger`, `--focus`, `--shadow-float`, `--set-control`, `--coach-max`, `--nav-height`, `--weight-display`. Os antigos ficam como atalhos (tabela da fase: `system-bg-2`/`glass-bg*` → `surface`, `system-bg-3` → `surface-2`, `glass-bg-solid` → `system-elevated`, `bar-bg` → `glass-float`, `glass-sheen` → `none`, `body-accent*` → `highlight*`, `metric-*`/`act-*` → `highlight`, `pr-gold` → `tier-gold`, `premium-gold` → `accent`, `text-on-danger` → `on-danger`, `focus-ring` → contorno de `--focus`). `--radius-lg` 20 px, `--radius-xl` 28 px. As orbes e os seus tokens saíram.
- **Fonte:** Instrument Sans local (`src/app/fonts/`, licença OFL ao lado) por `next/font/local`, ligada a `--font-display`; `--font-rounded` aponta para ela. Só títulos e números grandes, peso 500; o resto continua na fonte do sistema. `.mg-num` e `.mg-unit` em `base.css`.
- **Materiais:** cartões e listas sólidos (`--surface`, sem desfoque, brilho, contorno nem sombra); vidro só na tab bar (cápsula flutuante de 60 px), barras de topo e rodapé do seletor de exercícios. `prefers-reduced-transparency` e navegadores sem `backdrop-filter` → `--system-elevated`. `--bottom-nav-height` passa a ser a cápsula + folga, por isso toast, botão fixo, descanso e a pílula da sessão ativa ficam acima dela.
- **Componentes base** (mesmos nomes, props e classes): botões em cápsula (principal prata com texto escuro no escuro e grafite no claro, nunca azul; desativado em `--surface-2`); segmentado com a opção ativa no acento; campos com contorno `--border-control`, 48 px e placeholder `--text-muted`; interruptor desligado em `--border-control`, ligado `--success`; toast elevado com sombra; tab bar com o separador ativo em `--accent-soft` e contador em azul; DayStrip com hoje no acento, dias treinados em azul e o dia escolhido com contorno.
- **Números:** todos em `--text-primary`, rótulos em `--text-muted`, sem cor por métrica; azul só em linhas e barras de gráficos. Subidas em azul; descidas e «igual» em cinza. Um treino em falta nunca é vermelho; os avisos ao coach (aluno parado, revisão abaixo/misturada, pedido de atenção) passam de vermelho a `--warning`. O «gosto» do feed passa a azul. `--text-tertiary` deixou de ser usado em texto (→ `--text-muted`, contraste ≥ 4,5:1).
- **DayMetrics:** Séries, Volume, Repetições e Duração (ou, sem ela, Tempo de sessão) sempre visíveis, por esta ordem; os outros mosaicos (Exercícios, Carga máxima, Descanso médio, Tempo de sessão, Recordes) abrem em «Ver todos os dados». A comparação de tempo fica para a fase 2.
- **Cores fora do CSS:** `theme.ts` (`#eceef4` / `#05060b`), Story e imagem de comparação (`--story-bg` → `--steel-900`), e-mails (`EMAIL_COLORS` com os valores do tema claro e Instrument Sans nos títulos — o e-mail não lê variáveis CSS).

### R40 — Hoje (design system fase 2): a página inicial diz que treino fazer
- **Rotas:** `/` passa a ser o **Hoje** (as PWAs instaladas abrem sempre `/`); a lista de programas, o nível/XP, os avisos de plano e os estados do programa com IA vivem em **`/programs`**. `/day` redireciona para `/`; `/day/<data>` continua a mostrar os dias passados (o de hoje vai para `/`). Os redirecionamentos de `/` (convite de coach, convite para ser coach, modo coach → `/coach`, retrospectiva de domingo por ler) ficam em `/`.
- **Tab bar do atleta:** Feed, Treinos (`/programs`), **Hoje** (`/`), Sessões, Eu. A do coach não muda. Links que querem dizer «Treinos» (voltar de exercícios, IA, conquistas, retrospectivas, programa; descartar o programa IA; arquivar programa) apontam para `/programs`; avisos e «ir para o início» continuam em `/`. O tour tem o passo «Hoje» no lugar do «Dia»; «Criar o primeiro treino» do Hoje vazio leva o destaque `new-program`.
- **O treino do dia** vem de `src/lib/fitness/today.ts` (puro e testado), o mesmo para o atleta e para o coach (`upcomingWorkouts` passa a usar `coachProgramOf` e `rotation`):
  - **Programa:** com coach ativo, o último que ele enviou; sem coach, o do último treino feito e, se nunca treinou, o mais recente. Fora rascunhos, arquivados, biblioteca e programas sem treinos. Se o coach ainda não enviou nenhum, vale a regra sem coach (o coach vê «—» até enviar).
  - **Treino:** o seguinte ao último feito desse programa, pela ordem (`nextWorkouts`).
  - **Dias:** com coach, o plano da semana respondido ou os dias habituais do vínculo (`plannedOn`); sem coach, `TrainingProfile.trainingDays`. «Hoje» é sempre o dia no fuso da pessoa.
  - Treinar num dia não planeado não muda os dias planeados: só avança a rotação.
- **Situações**, por esta ordem: sessão em curso («Continuar treino» e as séries feitas) → já treinou hoje (sessão terminada hoje) → há treino hoje → descanso → sem dias definidos (o próximo da rotação e «Escolher os meus dias», ou, com coach, que os dias se combinam com ele) → sem programa («Criar o primeiro treino»).
- **Antes do treino:** frase grande com o nome do treino, cartão em vidro (o único vidro fora das barras) com nº de exercícios, «cerca de N min» (duração da última vez desse treino; sem histórico não aparece) e a sugestão do 1.º exercício (`suggestProgression`; sem histórico, os primeiros exercícios, sem inventar carga). «Trocar treino» abre os outros treinos do programa e o treino livre. No descanso, «Treinar mesmo assim» não começa logo: diz que hoje não há treino programado e pergunta qual fazer (o próximo primeiro, marcado). Depois, a semana e a **recuperação** de até 3 grupos do treino com as horas escritas (< 48 h azul, 48–72 h azul médio, depois cinza; só séries dos últimos 4 dias); no descanso, a do próximo treino.
- **Depois do treino:** Séries, Volume, Repetições e Duração contra a última vez do mesmo treino (o **tempo** passa a ter comparação; menos de 1 min de diferença conta como igual), recordes e emblemas ganhos hoje (do detalhe do dia e do `UserGame`, sem consulta a mais), cada exercício contra a última vez (`exerciseDelta`: carga máxima, depois repetições a essa carga, ou tempo), «Partilhar o dia» e o próximo treino com o dia dele. Por baixo, sempre: a semana, as sessões terminadas, as atividades e «Adicionar atividade». O aviso «programa com IA pronto» aparece também no Hoje.
- **Consultas:** sem cache de dados pessoais no servidor (uma cópia mostraria «Começar treino» depois de terminar); selects estreitos e as consultas de cada situação só correm nela (antes do treino: última duração, última vez do 1.º exercício e séries de 4 dias). Sem rede, o service worker mostra a última versão guardada da página (`VERSION = 'v2'` apaga as cópias antigas de `/` e `/day`, que eram outras páginas).

### R41 — Sessão guiada (design system fase 3): um exercício de cada vez
- **`/session`** mostra um exercício por ecrã, sem deslizar a página (cabe em 375 × 667) e com os controlos em baixo, ao alcance do polegar. A tab bar e o aviso global «Sem internet» não aparecem nesta página; o aviso passa para dentro do ecrã, na linha da fila.
- **De cima para baixo:** ✕ (volta ao Hoje sem perguntar; a sessão continua ativa), tempo de treino, «Ver tudo»; um traço por exercício; foto (abre a página do exercício), nome, «Série 2 de 3» (sem nº planeado: «Série 3») e a medalha de força (`StrengthTier`), ou espaço vazio; nota do coach, regra dos halteres e «Dúvida para o coach» discretos numa linha; a sugestão; carga e reps em grande (botões de 56 px, `--set-control`); os blocos das séries; «Guardar série».
- **A sugestão** é o único bloco com cor e vem de `suggestProgression`; o texto por série vem de `suggestionText` (`src/lib/fitness/guided.ts`, puro e testado) e nunca dá a entender que todas as séries sobem:
  - **Mais uma rep:** a série que sobe é a primeira em que a sugestão difere da última vez. Nela: «12 nesta série» (com «11 nas outras» só se as outras forem todas iguais); antes dela: «Vai ser na 3.ª série. Agora mantém 11»; depois dela: «Já está, na 1.ª série» só se a pessoa lá chegou, senão «Fica para a próxima».
  - **Carga:** no topo da faixa com carga, «Hora de aumentar a carga: 52,5 kg nesta série» (reps voltam ao mínimo; passo de `weightIncrementGrams`). **Sem carga** (peso do corpo) no topo: «Acrescenta carga: colete, cinto ou halter». **Séries em falta** da última vez: «Hoje: completa as 3 séries».
  - Sem histórico, nem bloco. Exercícios por tempo não têm sugestão.
- **Séries a procurar a carga** (`workingSets` em `progression.ts`, vale para toda a progressão: sessão, Hoje e revisão do coach): se da última vez a carga só subiu e acabou mais alta do que começou (18 kg × 16, 25 kg × 10, 25 kg × 10), as séries mais leves contam como feitas com a carga final e as reps da primeira série com ela; a próxima vez sugere 25 × 11, 10, 10 e não volta aos 18 kg. Carga a descer ou a subir e descer fica como foi. Marcas de série (aquecimento, pirâmide, drop, bi-set) ficam para mais tarde.
- **Valores:** pré-preenchidos com a sugestão da série (ou a última vez dessa série, ou `prefillSet`); passo da carga = `weightIncrementGrams`; tempo de 5 em 5 s (de 1 em 1 min nos longos); tocar no número abre o teclado. Por tempo mostra tempo; peso do corpo só reps.
- **Blocos das séries:** feitas mostram o valor e «▲ 1» (azul) ou «▼ 1» (cinza) só se mudou face à mesma série da última vez (`setDelta`), mais o troféu se foi recorde; a atual diz «agora», as outras «a seguir»; tocar numa feita corrige ou apaga (as ainda na fila não). Mais de 4: a fila desliza na horizontal.
- **Ordem:** `guidedFocus` = o exercício escolhido em «Ver tudo» ou, sem escolha, `focusExercise` (continua do último registado e volta aos saltados no fim). A escolha só dura até guardar uma série; voltar sem guardar mantém a ordem. Sem nº de séries planeado, fica no mesmo exercício e aparece «Próximo exercício».
- **Descanso** em ecrã inteiro (o único sítio com brilho): tempo em grande, barra, −15 s, +30 s, Saltar; recorde com troféu; comparação com a última vez **só com as mesmas séries** (`sameSetsComparison`: com 2 feitas, contra as 2 primeiras da última vez — acaba com a falsa descida a meio do exercício); «A seguir» com foto e valores. Pode fechar-se (fica uma pílula no topo e o tempo continua). No fim: som e vibração como antes, o leitor de ecrã ouve só «Descanso terminado» e passa sozinho. Um descanso já acabado ao reabrir a app não volta a aparecer.
- **Última série do treino:** sem descanso. O cliente manda `noRest` (opcional em `setSchema`, guardado na fila), o servidor não abre descanso nem manda push; aparece «Terminar treino» (com o recorde, se houve) e «Acrescentar série».
- **«Ver tudo»:** folha com os exercícios e o estado (feito, agora, a meio, por fazer); tocar muda para ele. Também: adicionar exercício, notas da sessão, descartar (só sem séries) e «Terminar treino» (com confirmação). Treino livre sem exercícios abre com «Adicionar exercício».
- **Não muda:** fila offline (`sessionQueue`) e terminar sem rede, hora real de cada série, retomar sessão a meio, descanso guardado no servidor com push em segundo plano, ecrã aceso, recordes, XP e regras de progressão. `SessionExerciseCard` deixa de ser usado na sessão (fica no repositório).

### R42 — Anúncio da cara nova (versão 1.2)
- **Pop-up:** `CURRENT_RELEASE` passa a "1.2". Todas as contas que já existiam veem uma vez, no próximo acesso, o `NewLookDialog` («Ganhámos uma cara nova»: Hoje, treino guiado, descanso em ecrã inteiro, visual novo), com ou sem notificações; fechar, de qualquer forma, marca como visto. Contas novas já nascem com a versão vista. Nunca durante um treino nem nos fluxos do coach, e nessa abertura não aparece mais nenhum pop-up (como antes).
- O pedido de perfil da 1.1 (`ReleaseDialog`) sai do layout: quem ainda não o tinha visto passa direto para a 1.2.
- **Push:** anúncio único a todas as pessoas com notificações (sem bots), na língua de cada uma, a partir do admin (Notificações › Visual novo). A hora do envio fica em `AppSetting` (`broadcast:new-look`) e um segundo envio é recusado.

### R43 — Guia do Hoje para quem já tinha conta
- **Quem vê:** todas as contas que já tinham feito o tour de boas-vindas e ainda não viram este guia (`FitnessPrefs.todayTourAt`, migração `today_tour`). Contas novas não: o tour de boas-vindas já apresenta o Hoje e marca os dois. No modo coach fica para quando a pessoa voltar ao modo atleta.
- **Quando:** só no Hoje (`/`). Na mesma abertura do pop-up «cara nova» (R42) começa quando ele fecha, mesmo que tenha sido fechado noutra página; senão, no próximo acesso ao Hoje. Nessa abertura não aparece mais nenhum pop-up (comentário do coach, emblemas, pódio, parabéns, pesagem, notificações).
- **Passos** (mesmo `AppTour`, `kind="today"`): olá → frase do treino do dia → cartão do treino (ou métricas do dia, se já treinou) → semana → recuperação → treino guiado (cartão ao centro) → separador Treinos, onde ficaram os programas. Os passos cujo alvo não está no ecrã naquela situação saem. «Pular» ou o fim marcam-no como visto.

### R44 — Nova palavra-passe sem email (enquanto o Resend não está ligado)
- **Sem Resend** (`hasEmail()` falso), «Esqueceu a senha?» não tenta enviar email: guarda um pedido (`PasswordResetRequest`, um aberto por pessoa; repetir só atualiza a hora e o contacto) e avisa os admins por push («Pedido de nova palavra-passe», abre `/admin/passwords`). A resposta é sempre a mesma, exista a conta ou não, e o limite de pedidos é o de sempre. Bots não geram pedidos. Com o Resend ligado, volta tudo ao email, sem mudar nada.
- **O formulário** explica que a equipa envia o link e pede um contacto **opcional** (WhatsApp, telemóvel, Instagram) só para esse envio; o contacto sai da base de dados quando o pedido é tratado ou ignorado.
- **O admin envia um link, não uma palavra-passe:** «Gerar link» cria um token de recuperação normal (uso único, só o hash na base de dados) com 24 h em vez de 1 h, e mostra-o uma única vez dentro de uma mensagem pronta na língua da pessoa, para copiar, abrir no WhatsApp (com o número, se o contacto for um), no email do admin ou enviar por push aos dispositivos dela. A pessoa escolhe a palavra-passe na página `/reset-password` de sempre; as outras sessões saem e o pedido fica tratado. Gerar outro link invalida o anterior. Assim ninguém, nem o admin, chega a saber a palavra-passe, e não é preciso forçar uma troca no primeiro acesso.
- **Antes de enviar**, o admin confirma que conhece a pessoa (quem abre o link entra na conta). «Ignorar» fecha o pedido sem enviar nada.

### R45 — Recuperação: o admin escolhe email ou manual (as variáveis do Resend não chegam)
- Em produção as variáveis do Resend estavam preenchidas, por isso a R44 achava que havia email, mas o Resend não entregava (e o erro só ficava no log). Agora o modo vem de `AppSetting` `password-reset:mode`: **manual por defeito**; o email só é usado quando o admin o liga em `/admin/passwords` **e** as variáveis existem.
- **Teste:** «Enviar email de teste» manda um email ao próprio admin pelo Resend e mostra a mensagem de erro exacta (ex.: domínio por verificar), sem ir aos logs. `sendEmail` passa a devolver `error`.
- **Rede de segurança:** no modo email, se o envio da recuperação falhar, o pedido entra na fila do admin na mesma (a pessoa vê a mensagem do email; o admin trata-a como as manuais).

### R46 — Feed e Comunidade
- **Topo do Feed:** só o título, o sino e o «+». O sino tem um só contador (avisos por ver + pedidos de amizade) e abre `/feed/notices`. A roda das definições sai do Feed (fica no Eu e no Hoje); o `@` do topo sai (o Eu está na tab bar).
- **Seletor** Todos · Amigos · Comunidade (`/feed`, `?scope=friends`, `?scope=community`), sempre logo por baixo do título. Todos e Amigos: o ranking compacto e as publicações (paginação igual). Comunidade: ranking aberto (as três posições à volta de quem vê), amigos (pedidos por responder, procurar, ver todos), o próximo treino marcado em que a pessoa vai, organiza ou foi convidada (sem nenhum, «Marcar um treino») e os grupos dela. Os atalhos de Amigos, Grupos e Treinos marcados que estavam no topo passam para estes blocos; as páginas não mudam. As regras do ranking e das ligas não mudam.
- **Publicação sem foto** com treino, atividade ou dia: cartão azul-aço (o conteúdo do slide editorial) no lugar da linha pequena. Conquistas sem foto mantêm a arte do emblema.
- **Publicação aberta:** o campo de comentário fica preso em baixo, no lugar da tab bar, cresce até quatro linhas e tem um só contorno de foco. Não abre o teclado sozinho: vindo do balão do Feed acende um instante; o balão na própria página põe o cursor no campo.
- `docs/design-system/` passa à versão 2 (desenhos do Feed, publicar, perfis e pedidos do coach).

### R47 — Publicar em dois passos e cinco estilos
- **Passo 1 (conteúdo):** fotos (até 4; a primeira tem a etiqueta «Capa»), o que partilhar em linhas à vista com separadores Treinos · Dias · Conquistas (três à vista e «Ver mais»; treinos e atividades misturados, o mais recente primeiro; a linha escolhida fica sempre visível), texto e quem vê. Sem foto ou sem anexo, o botão é logo «Publicar». `?share=` continua a abrir com o anexo escolhido, no separador certo.
- **Passo 2 (estilo):** só com foto e anexo. Pré-visualização feita com os mesmos componentes do Feed (`PostMedia`) a partir do retrato que a publicação vai guardar (`previewAttachment`, sem gravar nada), miniaturas dos estilos e «O Story sai com o mesmo estilo». Voltar ao passo 1 não perde nada.
- **Estilos** (`Post.style`, enum `PostStyle`): Clássico (o slide editorial de sempre, título e números a 700), Rodapé, Número, Vidro e Separado (foto limpa com «1/2», dados por baixo). Número: recorde de carga mais pesado da sessão (novo campo opcional `pr` no retrato, só nas publicações novas), senão volume (treino e dia), distância ou tempo (atividade); não existe nas conquistas. As outras fotos vêm depois da capa, com os pontos.
- **Ordem justa:** os quatro primeiros baralhados de forma estável por pessoa (`styleOrder`), Separado no fim; aparece escolhido o último estilo usado ou, na primeira vez, o primeiro da ordem. `Post.styleShown` guarda o que apareceu escolhido.
- **Publicações antigas:** a migração dá CLASSIC às que tinham carrossel, foto e anexo, SEPARATE às que tinham foto e anexo sem carrossel, e nada às outras (regra do `carousel` em `server.ts`). Se `style` vier vazio, o código deduz pela mesma regra (`postStyle`), o que cobre as criadas entre a migração e a nova versão. A coluna `carousel` fica (e acompanha o estilo).
- **Story:** sai no estilo da publicação (Rodapé, Número e Vidro desenhados no canvas com as zonas livres do Instagram); Separado e publicações sem foto usam o Clássico.
- **Admin › Métricas, «Estilos de publicação»:** últimos 30 dias, só publicações com `styleShown` (novas, com foto e anexo), sem bots: por estilo, publicações e pessoas diferentes; e quantas trocaram o estilo que apareceu primeiro. Só totais.
- QuickShare e a comparação de progresso não escolhem estilo (sem foto ou sem anexo, não há estilo).

### R48 — Eu e perfil público no mesmo modelo; coach num só perfil
- **Eu:** moldura com o nível (leva às Conquistas), nome, @ e «N amigos» (leva aos Amigos), bio, nível com XP e semanas seguidas, «Editar perfil» e, logo a seguir, «O meu coach» (retrátil como antes, com as conversas antigas na mesma lista; «Área do coach», «Ver o meu perfil de coach», «Tenho um código» e as conversas antigas sem coach ativo continuam para quem as vê hoje). Separadores Evolução (peso ou o cartão do consentimento, fotos de acompanhamento, mapa muscular) · Conquistas (resumo, emblemas com partilha, Força com «Mostrar a aba Força», vitórias) · Publicações.
- **Outra pessoa:** foto, nome, @ e amigos (texto, não botões), selo do nível (não é botão), bio, botão da relação e três destaques (`profileHighlights`: o emblema mais difícil de cada tipo e, se a pessoa mostrar a força, a melhor medalha). Separadores [Sobre] · Publicações · [Equipa] · Conquistas. Peso, fotos de acompanhamento e mapa muscular nunca aparecem no perfil público. «…» no topo só com remover, bloquear e denunciar; adicionar, cancelar, aceitar, recusar e desbloquear ficam à vista.
- **Coach em público só se VERIFIED** (`isPublicCoach`): visto (abre «Coach verificado»), Sobre (bio e galeria) para toda a app com o módulo de coach visível, exceto bloqueios nos dois sentidos; Equipa só para o próprio e alunos com vínculo ativo e consentimento, e só mostra quem ligou «Aparecer na equipa» (`CoachLink.showInTeam`, desligado por defeito). PENDING e REJECTED têm um perfil normal. Nada é apagado.
- **Aluno ativo** no perfil do coach: «Enviar mensagem» (chat do vínculo), «Aparecer na equipa» e, no fim do Sobre, «Terminar ligação» discreto.
- **`/coaches/[id]`** passa para `/u/[handle]` só quando esse perfil abre para quem vê e mostra o Sobre (`coachProfileRedirect`); sem @, com bloqueio (por ex. aluna bloqueada pelo coach) ou sem verificação, fica a página de sempre, com «Terminar ligação». Para o próprio coach (cujo `/u/` volta ao Eu) é a pré-visualização do Sobre, com «Editar bio e fotos»; os links das Definições e da galeria continuam.
- **Textos:** a galeria e a bio avisam que, com o perfil verificado, ficam visíveis para toda a comunidade.
- Consultas novas: uma por perfil de coach verificado (perfil, bloqueio, vínculos e equipa em `getCoachPublic`); o resto reusa `getCoachContext` e o jogo já em cache.

### R49 — Pedidos do coach no Hoje
- **CoachTasks («Do teu coach»)** no Hoje, por baixo do cartão do treino (ou das métricas, depois do treino), só quando há pedidos e um vínculo ativo: dias da próxima semana (ou desta), foto de evolução, cada formulário por responder (com o número de perguntas), anamnese (ou o pedido de atualização) e o último relatório por ler. Cada linha abre a tarefa e desaparece quando fica feita. Com mais de três, «Ver todos» abre o resto dentro do próprio cartão. Um contador único no cartão; nada fica a vermelho, mesmo em atraso.
- **«O meu coach» no Eu** fica com mensagens, «Os meus relatórios» (com o contador dos por ler), dúvidas, perfil do coach e conversas antigas. As linhas de tarefas e o cartão do relatório por ler passaram para o Hoje.
- **Cache:** as actions destas tarefas (formulário, dias, anamnese, aceitar e terminar o vínculo) revalidam também `/`; o registo do peso com foto já revalidava o layout todo; abrir um relatório por ler chama `refreshCoachTasks`.
- **Voltar:** em `/coach-plan`, `/forms/[id]`, `/anamnesis`, `/weight?new=1` e no relatório, o «voltar» e o fim do envio regressam à página de onde se veio; sem histórico, ao Hoje (`/weight` sem pedido continua a cair no Eu).
- Consultas: as do cartão são as mesmas que o Eu já fazia (agora no Hoje, com `getCoachContext` em cache); o Eu passou a fazer menos.

### R50 — Treinos (`/programs`)
- **Ordem:** avisos (plano e programa com IA: pronto, falhou, em fila, a gerar), só quando existem; nível e XP numa linha fina (abre as conquistas; o `LevelCard` deixa de aparecer aqui); programa atual; outros programas; «Novo programa» (o mesmo formulário: IA, pedido de Premium, nome, descrição, tipo, modelos, `data-tour="new-program"`); treino livre, registar atividade, os meus exercícios e a retrospectiva (com o ponto de não lida, só com acesso à IA, como antes). O «+» do topo abre novo programa, treino livre e registar atividade.
- **Programa atual e «A seguir»:** `getCurrentPlan` (`pickProgram` + `todayPlan`) é a mesma função do Hoje, em cache por pedido, por isso os dois nunca mostram treinos diferentes; com um treino a meio, nenhum fica «A seguir» (`upNext`). Cada treino mostra a última vez (uma consulta agrupada; nunca feito, sem data) e a nota, cortada. «Do teu coach, {nome}» só nos programas prescritos.
- **Outros programas:** número de treinos e descrição; sem outros, o bloco não aparece. **Sem programas:** mensagem curta e «Novo programa» como botão principal.


### R51 — Sessão num só ecrã (substitui o descanso em ecrã inteiro da R41)
- **SessionPanel** entre a sugestão e a carga, no ecrã da série: duas faces com a mesma altura, deslizar nativo (`scroll-snap`) e dois pontos que se tocam (e funcionam por teclado). Face 1, descanso: tempo em grande, «de 2:00», −15, +30, saltar e barra (os botões só com ícone ou número têm nome acessível); com recorde na série guardada, «Recorde de {tipo}» ocupa o lugar de «de 2:00». Face 2, comparação só com as mesmas séries (`sameSetsComparison`): séries, volume, repetições e kg por rep; só peso do corpo, séries e repetições; por tempo, séries, tempo total e por série. Sem mudança diz «igual». O tempo que falta fica no canto.
- **Comportamento:** guardar uma série arranca o descanso e leva o painel à face 1; nunca volta sozinho a uma face. No fim, som, vibração e o anúncio ao leitor de ecrã, como antes; o painel fica onde está. Sem descanso a contar, a face 1 mostra o tempo previsto, apagado, com «Começa ao guardares a série»; antes da primeira série a face 2 mostra as séries da última vez, e sem histórico «Primeira vez neste exercício». No descanso depois da última série de um exercício, o ecrã já mostra o seguinte e a face 2 compara o que acabou (com o nome); depois, o novo (`panelCompare`). Carga e reps ajustam-se durante o descanso; guardar antes do fim fecha esse descanso e abre o seguinte.
- **Toque duplo:** «Guardar série» é ignorado durante 1 s depois de guardar (`canSave`), na sessão e não no botão, para o segundo toque não cair no exercício seguinte.
- **Saíram:** o `RestScreen`, a pílula «Descanso · 1:07» (o tempo total do treino volta a ver-se no topo) e o cartão «A seguir». **Igual:** descanso guardado no servidor (`restEndsAt`; reabrir a app a meio continua o mesmo tempo), push em segundo plano, fila sem rede, ecrã aceso, recordes, última série sem descanso e ecrã do fim.
- **Ecrãs baixos** (até 700 px de altura): painel mais baixo. Se uma nota ou «Dúvida para o coach» não couber, a página desliza e «Guardar série» fica colado ao fundo.
- **Textos:** o guia do Hoje e o anúncio da 1.2 deixam de falar em ecrã inteiro; quem já viu o anúncio não o volta a ver (a versão vista não muda).
- **Correções (depois da revisão):** o fim do descanso fecha sozinho: o efeito depende só de «acabou» e do `endsAt` (os ticks de 250 ms cancelavam o temporizador e o `onEnd` nunca chegava, um erro que já vinha do `RestScreen`); som e vibração uma vez por descanso. «Última vez» com cargas diferentes mostra a carga de cada série («18 × 16 · 25 × 10 · 25 × 10», `lastTimeLine`); com a mesma carga, reps e a carga uma vez. Pontos com alvo de 44 × 44 px, lado a lado. O painel tem a mesma altura antes da primeira série, a contar e na comparação (156 px; 128 px em ecrãs baixos). Teste do componente com relógio simulado (jsdom, só nesse ficheiro).

### R52 — Programa e treino abertos (vista do atleta)
- **Vista do coach sem mudanças:** com `coachView` ou programa da biblioteca, as duas páginas desenham exatamente o que desenhavam (barra de rascunho, modo de edição, guia editável, volume por músculo, nível da biblioteca, «Guardar na biblioteca», dica para o aluno e «porquê»). Capturas antes e depois idênticas.
- **Programa (`/programs/[id]`):** autor («Do teu coach, {nome}», só nos prescritos), descrição, treinos pela ordem da rotação com a última vez e a nota (o mesmo `CurrentProgramCard` de Treinos, com «A seguir» só se for o programa atual: `getCurrentPlan` em cache, o mesmo do Hoje), guia fechado com o número de secções, notas, «Novo treino» à vista para quem edita. «…» (`ProgramMenu`): editar (`?edit=1` abre o formulário de sempre), reordenar treinos (`?reorder=1`) e arquivar (com a confirmação de sempre; o arquivar dentro do formulário também continua).
- **Treino (`/workouts/[id]`):** resumo «N exercícios, N séries, cerca de N min» (tempo = mediana das últimas três sessões terminadas deste treino, `workoutMinutes`; sem nenhuma, sem tempo), nota do treino, exercícios num cartão (imagem, nome que abre o exercício, medalha, alvo e descanso, «Último: ontem, 100 kg», nota, pedido de troca pendente escrito na linha). Todos os exercícios à vista (sem «Mais N»). «…» de cada exercício: editar alvo, trocar, remover; o aluno num programa do coach tem só «Pedir troca» ou «Mudar pedido» (`itemActions`). «…» do topo (`WorkoutMenu`): reordenar, editar nome e notas (`?edit=1` abre o nome; as notas editam-se no cartão das notas, à vista), arquivar. «+ Exercícios» à vista no fim; «Começar treino» fixo em baixo (sticky, por isso nunca tapa o último exercício) com o comportamento de sempre.
- **Sem ações, sem menu:** num programa do coach o aluno não vê o «…» do programa nem do treino; no exercício, só se puder pedir trocas.
- **Reordenar:** modo com as setas de sempre e «Concluir»; as setas têm nome, o foco fica no exercício movido e o leitor de ecrã ouve «{nome}: posição N de M».
- **ActionMenu:** botão de 44 × 44 px, foco visível, setas/Home/End, Escape fecha e devolve o foco, fecha ao tocar fora ou com Tab.
- **Consultas novas:** a última vez com carga (`lastLoads`, sempre três consultas, em vez da que já havia), as três últimas sessões do treino (uma), o fuso da pessoa (uma), as últimas datas por treino do programa (uma, agrupada) e o autor (uma, só nos prescritos). Nenhuma por treino ou por exercício.
- **Onde ficou cada função (programa):** editar programa → «…» › Editar programa; arquivar → «…» › Arquivar programa (e no formulário); reordenar treinos → «…» › Reordenar treinos; novo treino → à vista por baixo da lista; notas → cartão das notas; guia → «Guia do programa», fechado; autor → por baixo do título. **(treino):** editar nome → «…» › Editar nome e notas; arquivar treino → «…» › Arquivar treino; reordenar exercícios → «…» › Reordenar exercícios; editar alvo, trocar e remover → «…» de cada exercício; pedir/mudar troca → «…» do exercício (o pedido pendente fica na linha); adicionar exercícios → «+ Exercícios» no fim; notas do treino → cartão das notas; abrir exercício → nome; medalha, alvo, descanso e nota → na linha; «há N dias» → passou a «Último: {dia}, {carga}»; começar treino → botão fixo em baixo.

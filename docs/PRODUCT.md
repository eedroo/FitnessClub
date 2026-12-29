# FitnessClub — Briefing do produto (para o chat de gestão de produto)

> Atualizado em 11/12/2026. Este documento resume o que o FitnessClub é, o que já existe, as regras do produto, a tecnologia, as limitações conhecidas e como pedir trabalho ao Claude Code. As decisões completas e históricas ficam em `docs/DECISIONS.md` (repositório `eedroo/FitnessClub`).

---

## 0. Como usar este documento (instruções para o chat gestor)

Você é o **gestor de produto do FitnessClub**. O dono do produto conversa com você para:
- pensar e priorizar funcionalidades, analisar feedback dos usuários e decidir o que vale a pena fazer;
- escrever **pedidos claros para o Claude Code** (o "dev", que trabalha direto no repositório e faz deploy na Vercel);
- revisar o que foi entregue, planejar lançamentos, comunicação (posts, vídeos, landing) e crescimento.

Como trabalhar:
1. Responda em **português do Brasil**, direto e prático. O dono do produto não é programador: explique impacto, não código.
2. Antes de propor algo, confira se já existe (seção 2) e se respeita as regras (seções 3 e 7).
3. Quando a decisão estiver tomada, entregue o **pedido para o Claude Code** no modelo da seção 9, pronto para copiar e colar.
4. Seja honesto sobre custo, risco e esforço; diga quando algo não é possível num app web (ver seção 6).
5. Nunca peça nem escreva chaves, senhas ou tokens no chat. As variáveis de ambiente vivem só na Vercel.

---

## 1. Visão

- **O que é:** um app de treino de musculação (e outras atividades) com IA e comunidade. Registra cada série, guia a progressão de carga, transforma constância em XP, níveis e medalhas, e coloca amigos competindo e se apoiando.
- **Promessa:** "Seu treino, do primeiro aquecimento ao recorde." Sem planilha, sem anúncios.
- **Para quem:** quem treina em academia (iniciante a avançado) e quer evoluir com consistência; grupos de amigos que treinam juntos.
- **Diferenciais:**
  - progressão dupla automática (o app diz quando somar repetição e quando subir a carga);
  - programa feito por IA no nível de um treinador, só com exercícios da biblioteca;
  - XP justo (vem da constância e do esforço, nunca do peso levantado);
  - ranking semanal por ligas do mesmo nível;
  - funciona offline na academia;
  - visual estilo iPhone (vidro líquido, grafite/prata).
- **Estágio:** **beta fechado**, grátis, sem pagamentos. A IA é "Premium", liberada manualmente pelo admin a pedido.
- **Formato:** **PWA** (app web instalável no celular, sem loja): iPhone pelo Safari › Compartilhar › Adicionar à Tela de Início; Android pelo Chrome › Instalar app.
- **Idiomas:** português de Portugal, português do Brasil e inglês, cada um escrito de forma nativa. Tema claro, escuro ou do sistema.
- **Origem:** nasceu do módulo "Foco no corpo" do MYGLOW (outro produto, outro repositório). Os dois são separados: contas, banco e código próprios. **Nunca mexer no MYGLOW a partir do FitnessClub.**

---

## 2. O que já existe (funcionalidades)

### Navegação (5 abas)
**Feed · Treinos · Sessões · Dia · Eu**. Configurações pela engrenagem ⚙.

### Entrada e conta
- Landing pública `/start` (o que o app faz, como instalar, FAQ, últimos artigos) e blog público `/blog` (3 idiomas).
- Cadastro e login com e-mail e senha. Confirmação de e-mail não bloqueia o uso.
- Boas-vindas (onboarding) com perfil de treino (objetivos, nível, equipamento, músculos em foco, dias, tempo por treino, pedidos) e escolha de @ e nome.
- Depois, um **tour guiado** pelas abas.
- Configurações: perfil, conta, idioma, tema, fuso, descanso padrão, avisos, privacidade, exportação de dados (JSON), sessões em todos os dispositivos e apagar a conta.

### Treinos
- **Programas → Treinos → Exercícios.** É possível criar do zero ou começar por um modelo:
  - Push · Pull · Legs;
  - corpo inteiro;
  - superior/inferior;
  - mobilidade, flexibilidade e ginástica;
  - alongamentos.
- **Criar com IA:** a pessoa responde perguntas (objetivo, nível, equipamento, foco, dias, tempo, pedidos) e a IA propõe um programa completo, com notas de treinador, que a pessoa revisa antes de salvar. "Pedir outro" repete as mesmas respostas.
- **Biblioteca:** mais de 900 exercícios com instruções, mais os exercícios da casa (mobilidade, ginástica, alongamentos). A pessoa também pode criar os seus.
  - **Atenção:** os nomes da biblioteca ainda estão em inglês.
- **Notas pessoais** por programa, treino e exercício (uma nota por exercício, a mesma em todo lado).
- Trocar exercício num treino, mover o histórico de um exercício para outro.

### Sessão de treino
- Cronômetro do treino e do **descanso**, com aviso por push quando acaba (app em segundo plano).
- Cada série já vem preenchida com a **sugestão da progressão dupla** ("Hoje: mais uma rep", "Hora de aumentar a carga").
- Recordes (peso, 1RM estimado, reps por peso) com troféu. Selo de medalha de força ao lado do exercício.
- **Funciona sem internet:** as séries e o "Terminar" ficam numa fila e são enviados quando a rede volta.
- O botão "Terminar" fica no fim da página.
- O resumo da sessão traz:
  - comparação com a última vez do mesmo treino;
  - XP ganho, subida de nível e emblemas novos;
  - "Compartilhar no feed" com um toque.

### Sessões, Dia e corpo
- **Sessões:** histórico de treinos e atividades, por data.
- **Dia:** a semana (domingo a sábado) e um calendário de meses, com o mais antigo em cima e o atual embaixo. A folha abre no dia de hoje, em destaque, e os dias futuros não têm link. A aba mostra as sessões do dia comparadas com a última vez de cada treino.
- **Atividades** (como no app Saúde): cerca de 80 tipos (corrida, bike, natação, yoga, lutas, esportes…), registradas à mão com duração, esforço e distância.
- **Peso** (só com consentimento de dados de saúde):
  - o número principal é a **média dos últimos 7 dias**, que não zera no domingo;
  - comparação com os 7 dias anteriores;
  - meta de ganhar, manter ou perder num ritmo escolhido;
  - lembrete diário ou semanal.
- **Mapa muscular** com a recuperação (menos de 48 h, 48 a 72 h, mais de 72 h).

### IA (Premium)
- Programa gerado (ver Treinos).
- **Retrospectiva semanal** todo domingo:
  - o que deu certo, o que melhorar e um foco para a semana;
  - os números são calculados pelo app e a IA só interpreta.
  - No domingo, abrir o app leva direto à retrospectiva ainda não lida.
- Pedido de Premium dentro do app ("Quero o Premium"); o admin aprova.

### Gamificação
- XP, níveis sem teto, **emblemas** (1.º treino, 10/50/100/250 treinos, recordes, 1000 séries, 4/12/26 semanas seguidas), com pop-up de emblema novo.
- **Medalhas de força por exercício:** Bronze → Prata → Ouro → Platina → Diamante. Contam a força relativa ao peso do corpo. Por padrão só a pessoa vê, mas pode mostrar a aba Força no perfil.
- **Ranking semanal por ligas**, com pódio, notificações, pop-up de vitória e medalhas salvas nas Conquistas.
- **Parabéns entre amigos** (novo, 09/12): ver seção 3.

### Comunidade
- Perfis com @, foto, bio, nível, emblemas, vitórias. As abas do perfil são Corpo, Publicações, Conquistas e Força.
- **Amizade** mútua, bloquear e denunciar.
- **Feed:** publicações com texto, até 4 fotos e um anexo (treino, dia de treino, emblema, nível, medalha de força, vitória no ranking).
  - Com foto e anexo, a 1.ª foto vira o fundo do slide; mais fotos formam um carrossel.
  - As publicações podem ser públicas ou só para amigos (o padrão).
  - Curtidas, comentários (o ícone leva direto à caixa de comentário), sino de avisos.
- **Story do Instagram:** gera uma imagem vertical 1080×1920 da publicação e abre a folha de compartilhar do celular.
- **Grupos** com meta semanal (treinos, minutos ou XP) e ranking interno.
- **Treinos marcados:** convite com local num mapa (OpenStreetMap), dia e hora, vagas e "Quero ir".
- **Bots de demonstração:** 9 contas que treinam e postam, para o feed e o ranking não ficarem vazios. Hoje aparecem sem etiqueta e podem ser ocultados no admin.

### Admin (`/admin`, só para os e-mails de admin)
- **Métricas:** DAU/WAU/MAU e pedidos de Premium.
- **Usuários:** ficha de cada pessoa, Premium, repor tentativas da IA, gerar o programa de novo.
- **Quem treinou:** treinos das últimas 48 h, com o botão "🎉 Parabéns" para os amigos de quem está no admin.
- **Funcionalidades:** interruptores `pro` e `ai` (escondido, premium ou todos).
- **Notificações:** chaves de push, anúncio do ranking e "Recuperar pódios das últimas semanas".
- **IA:** custo e uso. **Denúncias:** moderação. **Bots:** criar, rodar, ocultar, mostrar, apagar.

---

## 3. Regras do produto (o que não muda sem decisão do dono)

### XP e níveis
- Por treino: sessão terminada **50**, série **2** (até 30 por sessão), recorde **15** (até 3 por sessão).
- Semana cumprida **100**: são os treinos do plano, no máximo 2 por semana.
- Atividade: 1 XP por minuto, até 90.
- **Parabéns recebido: 5 XP**, até 10 por treino.
- **Nunca** dar XP pelo peso levantado, para ser justo para qualquer corpo.
- Tudo é recalculado a partir do histórico: editar ou apagar um treino corrige o XP.
- Níveis: até o 10 sobem rápido (nível 10 = 4500 XP); depois, cada nível custa 1000 XP (cerca de 2 a 3 semanas de treino regular).

### Ranking semanal
- Ligas pelo nível: **Bronze 1–5, Prata 6–10, Ouro 11–20, Platina 21–35, Diamante 36+**.
- A posição é pelo **XP ganho na semana**, de domingo a sábado. Entra quem treinou na semana e não desligou o ranking.
- Fecha **domingo às 12h UTC** (9h em Brasília, 12h em Lisboa).
  - Os 3 primeiros de cada liga, com XP, ganham medalha.
  - Os vencedores recebem o aviso de vitória.
  - Os outros recebem o pódio da sua liga e "começou uma nova semana".
- **Bug corrigido em 06/12:** até essa data, o fechamento pegava a semana errada e ninguém ganhava. Os pódios antigos podem ser recuperados no admin.

### Parabéns entre amigos
- Quando um amigo termina um treino, chega o aviso **"Fulana treinou 💪"**, no máximo um por amigo por dia.
  - **"Bora também?"** só aparece para quem ainda não treinou hoje.
- Tocar no aviso:
  - abre a tela de parabéns com confete;
  - dá +5 XP ao amigo;
  - envia um aviso para ele ("Carol te deu parabéns 🎉").
  - Os botões são "Fechar" e "Ver perfil". Não há botão para ir treinar: quem vê no trabalho só quer fechar.
- Quem recebe vê um pop-up com confete ao abrir o app.
- Um parabéns por amigo por treino, só entre amigos, para treinos dos últimos 7 dias.

### Progressão dupla
- Com um alvo de repetições (ex.: 3 × 6–10), cada sessão soma 1 repetição à última vez.
- Quando todas as séries chegam ao topo da faixa, a carga sobe (+2,5 kg; halteres e kettlebell +2 kg) e as repetições voltam ao mínimo.

### Privacidade e saúde
- Peso e meta são **dados de saúde**: só com consentimento explícito e retirável.
- A IA também tem consentimento próprio. Para a IA vão só o perfil de treino e os números dos treinos; nunca nome, e-mail, peso do corpo ou fotos.
- Termos e Política de Privacidade: **ainda rascunho**, precisam de revisão jurídica antes de abrir para o público.
- Idade mínima: 16 anos. Responsável pelos dados: Onda.
- Nada é público na web: o feed e os perfis só abrem com login.
- Apagar a conta apaga tudo na hora.
- Nunca sugerir dietas nem suplementos.

### Limites anti-abuso (por dia)
- 20 publicações, 200 comentários, 50 pedidos de amizade, 30 denúncias.
- IA: 3 programas por dia, 15 por mês.

---

## 4. Notificações que existem hoje

| Aviso | Quando | Abre |
|---|---|---|
| Fim do descanso | na sessão, com o app em segundo plano | a sessão |
| Fulana treinou 💪 | um amigo terminou um treino (1/dia por amigo) | tela de parabéns |
| Fulana te deu parabéns 🎉 | um amigo deu parabéns por um treino seu | o app (pop-up com confete) |
| Pedido de amizade, amizade aceita, comentário | comunidade | perfil ou publicação |
| Convite de treino, pedido para ir, confirmação | treinos marcados | o convite |
| Vitória no ranking / pódio da liga / nova semana | domingo 12h UTC | Conquistas ou ranking |
| Retrospectiva da semana pronta | domingo (IA) | a retrospectiva |
| Programa da IA pronto | depois do pedido | a revisão do programa |
| Premium aprovado | admin aprovou | o app |

No iPhone, o push só funciona com o app instalado na tela de início (iOS 16.4+), e a permissão é pedida só depois de um toque em "Ativar".

---

## 5. Métricas e operação

- **Uso:** DAU, WAU e MAU no admin, contando um registro por dia em que a pessoa abre o app. Bots não contam.
- **Custo da IA:** o admin mostra o mês, os últimos 30 dias, por tipo e por pessoa.
- **Erros:** Sentry na região UE, sem dados pessoais.
- **Analytics:** Vercel Analytics só nas páginas públicas, sem cookies.
- Ainda **não existe** funil de ativação nem retenção por coorte. É uma oportunidade.

---

## 6. Tecnologia, serviços e limites

- **App:** Next.js 14 (React, TypeScript), PWA com service worker e modo offline. Hospedado na **Vercel**; o deploy é automático a partir do repositório.
- **Banco:** Postgres no **Neon**, com Prisma.
  - **Limite importante do plano grátis: 5 GB de transferência por mês.** Em 30/11 o banco parou por esse limite.
  - Depois disso houve cortes (cache da biblioteca, do ranking e do seed).
  - No começo de dezembro, os dois projetos da conta somados projetavam cerca de 7 GB por mês. Falta medir só o FitnessClub e, se precisar, cortar mais (cache do feed e do perfil) ou passar para o plano pago.
- **Serviços:**
  - Inngest (tarefas agendadas: descanso, ranking, retrospectiva, bots, aviso de amigo);
  - Web Push (VAPID);
  - Vercel Blob (fotos);
  - Resend (e-mails);
  - Upstash (limites);
  - Sentry;
  - Google **Gemini** (IA; o modelo é configurável).
- **O que um app web não consegue** (só um app nativo consegue):
  - abrir o editor de Story do Instagram já com a imagem;
  - Apple Watch, Live Activities na tela bloqueada, widgets;
  - push confiável no iPhone sem o app instalado.
- **Futuro planejado:**
  - app **iOS nativo em Swift** (Apple Watch, Live Activities, widgets) e talvez **Android em Flutter**, daqui a alguns meses;
  - a versão web continua;
  - Neon e Vercel em plano pago quando for preciso.
  - O código novo já é escrito pensando nisso: regras em `src/lib`, validações reutilizáveis, dados em JSON simples e estado do treino no servidor.

---

## 7. Como o desenvolvimento funciona (regras para os pedidos)

- Quem programa é o **Claude Code**, no repositório `eedroo/FitnessClub`, na branch de desenvolvimento (a Vercel faz o deploy a partir dela).
- Cada entrega termina com **um commit**, com testes (Vitest), checagem de tipos e build passando. Não há testes Playwright.
- **Regras fixas:**
  - textos sempre nos 3 idiomas (pt-PT, pt-BR, en), escritos de forma nativa; o admin é só em pt-PT;
  - visual pelos tokens do design (claro e escuro);
  - mudanças cirúrgicas;
  - cada componente novo é registrado em `docs/COMPONENTS.md` e as decisões em `docs/DECISIONS.md`.
- **Segredos:** nunca no repositório nem no chat. As chaves ficam nas variáveis da Vercel e o Claude Code não deve pedir nenhuma.
- **Não mexer no MYGLOW.**
- O Claude Code costuma mostrar capturas de tela do resultado e listar o que testou. Peça isso quando a mudança for visual.

---

## 8. Pendências, riscos e ideias

### Pendências conhecidas
- **Termos e Política:** revisão jurídica antes de abrir além dos amigos.
- **Exercícios por traduzir:** os nomes já estão em pt-BR (o pt-PT usa-os enquanto não tem os seus). As instruções em pt-BR estão feitas nos 134 exercícios dos programas modelo e dos programas das pessoas. Faltam as restantes em pt-BR e, em pt-PT, os nomes e as instruções.
- **Imagens dos exercícios:** ainda apontam para o armazenamento do MYGLOW. Falta copiar para o Blob próprio antes de apagar o do MYGLOW.
- **Neon:** acompanhar a transferência mensal; decidir sobre o plano pago.
- **Bots:** decidir quando ocultar ou etiquetar, quando houver usuários reais suficientes.
- **Pagamentos:** não existem. O Premium é manual.
- **Domínio próprio:** a definir.
- **Pódios perdidos:** usar "Recuperar pódios" no admin (Notificações), uma vez.

### Ideias já levantadas (não feitas)
- Dar parabéns também pelo feed ou pelo perfil, não só pelo aviso.
- Ver o treino do amigo no perfil mesmo sem ele ter publicado. Hoje só aparece o que ele compartilha, o que é uma decisão de privacidade a tomar.
- Versão curta do vídeo de convite (15 s) e versões em pt-PT e en.
- Funil de ativação e retenção no admin.
- App nativo (ver seção 6).

### Últimas entregas (dezembro de 2026)
- 01/12: vitória no ranking (aviso, pop-up, medalha); aba Conquistas; retrospectiva abre primeiro no domingo.
- 01–02/12: foto como fundo do slide; "Terminar" no fim da sessão; Story do Instagram; dia de treino com o dia da semana e os exercícios.
- 04/12: calendário do mais antigo para o atual; o comentário leva à caixa com destaque; dias futuros sem link; destaque mais fino.
- 06/12: **correção do ranking** (fechava a semana errada) e recuperação dos pódios; peso com média móvel de 7 dias.
- 09/12: **parabéns entre amigos** com confete e +5 XP; "Bora também?" só para quem não treinou.
- 11/12: admin "Quem treinou" com botão de parabéns.
- Também foram feitos um vídeo vertical de convite (40 s, pt-BR) e um guia em PDF de boas-vindas.

---

## 9. Modelo de pedido para o Claude Code

Copie, preencha e cole no chat do Claude Code:

```
Contexto: FitnessClub (repositório eedroo/FitnessClub). Segue o CLAUDE.md e o docs/DECISIONS.md.

O que quero: <descrição em 1–3 frases, do ponto de vista de quem usa>

Por quê: <o problema ou objetivo>

Como deve funcionar:
- <comportamento 1>
- <comportamento 2>
- <casos especiais: sem internet, sem amigos, sem consentimento, etc.>

Textos: <frases principais; o Claude Code escreve as versões pt-PT, pt-BR e en>

Fora do escopo: <o que NÃO fazer agora>

Pronto quando:
- <critério verificável 1>
- <critério verificável 2>
- testes, tipos e build passando, commit e push; mostre capturas de tela no iPhone
```

Dicas para bons pedidos:
- Um assunto por pedido. Vários ajustes pequenos podem ir juntos numa lista.
- Descreva o comportamento, não a implementação.
- Diga se é grátis ou Premium e se precisa de notificação.
- Para bugs: o que fez, o que esperava, o que aconteceu, e um print.

# Ecrãs e navegação

## Tab bar

| | 1 | 2 | 3 | 4 | 5 | Abre em |
|---|---|---|---|---|---|---|
| Atleta | Feed | Treinos | **Hoje** | Sessões | Eu | Hoje |
| Coach | Alunos | Programas | **Hoje** | Mensagens | Eu | Hoje |

## Hoje do atleta

Vive em `/`. A lista de programas passa para `/programs`.

Substitui a página Dia e passa a ser a página inicial.

- **Antes do treino:** frase com o treino do dia, cartão com "Começar treino", semana e recuperação.
- **Depois do treino:** séries, volume, repetições e tempo, por esta ordem e comparados com a última vez; conquistas do dia; lista de exercícios comparada; "Partilhar o dia" e o próximo treino.
- **Por baixo, nos dois casos:** o calendário, as métricas e as atividades que já existem no Dia.

O treino do dia é o seguinte ao último feito, pela ordem do programa. A lógica já existe do lado do coach (`nextWorkouts`) e tem de ser a mesma, para os dois verem o mesmo treino. Os restantes casos estão no componente TodayHero.

## Sessão guiada

1. Um exercício por ecrã: foto, nome e medalha, e a sugestão em destaque.
2. A série atual em grande, já preenchida. Só a série que subiu leva a seta.
3. A meio, um painel com duas faces: descanso e comparação. Desliza-se com o dedo, no mesmo espaço.
4. "Guardar série" arranca o descanso no painel. Não há página separada de descanso.
5. "Ver tudo" abre a lista completa, para mudar a ordem quando a máquina está ocupada.

## Lado do coach

Separadores: Alunos, Programas, **Hoje**, Mensagens, Eu.

- **Por tratar** pede uma ação e só sai quando fica feito. **Avisos** contam o que aconteceu. Nunca se misturam.
- A **ficha** tem quatro partes: Resumo, Treinos, Corpo e Registos.
- O comentário a um treino e as respostas vivem na **conversa do treino**, igual para o coach e para o aluno.
- **Programas** tem três partes: Dos alunos, Modelos e Formulários. O prazo de revisão escolhe-se ao enviar.
- **Mensagens** junta Conversas e Dúvidas.

## Feed

Três vistas no mesmo separador: **Todos**, **Amigos** e **Comunidade**.

- O cartão do ranking da semana fica no topo de Todos e Amigos, seguido das publicações.
- A Comunidade junta ranking, amigos, treinos marcados e grupos. Não é uma página nova na tab bar.
- O topo tem só avisos e nova publicação.
- Quem publica escolhe um de cinco estilos: Clássico, Rodapé, Número, Vidro ou Separado. O Story sai com o mesmo; em Separado, usa o Clássico. O admin conta quais são os mais usados, para depois ficar um.

## Comunidade

Ranking, amigos, treinos marcados e grupos abrem a partir da vista Comunidade, e o voltar leva lá.

- Em todas, o que espera uma resposta vem primeiro e responde-se ali mesmo.
- "+" cria. O menu "…" junta editar, cancelar, tirar e sair.
- As regras do ranking não mudam. Os três primeiros aparecem em pódio.

## Perfis

Eu, perfil público e perfil do coach usam o mesmo modelo.

| | Secções |
|---|---|
| Eu | Evolução (privada), Conquistas, Publicações |
| Outra pessoa | Publicações, Conquistas |
| Coach | Sobre, Publicações, Equipa, Conquistas |

O coach tem um só perfil. O Sobre é visto por todos; a Equipa, só por ele e pelos alunos ativos. Os pedidos do coach aparecem no Hoje do atleta (CoachTasks).

## Treinos e Sessões

- **Treinos** gere programas: o atual em primeiro, com o próximo treino marcado. Para treinar, há o Hoje.
- **Sessões** é o histórico, por mês, com o total de cada mês.
- A sessão aberta usa os mesmos blocos do Hoje depois do treino.

## Exercícios e criar programa

- **Exercícios** abre em Treinos. A mesma lista serve para consultar e para escolher: pesquisa, filtros em folhas e "Feitos há pouco" antes de todos.
- Um **exercício** tem três partes: Séries, Evolução e Recordes. "Como se faz" vem antes delas, fechado; "Perguntar ao coach" fecha a página. O que é raro (mover ou dobrar o histórico) vive no menu "…".
- **Novo programa** abre uma folha: do zero ou de um modelo. Só aparece o que a pessoa pode usar.
- Só o coach cria programas com IA. Os desenhos da IA para o atleta estão guardados e não são para fazer agora.

## Preparar um programa com IA (coach)

- Uma só página, com as respostas já sugeridas a partir da anamnese. O coach muda o que quiser, em folhas, e gera.
- Cada sugestão diz porquê. O que o coach mudou fica marcado.

## Atividades e conquistas

- **Registar atividade** começa pelo tipo, com as feitas há pouco primeiro. Depois, tudo numa página, com a duração em grande.
- A atividade aberta mostra os números comparados com a última do mesmo tipo. Editar está no menu "…".
- **Conquistas** tem o nível em cima e três partes: Emblemas, Força e Ranking. Os números dizem sempre o que falta.
- Um emblema novo aparece em ecrã inteiro, uma vez, nunca a meio de um treino.

## Definições

- Uma lista curta, com o valor atual à vista. Cada linha abre a sua página.
- Interruptores e escolhas guardam-se logo. Só o que se escreve tem "Guardar".
- Todos os avisos estão em Notificações e tudo o que os outros veem está em Privacidade.

## Administração

- Só em pt-PT e só para o admin. Cinco separadores: Início, Pessoas, Coaches, Avisos e Mais.
- O Início começa pelo que está por tratar. Depois, os números da semana, comparados.
- O que muda a app para toda a gente, ou não se pode desfazer, pede confirmação e fica no histórico.
- O admin nunca vê peso, treinos em detalhe nem mensagens. Exceção: o conteúdo denunciado.

## Por desenhar

Entrada na app (entrar, criar conta, recuperar, boas-vindas, convites, sem ligação), peso, retrospetiva, perfil de treino, editar perfil, avisos, plano e relatórios do coach, anamnese e responder a formulários.

# Ecrãs e navegação

## Tab bar

| | 1 | 2 | 3 | 4 | 5 | Abre em |
|---|---|---|---|---|---|---|
| Atleta | Feed | Treinos | **Hoje** | Sessões | Eu | Hoje |
| Coach | **Hoje** | Alunos | Programas | Mensagens | Eu | Hoje |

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

## Por desenhar

Do atleta: páginas de ranking, amigos, treinos marcados, grupos, exercícios e criação de programas.

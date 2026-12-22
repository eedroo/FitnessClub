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
3. "Guardar série" arranca o descanso.
4. O descanso mostra a comparação completa e o que vem a seguir, e avança sozinho.
5. "Ver tudo" abre a lista completa, para mudar a ordem quando a máquina está ocupada.

## Hoje do coach

Quem treina hoje, quem precisa de atenção e os rascunhos da IA por aprovar.

## Por desenhar

Feed, Treinos, Sessões e Eu do atleta. Alunos, Programas, Mensagens e Eu do coach.

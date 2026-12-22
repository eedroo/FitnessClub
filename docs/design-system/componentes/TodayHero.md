# TodayHero

O cartão que responde a "o que treino hoje?".

O consumidor dá o treino do dia, o número de exercícios, a duração estimada e a sugestão de carga do exercício principal. Só a duração leva "cerca de".

| Situação | Conteúdo |
|---|---|
| Há treino hoje | Treino e "Começar treino" |
| Treino a meio | "Continuar treino" e as séries feitas |
| Já treinou | DayComparison, partilha e próximo treino |
| Descanso | Recovery e próximo treino, com "Treinar na mesma" |
| Sem dias definidos | Próximo da rotação e "Escolher os meus dias" |
| Sem programa | EmptyState |

O treino do dia vem da rotação do programa: o seguinte ao último feito (`nextWorkouts` em `src/lib/coach/week-plan.ts`), igual para o aluno e para o coach.

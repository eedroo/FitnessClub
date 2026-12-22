O FitnessClub ajuda a treinar com constância: regista cada série, mostra a evolução e junta amigos e coach a quem treina. A marca é um app nativo de iPhone, em vidro e azul-aço, com um toque editorial. O nome é provisório, só para a beta.

## Princípios

Quando dois entram em conflito, vale o primeiro.

1. **O treino primeiro.** A pessoa usa uma mão e está cansada. Números e alvos grandes, nada que distraia.
2. **Uma resposta por ecrã.** Hoje responde a "o que treino?". A sessão responde a "o que faço agora?".
3. **Calma por defeito.** Prata e azul-aço são o normal. A iridescência aparece só nas conquistas.
4. **Os números são os heróis.** Cada número vem comparado com a última vez.
5. **Nativo de iPhone.** Tab bar, folhas e gestos do iOS. O lado editorial está nos títulos e no espaço, não em padrões novos.
6. **Justo para qualquer corpo.** Nada compara aparência ou carga entre pessoas.

## Cor

O tema escuro é o principal. O claro existe e cumpre o contraste, mas ainda não foi trabalhado em detalhe.

- **Fundo:** `system-bg`. Nos ecrãs principais, o brilho `glow-1` → `glow-2` → `system-bg` desce do topo.
- **Botão principal:** `accent` com `on-accent`. Um por ecrã.
- **Azul vivo:** `highlight` só em progresso, seleção, gráficos e subidas. Nunca no botão principal nem em áreas grandes.
- **Azul-aço:** `steel-900` a `steel-300` para campanhas, fundos e formas.
- **Informação:** `info`, em cinza.
- **Recuperação:** `recovery-just`, `recovery-mid` e `recovery-rested`, sempre com as horas escritas.
- **Avisos:** `warning` só para o coach. `danger` só para erros de sistema e para apagar. Um treino em falta nunca é erro.
- **Metais:** `tier-*` só em medalhas e ligas.
- **Uma cor por métrica deixou de existir.** Os números são todos `text-primary`.

## Tipografia

- **Instrument Sans** nos títulos e números grandes: `display`, `title-1`, `title-2`, `number-xl`, `number-l`, `number-m`. Peso 500, letras juntas.
- **Fonte do sistema** em tudo o resto: `headline`, `body`, `subhead`, `footnote`, `caption`. No iPhone é a SF Pro.
- Uma frase `display` por ecrã, duas linhas no máximo.
- Números que mudam usam algarismos tabulares (`mg-num`).
- A unidade é menor e mais leve do que o número (`mg-unit`): 100 kg, 3 × 8, 52 min.
- Os tamanhos estão em `rem` e acompanham o tamanho de letra escolhido pela pessoa.

## Materiais e forma

- **Vidro** (`mg-glass`): só no que flutua. Tab bar, cartão principal do Hoje, descanso e cartões sobre foto. É fumado, para o texto se ler por cima do brilho.
- **Sólido** (`mg-card`): listas, métricas e texto. Sem sombra nem contorno.
- Nunca vidro sobre vidro. Com "Reduzir transparência", o vidro passa a `system-elevated`.
- **Raios:** `radius-pill` nos botões e chips, `radius-md` nos campos, `radius-lg` nos cartões, `radius-xl` no cartão principal e nas folhas.
- **Espaço:** múltiplos de 4. Margem de ecrã `space-4` no telemóvel e `space-6` no computador.
- **Toque:** mínimo `control-height`. Na sessão, `set-control`.
- **Foco:** anel de 3 px em `focus`, afastado 2 px.

## Ícones e emblemas

- Ícones de linha **Lucide**, traço 1,75, 22 px, já usados na app (`lucide-react`). Sem emoji a fazer de ícone.
- Emblemas em hexágono de cristal iridescente. O número é texto da app, nunca parte da imagem.
- As imagens atuais são provisórias: têm resíduos do recorte de fundo.
- O logótipo atual, o haltere em `public/icons/icon-source.svg`, também é provisório. Não cries variações dele.

## Fotografia

- **Campanhas:** pessoas reais, luz fria e contrastada, tons de `steel`, movimento arrastado.
- **Comunidade:** luz natural, grupos e duplas a treinar.
- Corpos, idades e níveis variados.
- A marca nunca publica "antes e depois" nem comenta corpos. A comparação de fotos é uma ferramenta privada, que só a própria pessoa partilha.

## Movimento

- Transições entre 150 e 300 ms, com mola suave. Nada atrasa o registo de uma série.
- A festa cresce com a conquista: visto na série, brilho curto no recorde, janela no emblema novo, confete na vitória da liga e nos parabéns de amigos.
- Com "Reduzir movimento", tudo passa a aparecer sem animação.

## Para quem implementa

- As classes `mg-*` e os nomes `system-bg`, `accent`, `highlight`, `text-primary`, `space-*` e `radius-*` vêm do repositório `eedroo/FitnessClub`. Muda os valores em `src/styles/tokens.css` e acrescenta os que faltam.
- `componentes.css` tem o CSS dos componentes. As pré-visualizações são HTML simples, não os componentes React.
- Não foram trazidos do código: os tokens herdados `gold-*`, as cores `metric-*` e `act-*`, e as orbes `orb-*`.

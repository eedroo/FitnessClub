# FitnessClub — Mapa de componentes

Fonte de verdade da UI. Todo o componente listado aqui tem:

- **TSX** em `src/components/<grupo>/<Nome>.tsx`
- **CSS** em `src/styles/components/<ficheiro>.css`, importado por `src/styles/index.css`
- **Classes** com prefixo `mg-` e convenção BEM (`bloco`, `bloco__elemento`, `bloco--modificador`) — o prefixo veio do MYGLOW e mantém-se
- Apenas `var(--…)` de `src/styles/tokens.css` — nunca cores, raios, sombras ou espaçamentos literais
- Nenhum texto visível próprio: o texto chega por props ou por `useTranslations`, vindo de `messages/*.json`

**Inline style** só é permitido para um ajuste pontual numa instância de um componente reutilizado. Nunca Tailwind.

## Linguagem visual (design system 2026-12, fase 1)

Referência completa em `docs/design-system/` (README, `valores.css`, `componentes.css`, ecrãs e voz). Os valores vivem em `src/styles/tokens.css`; o CSS de referência adapta-se, não se importa.

- **Cor.** Fundo `--system-bg` com brilho azul-aço fixo no topo (`AmbientBackground` → `.mg-glow`, `--glow-1/2`). Cartões e listas em `--surface`; dentro de um cartão, `--surface-2`. Botão principal prata/grafite (`--accent` com `--on-accent`), nunca azul, um por ecrã. Azul vivo (`--highlight`) só em progresso, seleção, linhas e barras de gráficos, dias treinados e subidas. Descidas e «igual» em cinza; um treino em falta nunca fica a vermelho (o vermelho `--danger` é só para erros e ações destrutivas; avisos ao coach em `--warning`).
- **Materiais.** Dois: sólido (cartões, listas, folhas, campos — sem desfoque, brilho, contorno nem sombra) e vidro (`--glass-float` + desfoque, só no que flutua: tab bar em cápsula, barras de topo, rodapé do seletor). Com «Reduzir transparência», o vidro passa a `--system-elevated`.
- **Tipografia.** Instrument Sans (`--font-display`, `next/font/local`, 400–700) só em títulos e números grandes, peso 500 (`--weight-display`) e espaçamento negativo; o resto na fonte do sistema (`--font-ui`). Números que mudam com algarismos tabulares (`.mg-num`); a unidade mais pequena e leve (`.mg-unit`).
- **Forma.** Botões, segmentados, tab bar e etiquetas em cápsula; cartões `--radius-lg` (20 px); campos `--radius-md` com contorno `--border-control` (obrigatório no escuro); folhas `--radius-xl` (28 px).
- **Números.** Todos em `--text-primary`; rótulos em `--text-muted`; não há uma cor por métrica (os tokens `--metric-*` e `--act-*` ficam como atalhos para `--highlight`, usados só em gráficos).
- **Foco.** Contorno de 3 px em `--focus` com 2 px de folga.
- **Nomes antigos** (`--system-bg-2/3`, `--glass-bg*`, `--bar-bg`, `--gold-*`, `--body-accent*`, `--pr-gold`, `--premium-gold`, `--text-on-danger`, `--font-rounded`) continuam como atalhos para os novos.

Os componentes vieram do MYGLOW (commit `73f7028`); as etiquetas `F…` indicam a fase do MYGLOW em que nasceram.

---

## Primitivos (`src/components/ui/`)

### GlassCard — F1
- **TSX:** `GlassCard.tsx` (Server) · **CSS:** `card.css`
- **Classes:** `mg-card`, `mg-card__header`, `mg-card__title`, `mg-card__body`
- Secção agrupada do iOS: fundo `--system-bg-2`, cantos de 12 pt, sem contorno nem sombra
- **Variantes:** `mg-card--accent` e `mg-card--flat` (iguais ao base, mantidas por compatibilidade), `mg-card--interactive` (escurece ao tocar)
- **Props:** `as?: 'section' | 'div' | 'article'`, `variant?: 'accent' | 'flat' | 'interactive' | Array<…>`, `title?: ReactNode`, `header?: ReactNode`, `className?`, `children`
- Fallback `@supports not (backdrop-filter: blur(1px))` → `var(--glass-bg-strong)`

### MagicIcon — F1
- **TSX:** `MagicIcon.tsx` (Server, sem estado) · **CSS:** `magic-icon.css`
- **Classes:** `mg-magic-icon`, `mg-magic-icon--sm | --md | --lg | --xl` (24 / 40 / 56 / 120 px), `mg-magic-icon--placeholder`, `mg-magic-icon--glyph`, `mg-magic-icon__img`, `mg-magic-icon__svg`
- **Props:** `name: MagicIconName`, `size?: 'sm' | 'md' | 'lg' | 'xl'`, `decorative?: boolean`, `label?: string` (obrigatório se `decorative = false`), `className?`
- `ready: true` → `next/image` com `/icons/magic/<name>.png`; glifos prontos usam `mask-image` para herdar a cor
- `ready: false` → fallback lucide no acento
- Registo em `src/lib/icons.ts`, tabela em `docs/ICONS.md`. **Nenhum componente usa lucide directamente para ícones mágicos.**

### Button — F1
- **TSX:** `Button.tsx` (Server-compatible; sem estado) · **CSS:** `button.css`
- **Classes:** `mg-btn`, `mg-btn--primary` (preenchido no acento, 50 pt), `mg-btn--ghost` (tingido, cápsula de 34 pt; com `--block`, 50 pt), `mg-btn--subtle` (só texto no acento), `mg-btn--block`, `mg-btn--loading`, `mg-btn__spinner`, `mg-btn__label`; carregar baixa a opacidade como no UIKit
- **Props:** `variant?: 'primary' | 'ghost' | 'subtle' | 'danger'`, `block?: boolean`, `loading?: boolean`, `loadingLabel?: string` + atributos nativos de `<button>`
- **F9:** `mg-btn--danger` (vermelho, para acções destrutivas: apagar conta)

### Field — F1
- **TSX:** `Field.tsx` (Server) · **CSS:** `field.css`
- **Classes:** `mg-field`, `mg-field__label`, `mg-field__hint`, `mg-field__error`, `mg-field--inline`
- **Props:** `id: string`, `label: string`, `hint?: string`, `error?: string`, `children` (o controlo; recebe `aria-describedby` via props do chamador)

### TextInput — F1
- **TSX:** `TextInput.tsx` (Server-compatible) · **CSS:** `input.css`
- **Classes:** `mg-input`, `mg-input--error`; `mg-select` para `<select>` nativo
- **Props:** atributos nativos de `<input>` + `invalid?: boolean`

### SegmentedControl — F1
- **TSX:** `SegmentedControl.tsx` (`'use client'`) · **CSS:** `segmented.css`
- **Classes:** `mg-segmented`, `mg-segmented__option`, `mg-segmented__option--active`, `mg-segmented__input`
- `radiogroup` com inputs `radio` nativos (teclado ← → grátis)
- **Props:** `name`, `legend`, `options: { value, label }[]`, `value`, `onChange?`, `defaultValue?`
- Usado em tema e língua (3 opções cada)

### CheckChip — F2 (showcase F1)
- **TSX:** `CheckChip.tsx` (`'use client'`) · **CSS:** `check-chip.css`
- **Classes:** `mg-check-chip`, `mg-check-chip__input`, `mg-check-chip__icon`, `mg-check-chip__label`, `mg-check-chip__box`, `mg-check-chip__thumb`, `mg-check-chip--checked`
- Linha com interruptor do iOS (ícone num quadrado de cor, texto e switch de 51 × 31 pt, verde quando ligado); por baixo, checkbox nativa com `role="switch"`
- **Props:** `icon: MagicIconName`, `label`, `checked`, `onCheckedChange`

### Toast — F1
- **TSX:** `Toast.tsx` (`'use client'`) · **CSS:** `toast.css`
- **Classes:** `mg-toast`, `mg-toast--success`, `mg-toast--error`, `mg-toast__message`, `mg-toast__close`
- `role="status"` (success) / `role="alert"` (error); fecha automaticamente após 5 s
- **Props:** `variant: 'success' | 'error'`, `message`, `closeLabel`, `onClose?`

---

## Shell (`src/components/shell/`, CSS em `shell.css`)

### AmbientBackground — F1
- **TSX:** `AmbientBackground.tsx` (Server)
- **Classes:** `mg-ambient`, `mg-glow`
- Brilho azul-aço fixo que desce do topo até `--system-bg` (`--glow-1`, `--glow-2`), sem animação (as orbes saíram no design system 2026-12). Em todos os layouts e na página de entrada
- `aria-hidden`, `position: fixed`, atrás de tudo

### PageHeader — F1
- **TSX:** `PageHeader.tsx` (Server) · **Classes:** `mg-page-header`, `mg-page-header__eyebrow`, `mg-page-header__title`, `mg-page-header__subtitle`
- Título em Cormorant + subtítulo. **Props:** `title`, `subtitle?`, `eyebrow?`

### Layouts auxiliares (classes em `shell.css`)
- `mg-auth`, `__brand`, `__wordmark`, `__title`, `__tagline`, `__card`, `__card--wide`, `__footer` — layout central de login, registo e boas-vindas
- `mg-form-actions` — linha de botões Voltar / Seguinte
- `mg-dl` — lista de definição (dados da conta)

---

---

## Formulários (`src/components/forms/`, todos `'use client'`)

Compõem primitivos; não têm CSS próprio além de `field.css` (`mg-form-error`, `mg-checkbox`).

| Componente | Usa | Acção |
|---|---|---|
| `LoginForm` | `Field`, `TextInput`, `Button` | `login` (useFormState); F9: link "Esqueceste-te da palavra-passe?" |
| `RegisterForm` | `Field`, `TextInput`, `SegmentedControl`, `Button` | `register` (useFormState); caixas obrigatórias Termos + Política (links) e consentimento dos dados de saúde — peso e meta (`mg-checkbox--top`); sem convites do beta |
| `SettingsForm` | `Field`, `TextInput`, `SegmentedControl`, `Toast`, `Button` | `saveSettings` → `setTheme` → `update({})` → `router.refresh()`; F6: pronomes (Ela / Ele / Neutro); F9: `part` — `profile` (nome, pronomes) ou `preferences` (língua, tema, fuso, sono, hemisfério), cada um grava só os seus campos; a nota de privacidade das leituras passou para a secção Privacidade |

---

## Providers (`src/components/providers/`)

| Componente | Tipo | Função |
|---|---|---|
| `ThemeProvider` | client | `next-themes` com `attribute="data-theme"`, `defaultTheme="light"`, `enableSystem` |
| `ThemeSync` | client | ao montar, aplica o `theme` da sessão se for diferente do actual |
| `ServiceWorkerRegister` | client | regista `/sw.js` apenas em produção |
| `OfflineBanner` | client | aviso «sem rede» no topo da app (`mg-banner--offline`) e pede ao service worker para guardar as páginas abertas pela navegação interna |
| `PendingSync` | client | em toda a app: ao abrir e quando a rede volta, envia as séries e o fim de treinos feitos sem rede (`syncSession`) |
| `ClearPrivateCache` | client | no login, registo e despedida: apaga as páginas guardadas para uso sem rede (menos `/offline`) |
| `AuthSessionProvider` | client | `SessionProvider` do Auth.js — dá `useSession().update()` aos formulários |

---

## Compostos por feature

### Notificações — F7 (`src/components/notifications/`)

Lembretes push (`web-push`) + caixa de avisos na app (funciona sem push). A permissão só é pedida depois de tocar em "Activar".

| Componente | Tipo | CSS | Classes | Conteúdo |
|---|---|---|---|---|
| `NotificationsPromptCard` | client | `notify-prompt.css` | `mg-notify-prompt`, `__icon`, `__body`, `__title`, `__text`, `__actions`, `__status` | nas boas-vindas e nas definições: "Queres um aviso quando o descanso acaba?" → "Activar" (`subscribePush`) / "Agora não" (cookie 14 dias); some se o dispositivo já estiver subscrito; iPhone fora da app instalada → `InstallGuide` |
| `InstallGuide` | client | `install.css` | `mg-install`, `__intro`, `__steps`, `__step`, `__num` | iPhone/iPad: Partilhar → "Adicionar ao ecrã principal" → abrir pelo ícone (ícones de linha lucide) + "No iPhone, os lembretes só funcionam com a app instalada." |
| `NotificationsNudge` | client | `notify-prompt.css` | `mg-notify-nudge`, `__status` (+ `mg-body-sheet`) | pedido para ativar as notificações: folha ao abrir o app para quem não as tem ativas neste dispositivo («Agora não» → cookie `mg-notify-nudge`, 7 dias; bloqueadas no navegador → não insiste; iPhone fora do app → `InstallGuide`); `step` = passo do arranque com coach depois de instalar (salta se já ativas ou sem suporte) |
| `CoachCommentSheet` | client | `coach-comment-sheet.css` | `mg-comment-sheet`, `--half`, `--left`, `__head`, `__who`, `__title`, `__date`, `__close`, `__text`, `__status` (+ `mg-body-sheet`, `mg-thread-composer__row`) | R34, folha a meia altura desde R55: quando o coach comenta um treino (um de cada vez, o mais antigo primeiro). Avatar, «{coach} comentou o teu treino», treino e dia, exercício ligado com as séries, o comentário, resposta ali mesmo (vai para o chat e para a conversa), «Ver o treino e a conversa». Fechar (✕ ou Escape) deixa-o visto; abrir a conversa também, e a folha já não aparece |
| `CoachReportWriter` | client | `coach-week.css` | `mg-report-writer` | R34: o coach escreve e envia ele mesmo o relatório da semana ou do mês (no semanal, opcionalmente pergunta os dias da próxima semana); com `fromAi`, revê e envia o rascunho do mês da IA |
| `InstallButton` | client | `install-btn.css` | `mg-install-btn` | Android/desktop: guarda `beforeinstallprompt` e mostra "Instalar FitnessClub"; escondido em standalone ou sem o evento |

### Conta, email e privacidade — F9 (`src/components/account/`, `settings/`, `legal/`)

Rotas novas: `(auth)/forgot-password`, `reset-password`, `verify-email`, `confirm-email-change` (abertas com ou sem sessão); `(public)/privacy`, `terms`, `goodbye` (sem login). Textos em `account`, `legal`, `settings` e `emails`.

| Componente | Tipo | CSS | Classes | Conteúdo |
|---|---|---|---|---|
| `VerifyEmailBanner` | server | `banner.css` | `mg-banner`, `--info`, `__icon`, `__text`, `__actions`, `__close` | no topo da app enquanto o email não está confirmado (escondido 3 dias ao fechar, cookie `mg_verify_banner`): "Confirma o teu email para poderes recuperar a conta." + `ResendVerificationButton` + fechar (`BannerDismiss`) |
| `BannerDismiss` | client | `banner.css` | `mg-banner__close` | grava o cookie e esconde o banner |
| `ResendVerificationButton` | client | `banner.css` | `mg-banner__status` | "Reenviar email" → `resendVerification`; mostra "Enviámos um novo email." ou o erro |
| `ForgotPasswordForm` | client | `auth-form.css` | `mg-auth-form`, `__intro`, `__sent`, `__links` | `/forgot-password`; depois de enviar mostra sempre "Se existir uma conta com este email, enviámos um link." |
| `ResetPasswordForm` | client | `auth-form.css` | `mg-auth-form`, `__links` | `/reset-password?token=`: nova palavra-passe; token inválido/expirado → mensagem + link para pedir novo; sucesso → link para entrar |
| `VerifyEmailResult` | server | `auth-result.css` | `mg-auth-result`, `--ok`, `--error`, `__icon`, `__title`, `__text`, `__actions` | `/verify-email?token=` → consome o token e mostra sucesso ou erro |
| `ConfirmEmailChangeResult` | server | `auth-result.css` | `mg-auth-result`, … | `/confirm-email-change?token=` → aplica o email novo; pede para entrar de novo |
| `SettingsNav` | client | `settings-nav.css` | `mg-settings-nav`, `__list`, `__item`, `--active` | índice das secções das definições (âncoras); no desktop fica fixo ao lado; secção visível marcada (IntersectionObserver) |
| `TrainingPrefsForm` | client | `form.css` (reutiliza) | `mg-form`, `__row`, `__status` | Definições → Treino (só com `pro`): descanso por defeito (60 · 90 · 120 · 180 s, `SegmentedControl`), aviso de fim de descanso e ecrã aceso (`CheckChip`) → `updateFitnessPrefs` |
| Página `/settings` | server | `settings-nav.css` | `mg-settings__back` | link de volta aos treinos (ou ao cadeado) por cima do título |
| `ChangeEmailForm` | client | `form.css` | `mg-form`, `__row`, `__status`, `--error` | email novo + palavra-passe actual → `requestEmailChange` ("Enviámos um link para o email novo.") |
| `ChangePasswordForm` | client | `form.css` | `mg-form`, … | palavra-passe actual + nova → `changePassword` (outros dispositivos saem; este continua) |
| `WellbeingConsentCard` | client | `form.css` | `mg-form`, `__status` | privacidade: data do consentimento; "Retirar" (aviso + opção de apagar as pesagens e a meta) ou "Dar consentimento" |
| `DeleteAccountDialog` | client | `danger.css` | `mg-danger`, `__text`, `__list`, `__confirm`, `__actions` | zona de perigo: explica o que é apagado (tudo, sem recuperação), sugere exportar antes; `<dialog>` com palavra-passe + escrever "APAGAR"/"DELETE"; botão `mg-btn--danger` |
| `PolicyUpdateDialog` | client | `policy-dialog.css` | `mg-policy-dialog`, `__title`, `__text`, `__links`, `__consent`, `__actions` | bloqueante no layout `(app)` quando a versão dos Termos/Política mudou (ou nunca foi aceite): resumo + links + "Aceitar"; sem consentimento dos dados de saúde mostra também a caixa (opcional) |
| `LegalPage` | server | `legal.css` | `mg-legal`, `__meta`, `__draft`, `__body` | `/privacy` e `/terms`: `content/legal/<doc>/<locale>.md` com o parser mínimo (títulos `##`, listas, links, citações); Cormorant nos títulos, Jost no corpo, largura máxima 68ch; versão e data no topo |
| `AuthResult` | server | `auth-result.css` | `mg-auth-result`, … | bloco comum (ícone, título, texto, acções) de `VerifyEmailResult` e `ConfirmEmailChangeResult` |
| Layouts | server | `legal.css`, `settings-nav.css` | `mg-public`, `__header`, `__brand` · `mg-settings`, `__sections`, `__section` | grupo `(public)` (marca + "Voltar", sem login) · grelha das definições (índice + secções; 2 colunas a partir de 1024 px) |
| `GoodbyePage` (página) | server | `goodbye.css` | `mg-goodbye`, `__icon`, `__title`, `__text` | `/goodbye`: "A tua conta foi apagada. Obrigada por teres feito parte." + link para a página inicial |

### Administração — F12 (`src/components/admin/`, grupo `(admin)`, rotas `/admin/*`)

Só para os emails em `ADMIN_EMAILS` (`requireAdmin()` em `lib/admin.ts`; os outros recebem 404, sem indexação). Texto em PT-PT directamente nos componentes (área interna). Nunca mostra treinos, séries nem peso de ninguém. Dados em `lib/metrics/server.ts`; acções em `actions/admin.ts` (todas com `requireAdmin()` e Zod).

| Componente | Tipo | CSS | Classes | Conteúdo |
|---|---|---|---|---|
| `AdminNav` | client | `admin.css` | `mg-admin-nav`, `__link`, `--active` | Métricas · Utilizadores · Funcionalidades · voltar ao app |
| `MetricCard` | server | `admin.css` | `mg-stat`, `__value`, `__label`, `__hint` | número em destaque + rótulo (+ nota opcional); em grelha `mg-admin__tiles` |
| `AdminTable` | server | `admin.css` | `mg-admin-table`, `__num` | tabela simples com cabeçalho; colunas numéricas à direita (`tabular-nums`) |
| `ActivityBars` | server | `admin.css` | `mg-admin-bars`, `__bar`, `__fill`, `__label` | activos por dia nos últimos 30 dias, barras em CSS (altura relativa ao máximo; valor no `title` e numa tabela escondida) |
| `UserTable` | server | `admin.css` | `mg-admin-table` | email, nome, criado, última actividade, plano (origem, fim), boas-vindas; link para a ficha |
| `UserPlanForm` | client | `admin.css` | `mg-admin-form` | plano FREE/PREMIUM, origem MANUAL/GIFT, data de fim opcional → `setUserPlan` |
| `AdminDeleteUser` | client | `admin.css` | `mg-admin-form` | «Apagar conta» na página do utilizador: escrever o email para confirmar → `adminDeleteUser` (mesma remoção de `removeUserAccount`); nunca a conta do próprio admin nem bots |
| `AdminCoachSignupLinks` | client | `admin.css` | `mg-admin-form`, `mg-admin-row` | Admin › Coaches › «Convidar coach»: criar um link por pessoa, com o nome (aparece na página do convite, R67) e uma nota interna (copiado logo), lista com o estado (por usar, usado por quem, revogado), «Copiar link» e «Revogar» → `createCoachSignupLink`, `revokeCoachSignupLink` |
| `FeatureOverrideRow` | client | `admin.css` | `mg-admin-row` | por funcionalidade: seguir regra · forçar ligado · forçar desligado → `setFeatureOverride` |
| `FeatureRolloutRow` | client | `admin.css` | `mg-admin-row` | interruptor de uma funcionalidade: HIDDEN · PREMIUM · ALL, nº de excepções → `setFeatureRollout`; `premiumLabel="Beta"` no módulo coach |
| `Link` (`ui/Link.tsx`) | servidor/cliente | — | — | `next/link` com `prefetch` desligado por omissão; é o único sítio que importa `next/link` (regra do ESLint) |
| `DoubleLoadHistory` | client | `form` (classes existentes) | `mg-form`, `mg-form__status` | página do exercício (dois halteres, com histórico): «Dobrar os registros antigos» uma vez → `doubleDumbbellHistory`; depois só o aviso |
| `CoachSwapRequests` | client | `coach-brief.css` | `mg-swaps`, `__item`, `__change`, `__meta`, `__actions` | ficha do aluno: pedidos de troca de exercício pendentes com Aprovar / Recusar → `decideExerciseSwap` |
| `AppBackButton` | client | `admin.css` | `mg-admin-form` | Admin › Notificações: aviso geral «o app voltou» por push a todos com notificações (confirma antes; não repete dentro de 12 h) → `sendAppBackAnnouncement` |
| `AdminConfigForm` | client | `admin.css` | `mg-admin-config__group`, `__title`, `__row`, `__label`, `__hint`, `__value`, `__input`, `__unit`, `__check` | configuração do app em formulário por grupos (números com unidade e interruptores, com o valor por omissão ao lado; campos em `lib/config/fields.ts`) → `saveAppConfig` (guarda só o que muda) |

### Premium — F12 (`src/components/premium/`)

Plano lido do servidor por pedido (`getEntitlements`, `cache()` do React; nunca no JWT). A verificação que conta é sempre no servidor (`requireFeature`); o hook só decide o que mostrar. Sem pagamentos nem preços.

| Componente | Tipo | CSS | Classes | Conteúdo |
|---|---|---|---|---|
| `EntitlementsProvider` | client | — | — | no layout `(app)`; `useEntitlements()` → `{ plan, can('pro') }` |
| `PremiumBadge` | server | `premium-badge.css` | `mg-premium-badge` | cápsula pequena preenchida "Premium", nas definições (Perfil), só para quem é premium |
| `PremiumLock` | client | `premium-lock.css` | `mg-premium-lock`, `__icon`, `__title`, `__text` | cartão em vidro com cadeado e brilho suave; `title` + `teaser`; em `/locked`, para onde vão as páginas do treino sem o recurso `pro` |
| `SentryUser` | client | — | — | (`components/providers/`) `Sentry.setUser({ id })` no layout `(app)`, só o id interno |
| `PublicAnalytics` | client | — | — | (`components/providers/`) `@vercel/analytics` (sem cookies) só em `/login`, `/register`, `/privacy`, `/terms`: montado nos layouts `(public)` e `(auth)`; `beforeSend` descarta qualquer outra rota (ex.: depois de entrar na app) |

### Treino — F16 (`src/components/body/`, lógica em `src/lib/fitness/`, grupo `(app)/(train)`, rotas na raiz)

Recurso premium `pro` com navegação própria, inspirado no Setgraph: biblioteca de exercícios (free-exercise-db + próprios), Programa → Treino → Item, sessão com cronómetro e descanso, histórico por exercício. Tempos sempre a partir de timestamps gravados (`startedAt`, `restEndsAt`). Acento próprio: `--body-accent`, `--body-accent-soft`, `--body-surface`, `--body-timer`; cores fixas por métrica (`--metric-reps`, `--metric-kg`, `--metric-volume`, `--metric-time`), sem significado de bom ou mau. Números grandes; alvos de toque ≥ 48 px.

| Componente | Tipo | CSS | Classes | Conteúdo |
|---|---|---|---|---|
| `BodyShell` | server | `body-shell.css` | `mg-body-shell`, `__main` | layout do grupo `(train)`: fundo, conteúdo, `ActiveSessionPill` e `BodyNav`; entrada com fade e brilho |
| `BodyHeader` | server | `body-shell.css` | `mg-body-header`, `__back`, `__title`, `__actions`, `__icon` | barra de navegação do iOS: ‹ e o nome da secção à esquerda, acções à direita (nas páginas de topo, o ⚙ das definições) e o título grande por baixo; translúcida e fixa no topo |
| `BodyNav` | client | `body-nav.css` | `mg-body-nav`, `__item`, `--active` | Treinos · Sessões · Dia · Corpo |
| `useNow` / `formatClock` | client (hook) | — | — | hora actual a cada segundo (e ao voltar à app); `formatClock` ("1:02:05") vive em `src/lib/fitness/session.ts` (usado também nos componentes servidor) |
| `ActiveSessionPill` | client | `session-pill.css` | `mg-session-pill` | "Sessão em curso · 00:32:10" acima da `BodyNav`; toca para voltar (escondida no ecrã da sessão) |
| `BodyWelcome` | client | `body-welcome.css` | `mg-body-welcome`, `__step`, `__options`, `__option--active` | boas-vindas do app (`/welcome`, onboarding; `saveTrainingProfile` + `completeFitnessOnboarding` gravam o perfil, as preferências e `User.onboardedAt`, `update({})` → `/`): olá, as 7 perguntas do perfil de treino (`ProfileStep`), descanso, aviso e por onde começar (modelo sugerido por `recommendTemplate`); antes eram 4 passos: boas-vindas, descanso (60 · 90 · 120 · 180 · outro), aviso de fim de descanso (pede notificações), modelo ou do zero |
| `ProgramList` / `ProgramRow` | server | `program.css` | `mg-program-list`, `mg-program-row` | programas: nome, descrição curta, nº de treinos |
| `ProgramForm` | client | `program.css` | `mg-program-form` | criar ou editar programa (nome, descrição, tipo) e "Usar um modelo"; arquivar |
| `WorkoutList` / `WorkoutRow` | client (reordenação) | `program.css` | `mg-workout-list`, `mg-workout-row` | treinos do programa: nome, notas curtas, nº de exercícios |
| `WorkoutForm` | client | `workout.css` | `mg-workout-form` | criar ou editar treino (nome, notas); arquivar |
| `ReorderButtons` | client | `workout.css` | `mg-reorder` | subir e descer (programas, treinos e itens) |
| `WorkoutItemRow` | client | `workout.css` | `mg-workout-item` | exercício com alvo ("3 × 8–12 · descanso 90 s"), "última vez há 3 sem."; editar (abre `WorkoutItemForm`), remover, reordenar |
| `WorkoutItemForm` | client | `workout.css` | `mg-workout-item-form` | séries, reps mín. e máx. (ou segundos), descanso próprio |
| `WorkoutItems` | client | `workout.css` | `mg-workout-items` | lista de `WorkoutItemRow` e "+ Exercícios" (abre o `ExercisePicker`) |
| `ExerciseThumb` | server | `workout.css` | `mg-ex-row__thumb` (ou a classe passada) | miniatura WebP (ou haltere quando não há imagem) |
| `StartSessionButton` | client | `workout.css` | — | "Começar treino" (ou "Treino livre"); com sessão activa volta a ela |
| `ExercisePicker` | client | `ex-picker.css` | `mg-ex-picker`, `__bar`, `__title`, `__plus`, `__scroll`, `__group`, `__group-title`, `__list`, `__item--selected`, `__mark`, `__mark--on`, `__footer`, `__create` | R72: o mesmo nos quatro sítios (juntar ao treino, trocar, juntar à sessão, mover o histórico); grupos Os meus / Feitos há pouco / Biblioteca sem repetidos (`pickerGroups`), uma lista com pesquisa ou filtros; números da ordem em escolha múltipla (`toggleOrdered`), botão fixo «Adicionar N exercícios»; `recent={false}` para o coach; o «+» abre `CustomExerciseForm` numa `BottomSheet` por cima com o nome da pesquisa |
| `ExerciseList` / `ExerciseRow` | client | `ex-list.css` | `mg-ex-list`, `mg-ex-row` | biblioteca e os meus, com miniatura, músculos e equipamento; separador "Os meus" |
| `ExerciseFilters` | client | `ex-list.css` | `mg-ex-filters` | músculo, equipamento, categoria |
| `CustomExerciseForm` | client | `ex-list.css` | `mg-ex-form`, `__field`, `__label`, `__muscles`, `__legend`, `__count`, `__chips` | R72: criar e editar (páginas `/exercises/new` e `/exercises/[id]/edit`, ou na folha do seletor com `onCreated` e `initialName`): nome, como se regista (segmentado), até 5 músculos com «N de 5», equipamento; sair com alterações por guardar pede confirmação. `ExerciseEditMenu` (mesmo ficheiro): «…» com Arquivar |
| `ExerciseDetail` | server | `ex-detail.css` | `mg-ex-detail`, `__summary`, `__more`, `__tags` | debaixo do nome, uma linha curta (músculo principal · equipamento); o resto (todos os músculos, categoria, medida, nível, "Adicionar a um treino" e editar o exercício próprio) num `<details>` "Detalhes" fechado |
| `ExerciseHistory` | server | `ex-detail.css` | `mg-ex-history`, `__group`, `__date` | por data (dia da semana em destaque), as séries em `SetLine`, da mais recente para a mais antiga |
| `SetLine` | server/client | `set-line.css` | `mg-set-line`, `__time`, `__rest`, `__metric`, `__num`, `__unit`, `__end` | uma série numa linha: hora (e descanso antes) à esquerda; à direita o número grande com a unidade pequena (reps na cor das reps, kg na cor dos kg, ou segundos) e o fim (✓, troféu ou …) |
| `ExerciseHowTo` | server | `ex-detail.css` | `mg-ex-howto`, `__images` | imagens e instruções na língua da pessoa |
| `AddToWorkout` | client | `ex-detail.css` | `mg-add-to-workout` | escolhe o treino e acrescenta o exercício |
| `SessionScreen` | client | `session.css` | `mg-session`, `__top`, `__list` | sessão activa: nome, cronómetro total, Terminar e ⋯ (notas, descartar), cartões dos exercícios, "+ Exercício", descanso; fila de gravação sem rede; wake lock; `visibilitychange` → `setClientHidden` |
| `SessionTimer` | client | `session.css` | `mg-session-timer` | cronómetro total grande a partir de `startedAt` |
| `SessionExerciseCard` | client | `session.css` | `mg-session-ex`, `__target`, `__last`, `__suggest`, `--add-rep`/`--add-weight`/`--complete-sets`/`--top-of-range`, `__note` | nome, alvo, "Última vez: 60 kg × 10, 10, 9", a sugestão de hoje (progressão dupla: "Hoje: mais uma rep 8 · 7 · 7 × 50 kg" ou "Hora de subir a carga"), as notas pessoais, séries feitas e a próxima já preenchida com a sugestão |
| `SetRow` | client | `session.css` | `mg-set-row` | série feita em `SetLine` (com a hora), toque para editar ou apagar |
| `SetInputRow` | client | `session.css` | `mg-set-input` | próxima série pré-preenchida (`prefillSet`) com steppers e "Feita ✓" |
| `NumberStepper` | client | `session.css` | `mg-stepper`, `__btn`, `__value` | − / valor (teclado numérico ao tocar) / + |
| `sessionQueue` | client (módulo) | — | — | fila de séries sem rede no dispositivo (id do cliente e hora real), reenviada ao voltar a rede |
| `RestTimer` | client | `rest.css` | `mg-rest`, `__ring`, `__count`, `--done` | faixa fixa: contagem decrescente grande, anel, −15 s, +30 s, Saltar; a 0 "Bora!", som curto e vibração (pisca sem `prefers-reduced-motion`) |
| `SessionSummary` | server | `session-summary.css` | `mg-session-summary`, `__stats`, `__ex` | duração, exercícios, séries, reps, volume, carga máxima, descanso médio, cada um com a variação contra a última vez do mesmo treino (`mg-day-metrics__delta`) e a nota com a data; por exercício, as séries e o `CompareCard` com a última vez; entrada animada ao terminar |
| `SessionList` / `SessionRow` | server | `session-summary.css` | `mg-session-list`, `mg-session-row` | sessões por mês em lista agrupada de vidro (linhas transparentes com separador): treino, nº de séries, data e duração |

### Sessão guiada — fase 3 do design system (`src/components/body/`, lógica em `src/lib/fitness/guided.ts`, rota `/session`)

Um exercício de cada vez, a série atual em grande, sem deslizar a página (cabe em 375 × 667). A lógica de sempre (fila sem rede, fim sem rede, descanso no servidor com push, ecrã aceso, recordes, XP) continua no `SessionScreen`; muda só o que se vê. Sem tab bar nesta página. CSS em `guided.css`.

| Componente | Tipo | CSS | Classes | Conteúdo |
|---|---|---|---|---|
| `SessionScreen` | client | `guided.css` | `mg-guided`, `__top`, `__progress`, `__seg--done/current/partial` | topo (sair, tempo de treino, «Ver tudo»), um traço por exercício e o exercício em foco (`guidedFocus`); sem exercícios, «Adicionar exercício»; tudo feito, «Terminar treino» |
| `ExerciseHeader` | client | `guided.css` | `mg-ex-header`, `__thumb`, `__name`, `__set`, `__medal` | foto (abre o exercício), nome, «Série 2 de 3» e a medalha de força (`StrengthTier`) à direita; sem medalha, espaço vazio |
| `GuidedSuggestion` | client | `guided.css` | `mg-suggestion` | o único bloco com cor (`--highlight-soft`): título e o que fazer nesta série (`suggestionText`); sem histórico não aparece |
| `GuidedSet` | client | `guided.css` | `mg-guided-set`, `__row`, `__btn`, `__value`, `__unit` | carga e reps (ou tempo) em grande, botões de 56 px (`--set-control`), carga no passo do equipamento (`weightIncrementGrams`), tocar no número abre o teclado; «Guardar série» |
| `SetBlocks` | client | `guided.css` | `mg-set-blocks`, `__block--done/now/next`, `__delta--up` | um bloco por série: feita com o valor e ▲/▼ só se mudou contra a mesma série da última vez; «agora»; «a seguir»; desliza na horizontal com mais de 4; tocar numa feita corrige ou apaga (`SetRow`) |
| `SessionPanel` | client | `session-panel.css` | `mg-panel`, `__track`, `__face`, `__clock`, `__btn`, `__bar`, `__grid`, `__dots`, `__dot` | R51 (substitui o `RestScreen` da R41): descanso e comparação no mesmo espaço do ecrã da série, duas faces com `scroll-snap` e a mesma altura, pontos tocáveis; face 1 tempo, «de 2:00» ou recorde, −15, +30, saltar e barra; face 2 comparação das mesmas séries («igual» sem mudança), última vez ou primeira vez, com o tempo no canto; vai à face 1 ao guardar, não volta sozinho; no fim som, vibração e só o fim anunciado |
| `ActionMenu` | client | `action-menu.css` | `mg-action-menu`, `__trigger`, `__list`, `__item`, `--danger`, `--row`, `--header` | R52: menu «…» (alvo 44 × 44 px, foco visível, setas/Home/End, Escape fecha e devolve o foco, fecha fora ou com Tab); itens com `href` ou `onSelect`; sem itens não se desenha |
| `HistoryList` | server | `history.css` | `mg-history__month`, `__card`, `__totals`, `__head`, `__line`, `__list`, `mg-history-row`, `__date`, `__prs` | R53: Sessões por mês com totais agregados, linhas de treino e de atividade |
| `HistoryCalendar` | client | `history.css` | `mg-history__calendar` | R53: «Calendário» no cartão do mês; abre o `TrainingCalendar` |
| `SessionSummary` (`athlete`) | server | `history.css` | `mg-done-exs`, `mg-done-ex`, `__summary`, `__delta`, `__body`, `__history` | R53: exercícios da sessão num cartão, cada um abre a comparação e o histórico; sem `athlete` fica igual (vista do coach) |
| `ProgramReviewCard` | client | `program-review.css` | `mg-program-review`, `__item`, `__head`, `__title`, `__meta`, `__actions`, `__keep` | R54: «Rever o programa de {aluno}» com Ajustar / Manter (prazo novo) / Programa novo; Hoje do coach e ficha do aluno |
| `CoachDraftBar` (`review`) | client | `program-review.css` | `mg-coach-review-pick` | R54: prazo de revisão no envio (2–12 semanas ou sem prazo) e «Mudar o prazo» num programa enviado |
| `ProgramMenu`, `WorkoutMenu` | client | `action-menu.css` | — | R52: «…» do programa (editar, reordenar treinos, arquivar) e do treino (reordenar, editar nome e notas, arquivar), com a confirmação de sempre ao arquivar; as ações vêm de `programActions`/`workoutActions` |
| `WorkoutItemRow` (`menu`) | client | `open-views.css` | `mg-workout-item--menu`, `__title`, `mg-open__*` | R52 (vista do atleta): ações do exercício no «…» (`itemActions`), «Último: {dia}, {carga}», pedido de troca na linha, setas no modo reordenar; sem `menu` fica igual (vista do coach) |
| `SessionSheet` | client | `guided.css` | `mg-session-sheet`, `__row`, `__state` | «Ver tudo»: os exercícios com o estado de cada um (`ExerciseRow`: miniatura, nome, séries), tocar muda para ele; adicionar exercício, notas da sessão, descartar (só sem séries) e «Terminar treino» |

### Hoje — fase 2 do design system (`src/components/body/`, lógica em `src/lib/fitness/today.ts` e `today-server.ts`, rota `/`)

A página inicial do atleta responde a «o que treino hoje?». O treino do dia vem de `todayPlan` (programa do coach ou o próprio, rotação `nextWorkouts`, dias do coach ou do perfil), a mesma lógica da área do coach. Situações por prioridade: sessão em curso, já treinou, há treino, descanso, sem dias definidos, sem programa. CSS em `today.css`.

| Componente | Tipo | CSS | Classes | Conteúdo |
|---|---|---|---|---|
| `TodayView` | server | `today.css` | `mg-today`, `__date`, `__title` | data e frase grande (`display`) com o nome do treino; antes do treino: `TodayHero`, `DayStrip`, `TodayRecovery`; depois: `DayMetrics` (com o tempo comparado), `TodayAchievements`, `DayComparison`, partilha, `NextWorkout` e as sessões; por baixo, sempre, as atividades e «Adicionar atividade» |
| `TodayHero` | server | `today.css` | `mg-today-hero` (vidro), `__meta`, `__sugg`, `__choices` | cartão de vidro: exercícios, «cerca de N min» (duração da última vez igual), sugestão do 1.º exercício (`suggestProgression`) ou os primeiros exercícios; «Começar treino», «Trocar treino» (`<details>` com os outros treinos e o treino livre); descanso: próximo treino e «Treinar na mesma» (pergunta qual); em curso: «Continuar treino» e as séries feitas; sem dias: «Escolher os meus dias»; sem programa: estado vazio com «Criar o primeiro treino» |
| `TodayRecovery` | server | `today.css` | `mg-recovery`, `__item`, `__bar`, `--just`, `--mid` | até 3 grupos do treino com as horas escritas (< 48 h azul, 48–72 h azul médio, depois cinza; sem verde nem vermelho) |
| `TodayAchievements` | server | `today.css` | `mg-today-wins` | recordes e emblemas ganhos hoje |
| `DayComparison` | server | `today.css` | `mg-day-compare`, `__row`, `__delta`, `--up` | cada exercício de hoje: séries e a diferença contra a última vez (subida em azul; igual ou menos em cinza); tocar abre o exercício |
| `NextWorkout` | server | `today.css` | `mg-next-workout` | «Próximo treino, quinta» e o nome |

### Peso e evolução — F17 (`src/components/body/`, lógica em `src/lib/body/` e `src/lib/fitness/progress.ts`, rotas `/day`, `/corpo`, `/weight`)

Peso diário com média semanal, objectivo em linguagem neutra, recordes e evolução por exercício, tab Dia (estilo Today do Setgraph) e mapa muscular com recuperação. Tudo `pro`; o peso só com o consentimento de dados de saúde. Sem cores de bom/mau no peso: setas e diferenças usam `--text-muted`. Gráficos em SVG próprio.

| Componente | Tipo | CSS | Classes | Conteúdo |
|---|---|---|---|---|
| `BodyDayView` | server | `day-metrics.css` | — | dias passados (`/day/<data>`; hoje é o Hoje, R40): título (Hoje ou a data), `DayStrip`, `DayMetrics`, `SetDetails` e as sessões; sem treino "Dia de descanso" e "Começar treino" (só hoje) |
| `DayStrip` | client | `day-strip.css` | `mg-day-strip`, `__day`, `--trained`, `--selected`, `--today` | 7 dias (domingo a sábado) com marcador de treino; tocar abre o dia; setas para a semana anterior e seguinte; botão do calendário |
| `TrainingCalendar` | client | `train-cal.css` | `mg-train-cal`, `__month`, `__day--trained`, `--today` | folha (`dialog`) com os meses (do mais antigo, em cima, ao actual, em baixo; abre no actual), dias treinados preenchidos com `--body-accent`; tocar abre o dia |
| `DayMetrics` | server | `day-metrics.css` | `mg-day-metrics`, `__metric`, `--{kind}`, `__delta`, `--up`, `__note`, `__wrap`, `__more`, `--more` | grelha 2 colunas sempre com Séries, Volume, Repetições e Duração (sem duração, Tempo de sessão), por esta ordem; Exercícios, Carga máxima, Descanso médio, Tempo de sessão e Recordes abrem em «Ver todos os dados» (`__more`, `<details>`); números em `--text-primary`; com `compare`, a variação contra a última vez de cada treino do dia fica dentro do próprio mosaico (▲ azul, ▼ e "igual" em cinza) e uma nota diz as datas — sem cartão de comparação à parte |
| `SetDetails` | server | `set-details.css` | `mg-set-details`, `__ex`, `__line` | por exercício: "60 kg: 11, 10, 10 rep" (troféu quando há recorde) |
| `BodyWeightCard` | server | `weight-card.css` | `mg-weight-card`, `__value`, `__delta` | último peso e média da semana com a diferença (seta neutra) → `/weight` |
| `MuscleMap` | client | `muscle-map.css` | `mg-muscle-map`, `__views`, `__view`, `__shape--{just,mid,rested,neutral}`, `__glow`, `__legend` | SVG próprio (formas de `mapShapes.ts`) frente e costas, com gradiente, cantos suaves, brilho a pulsar nos músculos acabados de treinar e teclado; cores `--recovery-just`, `--recovery-mid`, `--recovery-rested`; tocar num músculo abre a `MuscleExercisesSheet` |
| `MuscleExercisesSheet` | client | `muscle-map.css` | `mg-muscle-sheet` | últimos exercícios do músculo, com data e link |
| `WeightChart` | client | `weight-chart.css` | `mg-weight-chart`, `__point`, `__trend`, `__goal`, `__axis`, `__tip` | SVG responsivo: pontos diários vazios ligados por uma linha que passa por cada pesagem, linha tracejada do alvo, 4 a 5 marcas por eixo; toque num ponto mostra data e kg; selector M · 6M · A (`SegmentedControl`); períodos Semana (por defeito), Mês e 6 meses; `limitMonths` (plano grátis) mostra o aviso `__limit` |
| `WeightEntrySheet` | client | `weight-entry.css` | `mg-weight-entry` | folha (`dialog`): data (hoje por defeito), kg com teclado decimal, "Guardar"; abre sozinha com `?new=1` |
| `WeighInPrompt` | client | `weight-entry.css` | `mg-weight-entry` | lembrete de pesagem (diário ou semanal) ao abrir a app: peso de hoje pré-preenchido com o último, "Registar" ou "Agora não" (não volta a perguntar neste período, neste dispositivo); nunca durante um treino |
| `WeightList` | client | `weight-entry.css` | `mg-weight-list`, `__row`, `__delete` | registos (data e kg), deslizar para a esquerda (ou botão) para apagar |
| `BodyGoalSheet` | client | `goal.css` | `mg-goal-sheet` | direcção (Ganhar · Manter · Perder em `SegmentedControl`), ritmo de `GOAL_RATES` ("+0,25 kg por semana"), alvo opcional; remover objectivo |
| `BodyGoalCard` | server | `goal.css` | `mg-goal-card` | "Objectivo: ganhar 0,25 kg/semana" · "Esta semana: +0,3 kg (dentro do ritmo)" · "Faltam 2,0 kg (≈ 8 semanas)" |
| `ExerciseTabs` | client | `ex-list.css` (reutiliza `mg-ex-tabs`) | `mg-ex-tabs`, `__tab` | Séries · Evolução · Recordes no topo do exercício |
| `CompareBlock` | server | — | — | na página do exercício: a última sessão contra a anterior, em `CompareCard` |
| `CompareCard` | server/client | `compare.css` | `mg-compare`, `__head`, `__grid`, `__cell`, `__bar`, `__label`, `__value`, `__delta`, `--up` | cartão "Comparado com a anterior": grelha 2×2 (séries, reps, volume, kg por rep), cada uma com barra de cor, nome, valor e variação com ▲/▼ e % (▲ em verde quando sobe; o resto neutro); também em cada exercício da sessão, contra a última vez, assim que há uma série |
| `NotesCard` | client | `notes.css` | `mg-notes`, `__head`, `__title`, `__ai`, `__text`, `__empty`, `__input`, `__actions` | notas do programa, do treino ou do exercício (pessoais; marca "IA" quando geradas pela IA); Editar → caixa de texto (até 4000) → `saveNotes`; vazio apaga. As do exercício aparecem também na sessão (`mg-session-ex__note`) |
| `ExerciseProgressChart` | client | `ex-chart.css` | `mg-ex-chart` | SVG de linha por sessão; selector melhor peso · e1RM · volume; `limitMonths` (plano grátis) mostra o aviso `mg-weight-chart__limit` |
| `ExerciseRecords` | server | `ex-records.css` | `mg-ex-records`, `__row` | melhor peso, melhor e1RM, máx. reps por peso, com datas |
| `PrTrophy` | client | `pr.css` | `mg-pr`, `--fresh` | troféu dourado (`--pr-gold`); animação curta só sem `prefers-reduced-motion` |

### Recuperação de erros (F18, `src/components/shell/RouteError.tsx`, `src/lib/errors/recover.ts`)

| Componente | Tipo | CSS | Classes | Conteúdo |
|---|---|---|---|---|
| `RouteError` | client | `route-error.css` | `mg-route-error`, `__title`, `__actions` | `error.tsx` do grupo `(app)`: mensagem em cartão de vidro dentro do layout (a navegação continua à vista), "Tentar de novo" (refresca e repõe) e "Recarregar a app"; erros de rede ou de versão nova (`isRecoverableError`) recarregam sozinhos, no máximo uma vez por minuto |

### Página de entrada (`src/components/start/`, rota `/start`)

Quem abre o app sem sessão em `/` vai para `/start` (middleware); com sessão, `/start` leva aos treinos.

| Componente | Tipo | CSS | Classes | Conteúdo |
|---|---|---|---|---|
| `HomeLanding` | server | `coach-landing.css` + `home-landing.css` | `mg-clp`, `mg-home`, `mg-home-nav` | home pública (`/start`, R80), com as cenas de `LandingParts`: abertura com três ecrãs em leque, a confusão que se arruma, demonstração, ligas, comunidade, evolução, mais funcionalidades, planos, três passos, instalar, perguntas, blog, portal final e rodapé |
| `ClubLiveDemo` + `ClubDemoPhone` | client | `coach-live-demo.css` + `home-landing.css` | `mg-demo__*`, `mg-league-board` | demonstração de um treino e do que ele move no clube; estado e guião em `src/lib/home/club-demo.ts` |
| `LeagueClimbScene` | client | `home-landing.css` | `mg-climb__*` | uma semana na liga presa ao scroll; XP e posições das regras verdadeiras (`src/lib/home/league-climb.ts`) |
| `CommunityScene` | server | `home-landing.css` | `mg-people__*` | cartões do clube numa faixa que anda para o lado; o de coach só com o módulo ligado |
| `GrowthScene` | server | `home-landing.css` | `mg-growth__*` | a linha de um exercício que se desenha com o scroll |
| `HomePlans` | server | `home-landing.css` | `mg-plans__*` | Grátis e Premium com os limites da configuração, sem preços |
| `MapSketch` | server | `home-landing.css` | `mg-map-sketch__*` | mapa desenhado, sem carregar um mapa verdadeiro |
| `SiteFooter` + `SiteLanguage` (client) | server | `home-landing.css` | `mg-site-footer__*` | rodapé do site público, com secções, páginas e língua; páginas novas entram aqui e em `src/lib/home/site.ts` |
| `HomeJsonLd` | server | – | – | dados estruturados (marca, site, app, perguntas) |
| Blog (`/blog`, `/blog/[slug]`) | server | `landing.css` | `mg-blog-list`, `mg-blog-card`, `mg-blog-post__meta`, `mg-blog-cta` | artigos em `content/blog/<slug>/<língua>.md` no layout público (`mg-legal`); o artigo acaba com o convite para criar conta |

### Perfil de treino (`src/components/profile/`, lógica em `src/lib/fitness/profile.ts`, rota `/training-profile`)

| Componente | Tipo | CSS | Classes | Conteúdo |
|---|---|---|---|---|
| `ProfileStep` | client | `profile.css`, `body-welcome.css` | `mg-profile-step`, `__weight`, `__map`, `__chosen`, `__days`, `__day`, `--on`, `__field`; opções em `mg-body-welcome__option` (`--active` com contorno azul), `mg-body-welcome__options--list` | uma pergunta controlada: objectivos (vários), nível, peso (só com consentimento de saúde), equipamento (vários), músculos em foco (toque no mapa, frente e costas, via `BodyView` do `MuscleMap`), dias da semana e tempo por treino, pedidos e o que evitar |
| `TrainingProfileForm` | client | `profile.css` | `mg-profile-form`, `__card`, `__bar` | as 7 perguntas em cartões numa página e "Guardar" fixo em baixo → `saveTrainingProfile` |
| `BodyView` (de `MuscleMap.tsx`) | client | `muscle-map.css` | — | exportado: uma vista do corpo; com `describe`, serve para escolher músculos |

Nas definições, o cartão "Perfil de treino" mostra o resumo e leva a `/training-profile`; na página Treinos, quem ainda não tem perfil vê um convite a preenchê-lo.

### Navegação e administração (novos)

| Componente | Tipo | CSS | Classes | Conteúdo |
|---|---|---|---|---|
| `NavTracker` | client | — | — | (`components/providers/`) no layout `(app)`: regista as páginas abertas em `sessionStorage` (`src/lib/nav-history.ts`) para o `BackButton` regressar à anterior |
| `VapidGenerator` | client | `admin.css` | `mg-admin-form`, `__field` | `/admin/push`: gera o par de chaves VAPID no próprio dispositivo (Web Crypto, P-256), sem passar pelo servidor |
| `PushTestButton` | client | `admin.css` | `mg-admin-form` | `/admin/push`: envia a notificação de teste aos dispositivos da conta e diz quantos a receberam |
| `AdminResetMode` | client | `admin.css` | `mg-admin-form`, `mg-form__row` | `/admin/passwords` (R45): estado das variáveis do Resend, modo atual (manual ou email), «Enviar email de teste» ao próprio admin com o erro exacto do Resend, e «Usar email» / «Voltar ao manual» |
| `AdminPasswordRequest` | client | `admin.css` | `mg-admin-form`, `mg-form__row` | `/admin/passwords` (R44): um pedido de nova palavra-passe sem email; «Gerar link» (uso único, 24 h, mostrado só uma vez) com a mensagem na língua da pessoa, Copiar, WhatsApp, Email e, se tiver notificações, Enviar por notificação; «Ignorar» |

### IA — Fase B (`src/components/ai/`, lógica em `src/lib/ai/`, rotas `/ai/program/[id]`, `/insights`, `/insights/[id]`, `/admin/ai`; classes em `ai.css`)
- **AiConsentPanel** (client) — pedido de consentimento antes do primeiro uso: o que vai para o Gemini, o que nunca vai, como retirar. `mg-ai-consent`.
- **AiProgramWizard** (client) — `/ai/new`: as perguntas de cada programa (objectivos, nível, onde e com quê, foco, dias e tempo, pedidos), sugeridas com as da última vez; consentimento no fim se faltar. Entra-se por "Novo programa" → "Criar com IA" (`mg-program-form__ai`; sem o recurso `ai`, selo Premium). Usa `ProfileStep` e as classes `mg-body-welcome`.
- **AiPendingRefresh** (client) — relê a página de 3 em 3 s enquanto o job corre (até 3 min).
- **AiProgramActions** (client) — guardar, pedir outro, descartar. `mg-ai-actions`.
- **InsightButton** (client) — pede a retrospectiva da última semana completa (com consentimento).
- **InsightRead** (client) — marca a retrospectiva como lida ao abrir.
- **AiSettingsCard** (client) — Definições › Privacidade: consentimento da IA e a retrospectiva ao domingo.
- Revisão do programa (`mg-ai-program`, `mg-ai-workout`), espera (`mg-ai-wait`), listas da retrospectiva (`mg-ai-insight__list`) e ponto de não lida (`mg-ai-dot`) vivem nas páginas, com as classes de `ai.css`; os números da retrospectiva usam os mosaicos de `day-metrics.css`.

### Gamificação — Fase D (`src/components/gamification/`, lógica em `src/lib/gamification/`, rota `/achievements`; classes em `gamification.css`)
- **LevelCard** — selo com o número do nível, barra de XP até ao próximo e a sequência de semanas; em Treinos leva às conquistas. `mg-level`.
- **BadgeGrid** — emblemas numa grelha de medalhas centradas (3 ou mais por linha, sem caixas): ganhos com a data; os outros em cinzento com a barra de progresso. `mg-badges`.
- **StrengthTier** — selo pequeno do nível de força (bolinha na cor do nível + nome); `compact` ao lado do nome do exercício na sessão. `mg-tier`.
- **StrengthRow** (`StrengthProgress.tsx`, R73; junta o antigo selo `ExerciseStrength` e o bloco `StrengthProgress`) — nível de força numa linha no topo do exercício: medalha, nome, «faltam …», barra e «1RM de 70 kg, Platina aos 80 kg» (ou reps/segundos); tocar abre as conquistas; nos halteres a explicação fica por baixo. `mg-strength-row`, `__link`, `__medal`, `__body`, `__top`, `__name`, `__missing`, `__line`, `__hint`.
- **SessionRewards** — no resumo da sessão: +XP, subida de nível e emblemas novos. `mg-rewards`.
- Página `/achievements`: de onde veio o XP (lista agrupada), emblemas e níveis de força (só a pessoa vê; `mg-game__strength`).

### Atividades (`src/components/activities/`, lógica em `src/lib/activities/`, rotas `/activities/new`, `/activities/[id]`; classes em `activities.css`)
- **ActivityIcon** — ícone do tipo (`ACTIVITY_GLYPHS`) num quadrado de uma só cor (R78; antes, cor por grupo). `mg-activity-icon`.
- **ActivityForm** (client) — R78: registar e editar na mesma página. Primeiro o tipo (pesquisa, «Feitas há pouco» e os grupos, `mg-activity-picker`, `mg-activity-list`); depois `DurationField`, dia e início em linhas que abrem o seletor nativo (`mg-activity-pick`), distância onde faz sentido, `EffortScale`, notas, «Dá N XP» ao registar. O ‹ do formulário volta à lista sem perder o escrito; sair com alterações pede confirmação. `mg-activity-form`, `mg-activity-card`.
- **DurationField** (client) — R78: duração em grande, −/+5 min, durações comuns (30 min, 45 min, 1 h, 1 h 30), tocar no valor para escrever h e min; 1 min a 24 h. `mg-duration`.
- **EffortScale** (client) — R78: dez marcas (rádios) com a faixa escrita; começa por indicar, tocar na escolhida tira-a; setas no teclado. `mg-effort`.
- **ActivityMenu** (client) — R78: «…» da atividade aberta: editar (`?edit=1`), partilhar no Feed, apagar (confirmação). Usa `ActionMenu`.
- **Atividade aberta** (`/activities/[id]`) — R78: tempo, distância, ritmo e esforço (só os que existem) comparados com a anterior do mesmo tipo, XP, notas, «Partilhar no Feed». `mg-act-view`, `mg-act-stats`, `mg-act-stat`.
- **ActivityRow** — uma atividade nas listas (Sessões, Dia), na linha agrupada das sessões. `mg-activity-row`.

### Rede social — Fase C1 (`src/components/social/`, lógica em `src/lib/social/`, rotas `/feed`, `/feed/notices`, `/feed/profile`, `/friends`, `/p/[id]`, `/u/[handle]`, `/admin/reports`; classes em `social.css`)
- **Avatar** — a foto de perfil, ou as iniciais num círculo grafite. `mg-avatar`.
- **PhotoPicker** (client) — até 4 fotos numa publicação, enviadas logo para o Blob, com miniaturas. `mg-photos`.
- **AvatarPicker** (client) — pôr, mudar ou tirar a foto de perfil. `mg-avatar-picker`.
- **AvatarCropper** (client) — antes de guardar a foto de perfil: arrastar, aproximar (dois dedos, roda ou barra) e recortar num quadrado de 512 px; o círculo mostra o que fica no perfil. `mg-cropper`.
- **JoinCommunity** (client) — editar o perfil (@, nome, bio). `mg-social-join`.
- **ProfileOverview** — um perfil (o meu no Eu, com o corpo no meio; o dos outros em `/u/[handle]`): avatar, @, bio, nível, amigos, emblemas, níveis de força, acções e publicações.
- **PostComposer** (client) — texto, treino a partilhar (últimas sessões e atividades), público ou só amigos. `mg-composer`.
- **QuickShare** (client) — no resumo da sessão, logo a seguir às métricas: partilhar o treino na comunidade com um toque (texto opcional e quem vê); "Mais opções" abre o editor completo com fotos; já partilhado mostra a ligação para o feed. `mg-quick-share`.
- **PostCard** — autor, tempo relativo, visibilidade, texto, treino partilhado, gostos e comentários. `mg-post`.
- **WorkoutAttachment** — retrato do treino partilhado (sessão ou atividade). `mg-post-workout`.
- **LikeButton** (client), **PostMenu** (client, apagar/denunciar), **ReportDialog** (client, motivos; `mg-social-sheet`).
- **CommentForm** / **CommentActions** / **CommentJump** (client) — comentar; apagar (o meu ou no meu post) ou denunciar. R46: o campo fica preso em baixo, no lugar da tab bar (a minha foto, texto até quatro linhas, enviar), com um só contorno de foco no campo; nunca abre o teclado sozinho. Vindo do balão do Feed (`/p/[id]?comment=1`) acende um instante; na página, o balão (`CommentJump`) põe o cursor no campo. `comment-bar.css`: `mg-comment-bar`, `__field`, `__input`, `__send`, `--flash`; `mg-body-shell__main--comment-bar`.
- **ProfileActions** (client) — amizade (pedir, cancelar, aceitar, recusar, remover), bloquear/desbloquear e denunciar. `mg-profile-actions`.
- **FriendRequestButtons** (client), **MarkNoticesRead** (client), **ShareLevelsToggle** (client).
- Topo do Feed (R46): `BodyHeader` com `settings={false}` e, como acções, o sino (`mg-feed-bar__icon`, um só contador: avisos por ver + pedidos de amizade) e o «+». O seletor Todos · Amigos · Comunidade (`mg-feed-scope`, links `/feed`, `?scope=friends`, `?scope=community`) fica sempre logo por baixo.
- **LeagueCard** (R46) — o ranking da semana: compacto (uma linha, antes das publicações em Todos e Amigos) ou aberto (Comunidade: as três posições à volta de quem vê, `aroundMe`, e «Ver ranking completo»). `league-card.css`: `mg-league-card`, `--compact`, `__head`, `__list`, `__row`, `__row--me`.
- **FeedCommunity** (R46) — a vista Comunidade: ranking aberto, amigos (pedidos por responder com Aceitar/Recusar, «Procurar pessoas», «Ver os N»), o próximo treino marcado (ou «Marcar um treino») e os meus grupos; cada bloco leva à página que já existe. `community.css`: `mg-community-block`, `__head`, `__title`, `__more`, `__empty`; `mg-community-row`, `__who`, `__icon`, `__text`.
- **PostDataCard** (R46) — publicação sem foto com treino, atividade ou dia: o conteúdo do slide editorial num cartão azul-aço no lugar da foto. Conquistas sem foto continuam no `WorkoutAttachment`. `post-data.css`: `mg-post-data`, `__kicker`, `__title`, `__stats`, `__stat`, `__list`.
- **PostComposer** (R47) — publicar em dois passos: conteúdo (fotos com «Capa», linhas `mg-pick` com separadores Treinos/Dias/Conquistas e «Ver mais», texto, quem vê) e estilo (pré-visualização com `PostMedia`, miniaturas `mg-styles`/`mg-style`). `composer-steps.css`.
- **CoverSlide** (R47) — o anexo por cima da 1.ª foto nos estilos Rodapé, Número e Vidro (Clássico = `EditorialSlide`). `cover.css`: `mg-cover`, `--footer`, `--number`, `--glass`, `__top`, `__bottom`, `__glass`, `__hero`, `__stats`, `__list`, `__sign`.
- **PostMedia** (R47) — fotos e anexo de uma publicação com estilo, no Feed e na pré-visualização; no Separado, a foto limpa (`PostCarousel counter`) e `SeparateData` por baixo (`mg-post-separate`).
- **R48** (`profile-v2.css`):
  - **FramedAvatar** — no Eu, a foto dentro do anel de cristal da faixa de nível (`--frame-crystal-1..5`) e a placa hexagonal com o número; leva às Conquistas. `mg-framed` (`--1`…`--5`), `__photo`, `__plate`.
  - **VerifiedBadge** (client) — visto azul de coach verificado (alvo de 44 px); toca e abre a folha «Coach verificado». `label` mostra o texto ao lado. `mg-verified` (`--label`), `__text`, `__sheet`, `__icon`, `__body`; dentro do resumo retrátil de «O meu coach» só o ícone `mg-verified__inline`.
  - **ProfileMenu** (client) — «…» no topo de outro perfil: remover amigo, bloquear, denunciar. `mg-profile-menu`, `__item` (`--danger`). `ProfileActions` fica com os botões à vista (adicionar, cancelar, aceitar, recusar, desbloquear, «Amigos», «Enviar mensagem»).
  - **TeamToggle** (client, `coach/`) — «Aparecer na equipa» do aluno ativo. `mg-switch-row`, `__text`, `__label`, `__hint`, `mg-switch`.
  - `ProfileOverview` ganhou `coachSlot` (Eu: «O meu coach» depois de «Editar perfil») e `coach` (Sobre e Equipa de um coach verificado); cartões `mg-profile-card` (`__head`, `__title`, `__link`, `__meta`, `__note`, `__text`), destaques `mg-profile-highlights` (`__item`, `__name`, `__meta`), galeria `mg-profile-gallery`, equipa `mg-profile-team` (`__item`, `__name`). `ProfileTabs`: chaves `evolution`, `about`, `posts`, `team`, `achievements`, pela ordem recebida (os antigos `#evolucao`, `body`, `badges`, `strength` continuam a abrir o separador certo).
- **R49** (`coach-tasks.css`):
  - **CoachTasks** (server, `coach/`) — «Do teu coach» no Hoje, por baixo do cartão do treino, só com pedidos (`getCoachTasks`, lógica pura em `src/lib/coach/tasks.ts`): dias da semana, foto, formulários, anamnese, relatório por ler. Três à vista e «Ver todos» (`<details>` dentro do cartão). Nada a vermelho. `mg-coach-tasks`, `__head`, `__heading`, `__count`, `__list`, `__row`, `__icon`, `__text`, `__title`, `__sub`, `__chevron`, `__more`, `__toggle`, `__toggle-open`, `__toggle-close`.
  - **RefreshCoachTasks** (client) — ao abrir um relatório por ler, limpa a cache do Hoje e do Eu (`refreshCoachTasks`).
  - `TodayView` ganhou `tasks`; `CoachEntry` deixou as linhas de tarefas e o cartão do relatório (ficam no Hoje); `goBack` (`src/lib/go-back.ts`) volta à página anterior ou ao Hoje depois de enviar uma tarefa. Token `--on-highlight`.
- **R50** (`programs-home.css`):
  - **XpLine** (server, `gamification/`) — nível e XP numa linha fina (Treinos), abre as conquistas. `mg-xp-line`, `__level`, `__bar`, `__fill`, `__xp`.
  - **CurrentProgramCard** (server, `programs/`) — programa atual com os treinos, «A seguir» (`upNext`, a mesma regra do Hoje), última vez e nota de cada treino, «Do teu coach, {nome}». `mg-current-program`, `__head`, `__titles`, `__eyebrow`, `__name`, `__open`, `__coach`, `__list`, `__row` (`--next`), `__n`, `__text`, `__workout`, `__meta`, `__next`, `__chevron`.
  - **ProgramsCreateSheet** (client, `programs/`) — «+» de Treinos: novo programa (abre o formulário por `#novo-programa`), treino livre, registar atividade. `mg-header-plus`.
  - Linhas com ícone `mg-tools` (`__heading`, `__row`, `__icon`, `__text`, `__title`, `__hint` (`--clip`), `__chevron`); vazio `mg-programs-empty`. `StartSessionButton` ganhou `row` (linha em vez de botão); `ProgramForm` ganhou `subtle` (`mg-program-new`) e abre com `#novo-programa`. `getCurrentPlan` (em `today-server.ts`) é partilhado pelo Hoje e por Treinos.
- **StyleThumb** (R47) — miniatura de um estilo (capa desenhada a 311 px e reduzida; decorativa, `inert`).
- **AdminStyles** (R47, `src/components/admin/`) — cartão «Estilos de publicação» em Métricas (`mg-admin-styles`).

### Grupos — Fase C3 (`src/components/groups/`, lógica em `src/lib/social/groups.ts`, rotas `/groups`, `/groups/new`, `/groups/[id]`, `/groups/[id]/edit`, `/groups/join/[code]`)
- **GroupForm** (client) — nome, descrição, público ou só por link, meta semanal (tipo e número); editar e apagar.
- **GroupActions** / **RemoveMemberButton** / **JoinByCode** (client) — entrar, sair, convidar (partilhar o link), tirar membros.
- Meta da semana (`mg-group-goal`) e ranking (`mg-ranking`) vivem na página do grupo.

### Treinos marcados — Fase C4 (`src/components/invites/`, lógica em `src/lib/social/invites*.ts`, rotas `/invites`, `/invites/new`, `/invites/[id]`)
- **InviteMap** (client) — mapa do OpenStreetMap (Leaflet) com pinos (`mg-map-pin`) e "Perto de mim" (só no telemóvel). `mg-map`.
- **MapClient** (client) — carrega o mapa só no browser.
- **InviteForm** (client) — título, tipo, dia e hora, duração, máx. pessoas, pesquisa do local (com pré-visualização no mapa), quem vê, amigos a convidar e detalhes. `mg-invite-search`, `mg-invite-place`.
- **InviteActions** / **RequestButtons** (client) — quero ir, vou / não posso, já não vou, retirar pedido, cancelar; o anfitrião aceita ou recusa pedidos.

### Boas-vindas do app (`tour.css`)
- **AppTour** (client) — tour de boas-vindas, uma vez por conta (`FitnessPrefs.tourDoneAt`), em Treinos: acende cada separador (`data-tour="nav:/…"`), "Novo programa", onde está "Criar com IA" (`data-tour="new-program"`) e as definições (`data-tour="settings"`), com o texto de cada um; "Saltar" ou o fim marcam como visto. `mg-tour`.

### Pedido de Premium (`premium-request.css`)
- **PremiumRequest** (client) — "A IA é exclusiva do plano Premium" e o botão "Quero o Premium" (regista o pedido e avisa os admins por push); depois mostra "Pedido enviado". Nas boas-vindas, em "Novo programa" e em `/ai/new`. `mg-premium-request`.
- **PremiumRequestActions** (client, admin) — em `/admin/users`, "Pedidos de Premium": "Dar Premium" (manual, sem fim; avisa a pessoa por push) ou "Recusar".

### Ranking semanal, partilha de conquistas e carrossel (`ranking.css`, `carousel.css`)
- Página `/ranking` — a liga da pessoa (medalha, semana, "Estás em N.º de M"), separadores das 5 ligas, a lista (posição, avatar, nome, nível, XP da semana; a pessoa destacada) e "Como funciona". `mg-league-*`.
- Entrada no Feed — cartão "Ranking da semana · Liga X" com a posição, no topo do Feed. `mg-feed-ranking`.
- **RankingToggle** (client) — no perfil: "Aparecer no ranking semanal" (ligado por defeito).
- **RankingAnnounceButton** (client, admin) — em Notificações: enviar o anúncio do ranking uma vez.
- **RankingCatchUpButton** (client, admin) — em Notificações: fechar as últimas 4 semanas do ranking que ficaram por fechar (pódios nas Conquistas; aviso aos vencedores da última).
- **PostCarousel** (client) — carrossel de um post (deslizar, pontos): o slide editorial com a 1.ª foto de fundo e as outras fotos. Com uma só foto não há carrossel: o slide sozinho em `mg-post__editorial`. `mg-carousel`.
- **EditorialSlide** — o treino, dia ou conquista numa página de revista: etiqueta, título grande, números grandes em grelha, assinatura; cores invertidas do tema; com `background`, a foto da publicação fica por baixo, escurecida, e o texto em branco (`mg-editorial--photo`, tokens `--photo-text`/`--photo-shade`). `mg-editorial`.
- **StoryShare** (client) — "Story" nas minhas publicações: gera no aparelho (canvas, `src/lib/social/story.ts`) a imagem 1080×1920 com o conteúdo do slide editorial (`editorialContent`, `src/lib/social/editorial.ts`) e a 1.ª foto de fundo, mostra a pré-visualização e abre a folha de partilha (Instagram › Story); sem partilha de ficheiros, guarda a imagem. `mg-story`.
- **WorkoutAttachment** passa a mostrar também o dia de treino e as conquistas (emblema, nível, medalha de força, vitória) com a arte.
- "Partilhar" (`mg-share-link`) — emblemas ganhos (BadgeGrid com `share`), nível e medalhas de força nas conquistas, vitórias no perfil; "Partilhar este dia de treino" no Dia.
- **ProfileTabs** (client) — no perfil, logo a seguir ao cabeçalho (até "Editar perfil"): Corpo (só no "Eu", abre aqui) · Publicações · Conquistas (resumo de treinos, séries, recordes e semanas em `mg-profile-stats`; emblemas; vitórias; "Ver todas as conquistas") · Força. Reaproveita `mg-ex-tabs`; `mg-profile-tabs`.
- **LeagueWinCelebration** (client) — pop-up de vitória no ranking semanal (pódio da liga), uma vez, ao abrir o app: medalha da liga, posição, XP, "Compartilhar". Mesmo visual de `BadgeCelebration` (`mg-celebrate`); não aparece na sessão nem por cima da retrospectiva.

### Administração no telemóvel e bots
- Definições → **Administração** (só para os emails de `ADMIN_EMAILS`): botão "Abrir a administração", para chegar ao admin sem escrever `/admin`.
- **BotActions** (client, admin) — em `/admin/bots`: "Criar os bots", "Rodar o dia agora", "Ocultar os bots" / "Mostrar os bots outra vez" e "Apagar"; a página mostra cada bot com a liga, o nível, os treinos, as publicações e o último treino.
- **AutoTrainForm** (client, admin) — em `/admin/bots`, cartão «Contas de teste com treinos automáticos»: marcar uma conta pelo email, «Desmarcar» e «Treinar agora» (`autoTrainAction`). Reaproveita `mg-admin-form`, `mg-admin-row`.
- **BadgeCelebration** (client) — pop-up de emblema novo, em qualquer página da app (nunca a meio de um treino): arte em grande, nome, como se ganhou, confetes (sem animação com movimento reduzido), "Compartilhar" e "Seguinte"/"Fechar"; fechar marca como celebrado (`markBadgesSeen`). `mg-celebrate`.

- **CheerSend** (client) — `/cheer/[sessão]`, aberto pelo aviso «Fulana treinou»: envia os parabéns ao abrir (uma vez por treino) e mostra confetes, o avatar do amigo e o XP que ele ganhou; botões «Fechar» (vai para o Feed) e «Ver perfil» — sem levar a treinar (quem vê no trabalho só quer fechar). Classes `mg-celebrate` + `mg-cheer__*` (`celebrate.css`).
- **CheerCelebration** (client, layout) — pop-up dos parabéns recebidos (quem mandou, quantos, XP), com confetes; uma vez, fechar marca como vistos.

### Módulo Coach (beta) — `src/components/coach/`, lógica em `src/lib/coach/`, configuração em `src/lib/config/`
- Regras de acesso puras em `lib/coach/permissions.ts` (coach lê só com vínculo ativo e consentimento; chat só coach↔aluno; programa prescrito só de leitura para o aluno; convites bloqueados se pendente, recusado ou plano cheio; visibilidade escondido/beta/todos; IA só chega ao aluno aprovada). As actions de programas passam por `lib/coach/programs.ts` (`editableProgram`, `editableWorkout`, `editableItem`).
- **CoachApplyCard** (client) — Definições → Coach: país PT/BR, documento profissional (PDF/imagem, enviado para o store privado), bio curta; estados em análise / verificado (selo) / recusado (motivo, reenviar). `coach.css`: `mg-coach-status` (`--pending`, `--verified`, `--rejected`), `mg-coach-file`, `mg-coach-hint`, `mg-coach-badge`.
- **AdminCoachRow / AdminCoachAdd** (client, admin) — `/admin/coaches`: documento por link assinado, aprovar, recusar com motivo, vagas, beta; acrescentar coach beta pelo email. `admin.css` (`mg-admin-form`).
- **CoachConsent** (client) — `/c/[token]`: foto, nome e selo do coach, o que passa a ver (o peso só aparece com consentimento de saúde), aviso se já houver coach; sem textos sobre dados nem IA (ficam nos Termos); `compact` sem bio nem galeria; «Aceitar e ligar» / «Agora não». `mg-coach-consent__*`.
- **CoachCodeForm** (client) — `/c`: escrever o código do coach. `mg-coach-code`.
- **CoachInviteCard** (client) — Área do coach: código, link, copiar/partilhar, gerar novo (revoga o anterior), vagas usadas; bloqueado com mensagem se pendente/recusado/plano cheio. `mg-coach-invite__*`.
- **EndLinkButton** (client) — terminar a ligação (aluno ou coach) com confirmação que explica a tabela de fim. Do lado do coach, só no fim da ficha do aluno (`mg-student-end`, R36).
- **CoachEntry** (server) — no Eu: «Área do coach», «O meu coach» (com selo e terminar) ou «Tenho um código». `mg-coach-entry__*`.
- **AnamnesisForm** (client) — `/anamnesis` (aluno com coach ativo; abre logo depois de aceitar o convite): as perguntas do perfil de treino (`ProfileStep`) e a secção de saúde privada (lesões/dores, limitações, condições, liberação médica sim/não/não sei, observações). `mg-anamnesis-health__*`.
- **AnamnesisBody** (client) — cartão «O teu corpo» do `AnamnesisForm`, logo a seguir ao peso: altura, idade (ano de nascimento ou idade), sexo opcional, meta de peso (manter e tonificar / perder / ganhar, peso-alvo opcional) e as fotos do antes (de frente e de lado, enviadas ao escolher). Sem consentimento de saúde, pede-o ali. `mg-anamnesis-body__*`.
- **AnamnesisBodySummary** (server) — ficha › Anamnese (coach): frase-resumo (IMC, peso adequado para a altura, gordura estimada), os números, a meta e as fotos do antes. `mg-anamnesis-bodyview__*` (reaproveita `mg-anamnesis-view__*` e `mg-anamnesis-body__photos`).
- **AppTour `kind="today"`** (client) — guia do Hoje (R43), uma vez por conta que já existia (`FitnessPrefs.todayTourAt` vazio; fora do modo coach): acende a frase do treino, o cartão, as métricas do dia, a semana, a recuperação e o separador Treinos (`data-tour="today-*"`; passos sem alvo no ecrã saem) e explica o treino guiado. Com o pop-up da 1.2 aberto, começa quando ele fecha. Mesmas classes `mg-tour__*`.
- **NewLookDialog** (client) — no layout do app, uma vez por conta (`releaseSeen` ≠ `CURRENT_RELEASE` = "1.2"): «Ganhámos uma cara nova» com o Hoje, o treino guiado, o descanso em ecrã inteiro e o visual novo; um botão fecha e marca como visto (fechar também). Nunca durante um treino nem nos fluxos do coach. Classes `mg-release__*` (as do ReleaseDialog) e `mg-release__hero`. Substitui o ReleaseDialog no layout.
- **ReleaseDialog** (client, fora do layout desde a 1.2) — no layout do app, uma vez por conta (`FitnessPrefs.releaseSeen` ≠ `CURRENT_RELEASE`): novidades da beta 1.1 (Módulo Coach em destaque, corpo/IMC, evolução no Corpo, cardio em minutos) e depois «Completar o meu perfil» com o peso de hoje e o `AnamnesisBody` (sem fotos; ritmo só sem coach). `mg-release__*`.
- **CoachGoalRate** (client) — ficha › Corpo (coach): a meta de peso do aluno (direção e alvo, do aluno) e o ritmo semanal em chips (`GOAL_RATES`), que só o coach define; em destaque (`--missing`) enquanto estiver por definir. `mg-coach-goal-rate__*`.
- **AnamnesisView** (server) + **RequestAnamnesisButton** (client) — ficha do aluno (`/coach/students/[id]`): saúde em destaque quando há algo a ter em conta (`mg-anamnesis-view__health--flag`), perfil de treino, «Pedir atualização».
- **CoachDraftBar** (client) — no programa do aluno visto pelo coach: estado (rascunho/enviado), «Enviar ao aluno»/«Enviar atualização», «Pedir outro», «Descartar». Num programa do próprio aluno (`byStudent`, também na página do treino): etiqueta «Do aluno» e «Editar»/«Concluir edição» (`editing`); ao concluir com alterações, o aluno é avisado. `mg-coach-draft__*`.
- **CoachPrograms** (client) — ficha do aluno: programas do vínculo (rascunho/enviado) e novo programa pela IA, do zero ou de um modelo. `mg-coach-programs__*`.
- **PlannedDays** (client) — ficha do aluno: dias planeados (reusa `mg-profile-step__day`). `mg-coach-days`.
- `WorkoutItems`/`WorkoutItemRow`/`WorkoutList`/`NotesCard` ganharam `readOnly` (programa prescrito, visto pelo aluno) e `coachNote` (campo «Dica para o aluno» no item).
- **CoachTabs** (server) — separadores Hoje / Alunos da área do coach. `mg-coach-tabs__*`.
- **CoachBriefForm** (client) — briefing antes de a IA gerar: opções com «Sugestão» e o porquê, mapa para os músculos em foco. `mg-brief__*` em `coach-brief.css`.
- **ProgramGuide** — guia do programa em cartões, antes dos treinos. `mg-guide__*`.
- **ProgramGuideForm** (client) — o coach edita os seis cartões do guia. `mg-guide-form__*`.
- **MuscleVolume** (client) — mapa muscular e tabela de séries semanais por músculo. `mg-volume__*`.
  - R19: `SessionExerciseCard` mostra `mg-session-ex__load` (nota da carga com halteres); `StrengthProgress` recebe `load` ('pair' | 'single' | null) em vez de `dumbbells`.
  - R18: `SetLine`, `SetRow`/`SetInputRow` e `ExerciseHistory` aceitam `unit` (`'min'` no cardio, `'sec'` por defeito); `useTargetText` aceita a unidade como terceiro argumento.
  - R11: conta por grupo (ombros e abdominais como um grupo só) e escala quando há mais treinos do que dias. Só aparece ao coach. O `ProgramGuide` ganhou `collapsible` (`<details>` `mg-guide--collapsible`, fechado para o aluno). O `WorkoutItemRow` em `readOnly` ganhou «Pedir troca» (`mg-workout-item__swap`) e a linha de pedido pendente.
- **LibraryRows** (client, R63) — Programas › Modelos: modelos por nível (`mg-todo-group`) com «N treinos, N exercícios», «Usar» (folha com `StudentPicker`, cria o rascunho), «…» (editar, mudar o nível numa folha, arquivar com confirmação), «Usados X de Y» no grátis e o aviso no limite em vez de «Novo modelo» (folha com nome e nível). Substitui o antigo CoachLibrary. `mg-cprog__*`, `mg-cprog-sheet__*`.
- **NewProgramSheet** (client, R63) — folha «Novo programa»: aluno primeiro (já escolhido quando vem do «Criar»), depois Preparar com IA (abre o briefing; desligada com o motivo sem quota, sem IA ou com um pedido em curso), Usar um modelo (os teus e os modelos base) e Começar do zero. Botão «+» do topo ou «Criar» numa linha. `mg-cprog-sheet__*`.
- **StudentPicker** (client, R63) — escolher um aluno numa folha: procura sem acentos (a partir de 7 alunos) e linhas de 52 px. `mg-cprog-picker__*`.
- **NewFormSheet** (client, R63) — o «+» de Formulários: começar do modelo base ou em branco. Substitui o antigo CoachFormsNew.
- **LibraryTools** (client) — `LibraryLevelSelect` (nível do programa da biblioteca) e `SaveToLibrary` (guardar cópia de um programa do aluno).
- **PlanNotice** + **PlanNoticeDismiss** (client) — aviso do plano grátis/premium e do plano de coach, até «Entendido». `mg-plan-notice__*`.
- **Avatar** (`level`) — com o nível, envolve o avatar na moldura da faixa (`mg-avatar-frame--<faixa>`, `__level`, `__art`).
- **AutoRefresh** (client) — `router.refresh()` de N em N segundos só com a página visível (sem polling em segundo plano).
- **CoachStudentList** (server) — linhas de aluno com indicadores, alertas (`mg-coach-alert`), mensagens e lembrete (`chat`, `remind`; terminar a ligação saiu daqui na R36). `mg-coach-list__*`. Contadores de Hoje: `mg-coach-counters__*`; ordenar/filtrar: `mg-coach-chips__*`.
- **RemindButton** (client) — «Lembrar de treinar» com o estado do dia (enviado, já treinou, silenciado).
- **CoachAlertsForm** (client) — alertas do coach (dias sem treinar, queda %).
- **CoachNotesForm** (client) — notas privadas na ficha. `mg-coach-notes`.
- ~~**SessionCommentForm** + **CoachComments**~~ — substituídos em R55 pela conversa do treino (`ThreadComposer`, `SessionThreadView`, `ThreadLink`).
- **CoachReminderMute** (client) — Definições › Coach: silenciar os lembretes do coach.
- `SessionRow` ganhou `href` (histórico na ficha do coach). Peso na ficha: `mg-coach-weights`.
- **CoachChat** (client) — chat 1:1 (`/chat/[linkId]`): lista com lida/enviada, foto privada, denunciar, compositor fixo em baixo, poll só com o ecrã aberto; arquivo só de leitura depois do fim. `mg-chat__*`.
- **TicketForm** (client) — nova dúvida: texto, foto/vídeo com verificação de duração e tamanho, aviso sem rede e rascunho local. `mg-ticket-form__*`.
- **TicketReply** (client) — responder (texto e foto; o aluno também vídeo) e «Marcar como resolvida».
- **TicketThread** (server) — pergunta e respostas com foto/vídeo privados (reusa `mg-chat__*`).
- **TicketList** (server) — fila do coach e «As minhas dúvidas». `CoachTabs` ganhou «Dúvidas»; `SessionExerciseCard` ganhou `askHref` (`mg-session-ex__ask`).
- **CoachWeeklyCard** (server) — Hoje: resumo da semana da IA, retrospetivas por aprovar e quota. `mg-coach-ai__*`.
- **RetroQueue** (client) — fila de aprovação das retrospetivas (editar, aprovar, descartar, aprovar todas). Com `single`, um só relatório (ficha › Resumo › «Relatório da semana»), sem «aprovar todas». `mg-retro-queue`.
- **CoachAiButton** (client) — pede um resumo/relatório à IA (action ligada no servidor).
- **FeatureRequestForm** (client) — «Pedir funcionalidade»: categoria em chips e texto; usado em Definições e na área do coach. `mg-feature-request`.
- **AdminRequestStatus** (client) — Admin › Pedidos: muda o estado de um pedido. `mg-admin-request__*`.
- **CoachProfileView** (server) — perfil de coach: foto, selo, bio e galeria. `mg-coach-profile__*`.
- **CoachGalleryForm** (client) — Definições › Coach: até 4 fotos do perfil (plano pago) e «Ver o meu perfil de coach». `mg-coach-gallery`.
- `CoachEntry` ficou retrátil (`mg-coach-entry__summary`, `__links`, `__count`); `EndLinkButton` ganhou `subtle` e `afterHref`.
- **ModeTransition** (client) — ecrã da marca ao mudar de modo em Definições › Coach (`CoachModeSwitch`): portal no `body` com o fundo de orbes, o ícone da app (`/icons/icon-192.png`) a entrar com um brilho, «FitnessClub», «Modo coach»/«Modo pessoal» e uma barra a carregar; dura pelo menos 1,2 s (0,4 s e sem movimento com `prefers-reduced-motion`) e fica até abrir Hoje (coach) ou Treinos. `mg-mode-transition__*` em `mode-transition.css`.
- **CoachJoinAccept** (client) — página `/coach-join/[token]` (convite para se tornar coach, fora do layout do app, pública): «Aceitar convite» (`acceptCoachSignup`: gasta o convite, cria o perfil de coach PENDING e abre `/coach-setup`); só aparece a quem abre o link já com sessão, porque criar conta ou entrar a partir dele já o aceita (R67) e «Agora não» (`dismissCoachSignup`). A página usa `mg-coach-join__*` em `coach-join.css` (marca, título, passos, acções).
- **CoachLanding** (server) — `src/components/coach/landing/`; página de apresentação do convite para coach (`/coach-join/[token]`, R66), mostrada a quem ainda não aceitou (com ou sem sessão). Sempre no tema escuro (`data-theme="dark"`), com a secção da demonstração em claro. Cenas por ordem: abertura, tudo espalhado → tudo junto, demonstração, tu e o teu aluno, funcionalidades, começar e perguntas, conta. `mg-clp__*` em `coach-landing.css`.
- **LandingMotion** (client) — invólucro da página: escreve em cada `[data-scene]` o progresso do scroll (`--enter` ao entrar, `--p` enquanto está presa ao ecrã) e marca `[data-reveal]` com `data-in` quando aparece. Com movimento reduzido, tudo fica visível e parado.
- **LandingCta** (server) — a ação da página: «Criar conta» e «Já tenho conta» sem sessão; com sessão, `CoachJoinAccept`.
- **LandingParts** (server) — cenas comuns às páginas de convite (R67) e à home (R80): `LandingHeader` (só marca e progresso; a home passa as ligações em `children`), `LandingHero`, `LandingMess`, `LandingDemo`, `LandingBento`, `LandingStart`, `LandingFinal` (nos convites, o único sítio com ações). Recebem texto já traduzido. `mg-clp__*`.
- **AthleteScreens** (client) — os ecrãs do atleta (hoje, série a série, treinos, sessões, Eu) comuns às demonstrações do convite do aluno e da home (R80). `useSceneStep`: o passo de uma cena presa ao scroll.
- **StudentLanding** (server) — página do convite do coach para o aluno (`/invite/[token]`, R67): as mesmas cenas, com o nome, a foto, a bio e a galeria do coach; acaba em `InviteChoice`. `mg-clp__*`.
- **LiveDemo** (client) — motor das demonstrações: reproduz um guião (`src/lib/coach/demo-script.ts`), o dedo, os passos, a pausa e a troca de tema. Usado por `CoachLiveDemo` e **StudentLiveDemo** (um treino com coach, `src/lib/coach/student-demo.ts`). `mg-demo__*`.
- **DemoUi** / **StudentDemoPhone** (client) — peças dos telemóveis de demonstração (moldura, cartões, linhas, campo de escrita) e o telemóvel do lado do aluno.
- **CoachSetup** (client) — `/coach-setup` (R67), logo a seguir a criar conta ou entrar pelo convite para coach: perfil (foto, nome, @), documento (`CoachApplyCard`, com «Enviar mais tarde») e entrar no modo coach. Usa `mg-body-welcome`.
- **CoachTour** (client) — guia do modo coach (R67), uma vez por separador (`FitnessPrefs.coachToursSeen`, passos em `src/lib/coach/tour.ts`, alvos `data-tour="coach-*"`). Desenhado pelo **Spotlight** (client, `components/body`), que é também o do `AppTour`. `mg-tour`.
- **CoachStatusCard** (server) — Hoje do coach por verificar (R67): falta o documento, em análise ou recusado. `mg-plan-notice__*`.
- **CoachPlanCard** (server) + **CoachPlanRequest** (client) — Hoje do coach (R67): o plano e «Pedir o plano pago» → `requestCoachPlan` (avisa os admins). Com tudo ativo, mostra o `PlanNotice`. `mg-plan-notice__*`.
- **AdminCoachPlanRequests** (client) — Admin › Coaches › «Pedidos de plano pago»: ativar ou recusar → `resolveCoachPlanRequest`. `mg-admin-row`.
- **CoachLiveDemo** (client) — demonstração interativa do modo coach: reproduz sozinha o guião de `src/lib/coach/landing-demo.ts` quando está à vista; um toque no telemóvel passa o comando à pessoa; passos que saltam para cada momento, pausa, repetir e tema do telemóvel. `mg-demo__*` em `coach-live-demo.css`.
- **DemoPhone** (client) — o telemóvel da demonstração (Hoje, treino, Programas, Mensagens, Alunos) desenhado a partir de um `DemoState`; também a imagem da abertura (`still`: decorativo, sem interação). Dados fictícios, sem servidor.
- **CoachFlowScene** (client) — «tu e o teu aluno»: seis passos presos ao scroll, cada um com o cartão do coach e o do aluno e uma linha que mostra quem manda o quê. `mg-flow__*` em `coach-flow.css`.
- **CoachOnboarding** (client) — arranque com coach (`/coach-start`): convite, escolha, anamnese, mensagem e animação; retoma no passo certo. `mg-coach-start__*`.
- **CoachExplainer** (client) — animação «o que muda com um coach» em cinco cenas tipo stories, feita em CSS. `mg-explainer__*` em `coach-explainer.css`. Controlos «Voltar» e «Pausar/Continuar» (`mg-explainer__ctrl`, `mg-explainer--paused` para também as animações da cena); `invite` e `doneLabel` para o convite público.
- **CoachInviteLanding** (client) + **InviteChoice** — `/invite/[token]` (público, sem conta): a página de apresentação (`StudentLanding`, R67), que acaba em «Não tenho conta» / «Já tenho conta» (R35) → CoachExplainer → registo ou login. `mg-invite__*` em `coach-invite.css` (convite inválido); no login e no registo, `mg-invite-banner` com o coach.
- **AppInstallGuide** (client) — arranque com coach, conta nova: ensina a instalar o app (telemóvel desenhado em código com os três passos de iPhone, Android ou computador; botão do `beforeinstallprompt` quando há); salta sozinho em standalone; «Continuar no navegador» discreto. `mg-app-install__*` em `app-install.css` (não confundir com `InstallGuide` das notificações).
- **CoachModeSwitch** (client) — interruptor «Para mim / Como coach» nas Definições; muda a barra de baixo para a do coach.
- **CoachTabs** — separadores Hoje, Alunos, Programas e Mensagens da área do coach; escondidos no modo coach. Lista de mensagens: `mg-coach-inbox__*`; cartão da anamnese na ficha: `mg-coach-anamnesis-card`.
- `AnamnesisForm` ganhou `onboarding` (nome público e descanso, fecha as boas-vindas) e `onSaved`; `CoachConsent` ganhou `onAccepted`/`onDecline`. Ficha: `mg-coach-goal`.
- **R12** (`coach-week.css`):
  - **StudentTabs** (client) — separadores da ficha do aluno (Resumo, Treinos, Volume, Corpo, Força); a barra desliza na horizontal. `mg-student-tabs`, `__tab`, `__panel`.
  - **AskWeekDaysButton** (client) — «Perguntar os dias da próxima semana» a um aluno ou a todos. `mg-week-ask`.
  - **WeekPlanForm** (client) — formulário do aluno no relatório da semana: dias (reusa `mg-profile-step__day`) e nota. `mg-week-plan`, `__title`.
  - Próximos treinos (Hoje e ficha): `mg-coach-upcoming`, `__group`, `__day`, `__people`, `__row`, `__what`; marca `mg-coach-list__confirmed`; dias respondidos na ficha `mg-coach-week-plan`, `__days`.
  - Relatório da semana do aluno (`/coach-report`): `mg-coach-report__message`; no Eu a mensagem abre-o (`mg-coach-entry__report`, `__more`).
  - `MuscleVolume` ganhou `emptyText` e `caption` (volume feito nos últimos 7 dias); `RetroQueue` ganhou o interruptor «Perguntar também os dias da próxima semana».
- **R13** (`progress-photos.css`):
  - **ProgressCompare** (client, `src/components/body/`) — grelha das fotos de acompanhamento, duas lado a lado com peso e diferença; o próprio publica na comunidade (imagem desenhada em `src/lib/body/compare-image.ts`), o coach envia a comparação ao aluno. `mg-progress`, `__pair`, `__side`, `__img`, `__caption`, `__when`, `__kg`, `__footer`, `__publish`, `__grid`, `__thumb` (`--on`), `__thumb-meta`, `__badge`.
  - **RequestPhotoButton** (client) — ficha › Corpo: «Pedir foto de acompanhamento» com o estado do pedido (reusa `mg-week-ask`).
  - `WeightEntrySheet` ganhou a foto opcional (`mg-weight-entry__photo`, `__preview`) e `userId`/`photoHint`; `ProfileTabs` ganhou o separador `photos` («Evolução») e `initial`; `ProfileOverview` ganhou `photos` e `initialTab`. `story.ts` exporta `loadImage` e `token`.

- **R14** (`coach-forms.css`):
  - **CoachFormBuilder** (client) — editor de um modelo: nome, descrição, perguntas (tipo, texto, ajuda, opções, obrigatória, subir/descer/apagar no «…» de cada pergunta desde a R63), guardar (fixo em baixo quando há alterações; sair com alterações pede confirmação via `useLeaveGuard`), duplicar e arquivar. `mg-form-builder`, `__field`, `__list`, `__q`, `__q-head`, `__n`, `__type`, `__options`, `__option`, `__req`, `__actions`.
  - **SendFormPicker** (client) — ficha › Resumo: escolhe um modelo e envia ao aluno. `mg-form-send`.
  - **CoachFormFill** (client) — o aluno responde; obrigatórias por responder ficam marcadas. `mg-form-fill`, `__q` (`--error`), `__label`, `__req`, `__choices`, `__choice` (`--on`).
  - **FormAnswers** (server) — respostas de um formulário, pergunta a pergunta. `mg-form-answers`, `__item`, `__q`, `__a` (`--empty`).
- **R15:** `MuscleVolume` ganhou `tableOnly` (só a tabela, sem mapa nem legenda), usado na página do treino para o coach, dentro de um `mg-guide__card`.
- **R16** (`coach-review.css`):
  - **SessionReviewNote** (server) — debaixo de cada exercício de um treino do aluno, só para o coach: alvo, o que a app sugeria, resultado face à faixa e próxima vez. `mg-session-review`, `__verdict` (`--in-range`, `--below`, `--above`, `--mixed`).
  - `SessionSummary` ganhou `coach` (`studentId` e a revisão por exercício): os exercícios abrem o histórico do aluno. `SessionCommentForm` ganhou `ai` («Sugerir comentário com IA»).
  - Ficha › Treinos › Hoje: `mg-coach-upcoming__todo` («por fazer»). Registo de peso: botão da foto `mg-weight-entry__pick` (o campo nativo fica `mg-visually-hidden`).
- **R17** (`coach-student.css`):
  - **StudentCard** (server) — bloco da ficha › Resumo: ícone, título, estado à direita (`tone`: ok, wait, alert) e conteúdo; com `fold`, abre e fecha. `mg-student-overview`, `mg-student-card` (`--fold`), `__head`, `__icon`, `__title`, `__meta` (`--ok`, `--wait`, `--alert`), `__chevron`, `__body`, `__sub`, `__divider`.
  - `SessionCommentForm`: botão da IA `mg-ai-draft`, `__icon`, `__text`, `__label`, `__hint`, `__spin` (em `coach-review.css`). `AskWeekDaysButton`, `CoachAiButton`, `RemindButton` e `SendFormPicker` passam a usar o botão `ghost`.
- **R21:** Eu › Corpo ganhou a secção Evolução (`mg-progress-section`, em `progress-photos.css`); `ProfileTabs` perdeu o separador `photos` e `ProfileOverview` a prop `photos`.

## R55 — Conversa do treino
- **SessionThreadView** (server, `session-thread.css`) — topo do treino (`mg-thread-head`, `__body`, `__date`, `__name`, `__stats`, `__chevron`; toca para abrir a sessão completa) e mensagens por ordem (`mg-thread`, `__msg`, `--mine`, `__bubble`, `__exercise`, `__text`, `__meta`, `__empty`). Comentário com exercício mostra «Agachamento, 8 · 8 · 8 × 100 kg».
- **ThreadComposer** (client, `session-thread.css`) — campo fixo em baixo (`mg-thread-composer`, `__row`, `__input`, `__send`). Aluno: responde ao último comentário. Coach: `__tools` com os chips `__chip` «Exercício» (abre `__select` com os exercícios da sessão) e «Sugerir com IA» (rascunho na caixa; só vai se enviar).
- **ThreadLink** (server, `session-thread.css`) — bloco no resumo da sessão (aluno e coach) que abre a conversa: `mg-thread-link`, `__icon`, `__body`, `__title` («Conversa do treino, N mensagens» ou «Comentar»), `__hint` (último comentário), `__chevron`.
- Página `mg-thread-page`, `__sub`, `__ended` (vínculo terminado: só de leitura).

## R56 — Por tratar e Avisos
- **CoachTodoList** (server, `coach-todo.css`) — linhas do «Por tratar» (`mg-todo`, `__row`, `__body`, `__title`, `__sub`, `__action`, `__chip`, `--strong`, `__detail`, `__detail-text`, `__quote`). `mode`: `compact` (Hoje: três primeiras, a troca abre a página), `full` (página Por tratar: a troca decide-se ali) e `student` (ficha, sem o nome). Inativo com lembretes silenciados mostra «Mensagem» em vez de «Lembrar».
- **CoachAskedList** (server, `coach-todo.css`) — «Do aluno»: dias, foto, formulários e anamnese pedidos e por chegar, com a data do pedido (`mg-todo__link`).
- **CoachNoticeList** (server, `coach-todo.css`) — Avisos (`mg-todo--notices`, `__row--new`, `__icon`, `__dot`): texto na língua do coach a partir da chave e dos dados; vínculo terminado sem textos nem dados de saúde.
- **TodoSwapActions** (client, `coach-todo.css`) — Aprovar / Recusar uma troca na própria linha (`mg-todo__decide`).
- Páginas: `/coach/todo` (separadores `mg-todo-tabs`, `__tab`, `--on`; grupos `mg-todo-group`, `__title`, `__count`, `__more`, `__done`; `mg-todo-page`, `__empty`), `/coach/notices` (Hoje / Esta semana / Antes) e `/coach/notices/[id]` (redireciona).
- `ProgramReviewCard` ganhou `short` («Novo» na ficha); `CoachReportWriter` ganhou «Descartar o rascunho» no rascunho do mês; `CoachDraftBar` pede o prazo novo quando o prazo de revisão chegou.

## R57 — Hoje do coach
- **CoachTodayWorkouts** (server, `coach-todo.css` + `coach-today.css`) — «Treinos de hoje»: feito (por comentar / comentado, abre o treino), planeado por fazer (`RemindButton`, ou «Mensagem» com lembretes silenciados) e treinos de ontem/anteontem por comentar; três e «Ver os N» (`?treinos=all`). Lógica pura em `src/lib/coach/today.ts`.
- **CoachModeGate** (client, `coach-today.css`) — página do coach aberta no modo pessoal: «Mudar para o modo coach» (troca e fica na mesma página) ou «Ficar no modo pessoal» (`mg-coach-gate`, `__card`, `__title`, `__text`).
- ~~**CoachTabs**~~ — removido no R57: a área do coach só abre no modo coach, com a barra de baixo.
- **AskWeekDaysRow** (client, `coach-today.css`) — «Pedir os dias da semana» em linha (pergunta a todos os alunos ativos, como o antigo botão).
- Hoje: `mg-coach-today`, sino `__bell` + `__badge` no cabeçalho, `__meta`, `__done`, linhas `__rows`, `__row`, `__icon`, `__chevron`. Página `/coach/upcoming` (Próximos 7 dias) com a lista que estava no Hoje.

## R58 — Alunos e ficha
- **CoachStudentRows** (server, `coach-students.css`) — StudentRow: avatar, nome, último treino, `WeekDots`, StatusChip `--warning` («8 dias», «Treina menos») e mensagens por ler; toca para abrir a ficha (`mg-student-rows`, `__row`, `__body`, `__name`, `__sub`, `__unread`, `__chevron`). Substitui **CoachStudentList** (removido).
- **WeekDots** (server, `coach-students.css`) — a semana em sete pontos, domingo a sábado (`mg-week-dots`, `__dot`, `--done`, `--planned`, `--rest`, `--today`). Lógica em `src/lib/coach/student-file.ts`.
- **StatusChip** (CSS, `coach-students.css`) — `mg-status-chip`, `--warning` (4.5:1 nos dois temas).
- **CoachInviteSheet** (client, `coach-students.css`) — botão de convidar no topo dos Alunos; folha com `CoachInviteCard` (vagas, código, partilhar/copiar, convite novo). Cabeça de folha `mg-sheet-head`, `__close`.
- **StudentAskSheet** (client, `coach-students.css`) — «Pedir» na ficha: lembrar de treinar, dias da próxima semana, foto (só com consentimento de saúde), formulário e atualizar a anamnese, cada um com quando foi pedido.
- Ficha: topo `mg-student-head`, `__text`, `__name`, `__sub`, `__actions`, `__btn`; atalho `mg-student-comment`. Alunos: `mg-student-search`, `__icon`, `__input`; `mg-todo-tabs--three`; `mg-student-seats`. Página `/coach/students/options` (alertas, conversas antigas, pedir uma funcionalidade).
- `StudentCard` ganhou `id` (âncora `#forms`).

## R59 — Voltar inteligente
- **BackButton** passou a ser o ‹ de todas as páginas de dentro (`BodyHeader`); aceita `children` (seta + texto nas Definições). Ajudas em `src/lib/go-back.ts`: `goBack`, `finishFlow`, `leaveDeleted`, `markReplace`, `resetNavStack`; registo em `src/lib/nav-history.ts` (`NavTracker`).

## R62 — Entrar e sair da administração
- **AdminSwitchLink** (client, sem CSS próprio) — link para o admin (`to="admin"`, Definições) ou para a app (`to="app"`, `AdminNav`) coberto pelo `ModeTransition`, que ganhou os modos `admin` e `app`.

## R64 — programa e treino abertos do lado do coach
- **CoachProgramMenu** (client) — «…» do programa aberto pelo coach: só as ações possíveis no estado (`coachProgramActions` em `src/lib/coach/program-view.ts`): editar nome e descrição, reordenar treinos, mudar o prazo (folha), guardar nos modelos (folha), pedir outro à IA (confirmação; desligado com o motivo sem quota), apagar o rascunho (confirmação), arquivar o modelo.
- **SendProgramSheet** (client) — botão fixo «Enviar a {aluno}» / «Enviar atualização» e a folha Enviar com 2/4/6/8/12 semanas ou sem prazo (4 escolhidas) e a data no fuso do aluno; uma atualização só pede o prazo se o anterior já chegou. Desligado com o motivo sem treinos com exercícios. `mg-cprogram__*`.
- **UseModelSheet** (client) — «Usar com um aluno» no modelo aberto (folha com `StudentPicker`).
- **CoachDraftBar** — agora só para o programa do próprio aluno («Editar» / «Concluir edição» com o aviso ao aluno); enviar, prazo, pedir outro e apagar passaram para os dois acima.
- **ActionMenu** — itens podem ficar `disabled` com um `hint` (o motivo).
- **MuscleVolume** — `done` opcional: coluna «Feito» (últimos 7 dias do aluno) ao lado do planeado.
- **WorkoutItems / WorkoutItemRow** — `coachSwaps`: o pedido de troca do aluno aparece na linha do exercício com Aprovar/Recusar (`TodoSwapActions`).


## R65 — Mensagens do coach
- **ConversationList** (client) — separador Conversas de `/coach/inbox`: linhas já ordenadas no servidor (`sortConversations` em `src/lib/coach/inbox.ts`: por ler primeiro, depois as mais recentes, quem não tem mensagens no fim), procura sem acentos, hora no fuso de quem vê (`messageWhen`: hora hoje, «ontem», dia da semana até 6 dias, depois a data). `mg-inbox__*`.
- **CoachChat** — separadores de dia, «Lida» só na última mensagem vista e «Enviada» na última por ler (`receiptFor`), o treino citado liga à conversa do treino (R55), tocar numa mensagem da outra pessoa (foto incluída, também com teclado e leitor de ecrã) abre a folha Copiar / Ver foto / Denunciar; abre nas últimas mensagens e mostra «Mensagens novas» a quem está a ler as antigas; o campo fica por cima do teclado do iPhone (`useKeyboardInset`, `src/lib/use-keyboard-inset.ts`). Mantém foto, limite diário, atualização automática, moderação, mensagem escondida e só leitura no fim.
- **TicketReply** — campo fixo em baixo, como no chat, com «Marcar como resolvida» por cima (`mg-ticket-dock`). A dúvida aberta tem no topo o exercício e a última vez que o aluno o fez, com ligação ao histórico (`mg-ticket-top`).
- **TicketList** — fica só para «As minhas dúvidas» do aluno; o coach vê as dúvidas no separador Dúvidas das Mensagens.

## R69 — Ranking e Amigos
- Página `/ranking` (server, `ranking.css`): ligas `mg-rank__leagues`, `__league`, `--on`; cartão `mg-rank__card`, `__card-head`, `__mine`, `__me`; pódio `mg-rank__podium`, `__step`, `--first`, `--side`, `--me`, `__step-badge`; lista `mg-rank__list`, `__row`, `--me`, `__pos`, `__xp`. Lógica em `src/lib/social/ranking-view.ts` (`podiumSplit`, `myStanding`, `repeatedNames`).
- **FriendSearch** (client, `social.css`) — pesquisa de Amigos ao vivo com `?q=` sem JavaScript; com pesquisa, os resultados tomam o lugar do resto da página. `mg-friends__search`, `--hi`, `__clear`, `__list`, `__row`, `__who`, `__name`, `__handle`.
- **FriendStateButton** (client, `social.css`) — Adicionar / Responder / Pedido enviado / Amigos (`friendStateOf` em `src/lib/social/friend-state.ts`). `mg-friends__btn`, `__answer`, `__state`.

## R70 — Treinos marcados
- **BottomSheet** (client, `bottom-sheet.css`) — folha genérica (`dialog.mg-body-sheet` com `showModal()`): título, fechar, Escape, página por trás inerte, `footer` fixo em baixo (`mg-bottom-sheet__footer`). Controlada por `open`/`onClose`.
- **InviteRow** (server, `social.css`) — linha de treino marcado: dia, título com o ícone do tipo, hora, local, quem marcou, quantos vão e o estado; `actions` por baixo. `mg-invites__*`.
- **InviteAnswer** (client) — «Vou» e «Não posso» (lista e treino aberto).
- **InvitesMapView** (client) — mapa com pinos por tipo; o pino tocado mostra as linhas por baixo; lista completa fechada para teclado.
- **InviteActions** — passou a ser só o botão principal (`inviteAction` em `src/lib/social/invite-view.ts`) ou o motivo (`mg-invite-block`). **InviteMenu** (client) — «…» com «Cancelar o treino» (anfitrião). **RequestButtons** ganhou `full`.
- **InviteMap** — pinos com `type` (ícone do treino, `mg-map-pin__icon`) e `onPick` (em vez de abrir o treino).
- **InviteForm** — linhas Quando / Onde / Convidar amigos (`mg-invite-form__row`) que abrem folhas, «Mais opções» fechado, motivo junto do botão (`mg-invite-form__why`).

## R71 — Grupos
- **GroupMenu** (client) — «…» do grupo: dono edita e tira pessoas (folha `BottomSheet` com a lista); membros saem. Lógica pura em `src/lib/social/groups.ts` (`goalProgress`, `stepGoal`, `GOAL_STEP`, `topWithMe`, `groupAccess`).
- **GroupForm** — valor da meta com − e + (`mg-goal-stepper`, `__btn`, `__input`); «Grupo público» passou para depois da meta.
- **GroupActions** — ficou com Entrar e Convidar (Sair passou para o GroupMenu).
- Páginas: `mg-groups`, `__section`, `__list`, `__row`, `__name`, `__meta`, `__progress`, `__bar`, `__fill`, `__mine`; `mg-group-head`; `mg-group-week__row`, `--me`, `__value`, `__met`, `__gap`.

## R72 — Exercícios: lista, escolher e criar
- **ExerciseList** (client, `ex-list.css`: `mg-ex-browse`, `mg-ex-row__chevron`) — pesquisa, Biblioteca / «Os meus, N» (`?tab=mine`), filtros, «Feitos há pouco» (só Biblioteca sem pesquisa nem filtros) e todos de A a Z; repõe pesquisa, filtros, «Mostrar mais» e a posição ao voltar de um exercício (sessionStorage). Exporta `ExerciseRow` e `useExerciseMeta`.
- **ExerciseFilters** (client, `mg-ex-filters__chip`, `--on`, `__value`, `__options`) — três botões que abrem uma `BottomSheet` com «Todos» e as opções que existem, uma de cada vez; o botão da folha diz quantos vão aparecer.
- Lógica pura em `src/lib/fitness/exercise-browse.ts` (`pickRecent`, `recentBest`, `filterOptions`, `applyFilters`, `pickerGroups`, `toggleOrdered`); consulta única `recentExerciseRows` em `queries.ts`; action `recentExerciseIds` para o seletor.
- `BottomSheet` passou a fechar só com o seu próprio `close` (uma folha dentro de outra não fecha a de baixo).

## R73 — Exercício aberto
- **ExerciseHero** (`ExerciseDetail.tsx`, `ex-detail.css`: `mg-ex-hero`, `__photos`, `__photo`, `__name`, `__summary`) — fotos que se deslizam (scroll-snap; «foto n de N» no texto alternativo), nome e músculo principal com equipamento.
- **ExerciseHowTo** — passou a «Como se faz» fechado (`mg-guide--collapsible`) com «N passos»; só os passos (as fotos estão no topo).
- **ExerciseDetail** — «Detalhes» fechado (`mg-guide--collapsible`), só as etiquetas; já não leva as ações.
- **ExerciseHistory** — uma linha por dia (`mg-ex-history__day`, `__summary`, `__text`, `__line`, `__chevron`) que abre as séries; o primeiro aberto; `ShowMore` com cinco. Mesmo bloco na vista do coach.
- **ExerciseRecords** — `mg-ex-records__bests`, `__best`, `__trophy`, `__label`, `__big`, `__reps`, `__title`, `__list`, `__what`; recordes por peso com `ShowMore` («Ver todos»).
- **ExerciseProgressChart** — `mg-ex-chart__now`, `__value`, `__delta`, `__delta--up`: valor atual e diferença para a primeira sessão (`progressDelta`).
- **ShowMore** (client, `ui/ShowMore.tsx`, `mg-show-more`) — lista com os primeiros N e «Ver mais (n)».
- **AddToWorkout** — botão à vista (`mg-ex-action`) que abre uma `BottomSheet` com os treinos por programa (`mg-add-to-workout__program`, `__title`, `__option`); abre também pelo evento `mg-ex:add-to-workout`.
- **ExerciseMenu** (client) — «…» do exercício com as ações de `exerciseMenu` (`src/lib/fitness/exercise-view.ts`); dispara os eventos que `AddToWorkout`, `NotesCard` (`openEvent`, `hideEmpty`), `MoveHistory` e `DoubleLoadHistory` (`openEvent`) ouvem.
- `ActionMenu`: um item com `hint` mostra a explicação por baixo do nome.

## R74 — Novo programa em folha
- **ProgramStartSheet** (client, `programs-home.css`: `mg-new-program`, `__back`, `__form`, `__templates`) — botão «Novo programa» (`#novo-programa`, `data-tour="new-program"`) e `BottomSheet` com «Começar do zero» (nome, descrição, tipo segmentado; abre o programa vazio), «Usar um modelo» (nome, treinos e descrição; cria a cópia) e «Criar com IA» só com a IA de utilizador oferecida. Com uma só forma, abre-a logo. Abre também por `#novo-programa` e pelo evento `mg:new-program` (o «+» de Treinos). Lógica pura em `src/lib/fitness/new-program.ts` (`newProgramOptions`, `directStep`, `newProgramCopy`).
- **ProgramsCreateSheet** — «Novo programa» abre a folha pelo evento; a frase vem de `newHintBy.*` (só fala do que a pessoa pode usar).
- **ProgramForm** — fica para editar (`?edit=1`), como antes.

## R75 — Perguntas antes da IA (coach)
- **CoachBriefForm** (client, `coach-brief.css`: `mg-brief__rows`, `__row`, `__row-why--changed`, `__radio`, `__tag`, `__sheet`, `__chips--days`, `__count-row`, `__tags`, `__tagbtn`, `__max`, `__bar`, `__foot`) — refeito segundo `ScreenPedidoIA`: cinco linhas (divisão, treinos, minutos, ênfase, músculos) com o valor e o porquê; cada uma abre uma `BottomSheet` com as opções, a sugestão marcada, «Voltar à sugestão» quando difere e «Guardar». O que mudou diz «Mudado por ti» e lembra a sugestão. Músculos até 5 (mapa e etiquetas com ×, «N de 5», aviso ao 6.º). Notas para a IA (500). «Gerar rascunho» fixo em baixo com o motivo quando está desligado e as gerações do mês. Sair com respostas por gerar pede confirmação (`useLeaveGuard`). Lógica pura em `src/lib/coach/brief-edit.ts` (`liveSuggestion`, `changedFields`, `briefDirty`, `withDays`, `splitPreview`, `minuteOptions`, `toggleFocus`, `generateBlock`).
- Página `/coach/students/[id]/generate`: «Programa para {nome}» com ‹ (R59), cartão do pedido em curso com «Ver» (Programas), anamnese com o estado, aviso de saúde, depois o formulário.

## R76 — Programa do coach: mudanças logo e aluno a treinar
- Programa aberto do coach (`programs/[id]`): por baixo de «Enviado a…», a frase `coach.programs.sentHint` (`mg-cprogram__hint`). Aviso `mg-cprogram__live` («{nome} está a treinar agora…») no programa e no treino quando há uma sessão por terminar desse programa/treino há menos de 4 horas (programa enviado pelo coach ou o do aluno em modo de edição).
- **WorkoutItems** / **WorkoutItemRow** — prop `liveConfirm` / `confirmRemove`: com o aluno a treinar, retirar ou trocar um exercício pede confirmação. Lógica pura em `src/lib/coach/live.ts` (`liveSession`, `sessionExerciseOrder`); consulta em `src/lib/coach/live-server.ts` (`liveTraining`).

## R79 — Conquistas
- **LevelHero** — topo das Conquistas: emblema do nível em grande (número só por cima da arte que não o traz), barra, «374 de 600 XP. Faltam 226 para o nível 7», semanas seguidas. `mg-level-hero`.
- **AchievementsTabs** (client) — Emblemas, Força e Ranking (`?view=`), trocados com `router.replace` (fora do histórico do ‹). Usa `SegmentedControl`. `mg-ach-tabs`.
- **BadgeSections** (client) — «Ganhos» (do mais recente, com a data, «4 de 12») e «A seguir» (do mais perto, «758 de 1000»); tocar abre a folha do emblema (`BottomSheet`): arte grande, como se ganha, data e «Partilhar» ou progresso e o que falta. `mg-ach-badges`, `mg-ach-badge`, `mg-badge-sheet`.
- **CelebrationScreen** (client) — ecrã inteiro de celebração partilhado por `BadgeCelebration` (um a um, «Seguinte, mais N»), `LeagueWinCelebration` e `CheerCelebration`: confetes prata e azul só na faixa de cima, parados com movimento reduzido; sem emojis. `mg-celebrate`.
- **StrengthRow** ganhou `href` e `title` (nome do exercício por cima, nas Conquistas; ali leva ao exercício). **ShareLevelsToggle** passa a trazer a frase por baixo («Só tu vês» quando desligado), igual no Eu e nas Conquistas.
- Página `/achievements`: `mg-ach`, `mg-ach-xp` (De onde vem o XP, fechado com o total), `mg-ach-card`, `mg-ach-strength`, `mg-ach-wins`, `mg-ach-share` (CSS em `achievements.css`).


## R81 — Definições em lista
- **SettingsFrame** (client) — enquadra as Definições: no telemóvel, a lista em `/settings` e cada página sozinha; no computador (≥ 960 px), a lista à esquerda e a página à direita. Em `/settings` passa as âncoras antigas (`#coach`…) para a página nova (`settingsAnchorTarget`). `mg-settings-frame`.
- **SettingsList** — a pessoa em cima (foto, nome, email, Premium; abre Conta), Administração (admin, com `AdminSwitchLink`), Coach, Treino, App, Privacidade, Ajuda, «Terminar sessão» e a versão. Linhas por conta em `settingsGroups`. `mg-set-list`, `mg-set-person`.
- **SettingsRow / SettingsRowBody / SettingsGroup** — linha que abre uma página (ícone, nome, nota, valor atual, ›); o miolo serve também dentro de outros links e botões; grupo com título pequeno. O valor passa para baixo com texto grande. `mg-set-row`, `mg-set-group`.
- **SettingsPage** — cabeçalho ‹ Definições (R59) e corpo de cada página. `mg-set-page`.
- **SettingsSwitch** (client) — interruptor que guarda logo nos campos que já existiam (descanso, ecrã, amigos, lembretes do coach, ranking, força no perfil, retrospetiva); se falhar, volta e diz porquê (`saveOptimistic`). Usa `CheckChip`, que ganhou `hint`.
- **ChoiceList** (client) — escolha única com ✓ que guarda logo; **AppearanceChoice** (Igual ao iPhone / ao sistema), **LanguageChoice** (textos mudam sem recarregar). `mg-set-choice`.
- **TimezonePicker** (client) — linha do fuso (cidade e GMT) que abre uma folha com pesquisa. `mg-set-tz`.
- **DevicePushCard** (client) — estado dos avisos deste dispositivo (ligadas, «Ligar», bloqueadas com explicação, guia do iPhone, sem suporte) e «Instalar a app». **PushStatusValue** dá o mesmo estado à linha da lista; ambos com `usePushState`. `mg-set-device`.
- **AccountPanel** — Conta: nome (Guardar), email e palavra-passe em linhas que abrem, plano (o pedido de Premium), terminar em todos os dispositivos, apagar.
- **TrainingPrefsForm** passa a guardar cada escolha logo e mostra o descanso guardado fora dos quatro valores como quinta opção. Saíram **SettingsNav** e **FriendWorkoutsToggle** (o interruptor vive agora em Notificações).

## R82 — Definições: privacidade, consentimentos, coach e apagar
- **BlockedList** (client) — pessoas bloqueadas com «Desbloquear» (o `blockUser` de sempre); sai logo da lista e volta se falhar. `mg-set-blocked`.
- **ConsentRow** (client) — consentimento na lista («Dado» / «Não dado») que abre numa folha o cartão de sempre (data, «Retirar», apagar as pesagens) e o texto completo; `#health` e `#ai` abrem a folha certa. `mg-set-consent`.
- **DeleteAccountDialog** passa a ser uma linha vermelha que abre uma folha (`BottomSheet`): o que se perde, exportar, palavra-passe e a palavra; o botão só acende com tudo certo (`deleteReady`). `#delete` abre-a logo.
- **CoachApplyCard** conta as letras da bio («74 de 400 letras») e, já verificado, deixa de convidar a pedir a verificação; **CoachGalleryForm** mostra «3 de 4». Saiu **CoachReminderMute** (agora `SettingsSwitch` «O coach lembra-te de treinar», em Coach e em Notificações).

## R83 — Administração: a casa nova (só pt-PT)
- **AdminNav** (reescrito) — cinco separadores (Início, Pessoas, Coaches, Avisos, Mais) com as classes da `BodyNav` (cápsula em baixo); no computador (≥960 px) passa para uma coluna à esquerda com «Administração» e «Voltar à app». Os endereços antigos acendem o seu separador (`adminTabFor` em `src/lib/admin/home.ts`). Contador de «Por tratar» no Início.
- **AdminSheetRow / AdminSheetButton** (client) — linha das Definições (`mg-set-row`) ou botão redondo do cabeçalho que abre uma `BottomSheet` com o formulário de sempre. O ícone vem já desenhado do servidor. `mg-admin-sheet`.
- **useAdminConfirm** (client) — confirmação em folha (foco preso, Esc = Cancelar) para o que muda a app para toda a gente ou não se desfaz; substitui todos os `window.confirm` do admin e acrescenta-se a Funcionalidades e à Configuração. `mg-admin-confirm`.
- **AdminCoachReview** (client) — coach por verificar: país e há quantos dias espera, documento por link privado, «Recusar» (folha com o motivo) e «Aprovar». `mg-admin-review`.
- **AdminCoachSignupLinks** ganha `mode` (`create` no «+», `list` nas folhas de convites). **AdminConfigForm** marca «Alterado» o que difere da origem.
- Linhas, grupos e cabeçalhos reutilizam `SettingsRow`/`SettingsGroup` e `BodyHeader`. CSS novo no fim de `admin.css` (`mg-admin-tile`, `mg-admin-week`, `mg-admin-find`, `mg-admin-chip`, `mg-admin-person`, `mg-admin-badge`, `mg-admin-who`, `mg-admin-count`).

## R84 — Administração: números e estado (só pt-PT)
- **Números** (`/admin/metrics`): `mg-admin-panel` com «Do registo ao hábito» (`mg-admin-funnel`, barra por passo) e «Quem volta» (`mg-admin-cohort`, célula com a cor pela percentagem via `--p`; traço = semana por acabar). DAU, WAU, MAU e stickiness com explicação (`mg-admin-explain`).
- **Traduções dos exercícios** (`/admin/translations`): lista numerada (`mg-admin-rank`) por língua.
- **Estado** (`/admin/status`): linhas com ponto e estado (`mg-admin-status`, `--ok/--warn/--fail/--none/--off`); «Sem dados» com ponto vazio.
- Lógica pura em `src/lib/admin/numbers.ts`; consultas em `numbers-server.ts` (funil, semanas e traduções guardados uma hora); sinais em `health.ts`.

## R85 — Administração: histórico, avisos e denúncias (admin só pt-PT)
- **AdminReportHandle** (client) — «Está tudo bem» / «Tratar» numa denúncia; folha «Tratar a denúncia» com as opções (`mg-admin-option`), a regra, a duração (`mg-admin-chip`) e confirmação antes de suspender. Na auto-lesão: «Já contactei a pessoa» primeiro e «Outras medidas». A página põe cada conteúdo num cartão `mg-admin-report` (`--care` na auto-lesão).
- **BroadcastComposer** (client) — escrever um aviso: línguas em `SegmentedControl`, contadores, pré-visualização no telemóvel (`mg-admin-phone`), público com contagem ao vivo, página da lista, agora ou marcado, «Teste para mim» e «Enviar a todos». `mg-admin-compose`.
- **BroadcastCancel** (client) — cancelar um aviso marcado, na lista «Avisos enviados» (`mg-admin-broadcasts`).
- **AdminLiftSuspension** (client) — levantar a suspensão na ficha (linha «Comunidade»).
- **Histórico do admin** (`/admin/history`, servidor) — lista `mg-admin-history` com o que foi feito, a quem, o antes e o depois, quem e quando; paginada (`mg-admin-pager`).
- **useAdminConfirm** ganha `cancel` (texto do botão que recusa, ex.: «Não avisar»), usado em **AdminRequestStatus** para «Avisar quem pediu?».
- **ModerationNotice** (servidor) e **ModerationSeenButton** (client) — no topo do Feed: a suspensão (até quando e porquê, o que continua a poder fazer) e os avisos de conteúdo escondido por ver, com «Entendi». `mg-moderation` em `social.css`. Textos em `moderation.*` nas três línguas.
- Sai **ReportActions** (substituído por AdminReportHandle).

## R86 — Treino
- **ExerciseHeader** — o nome também abre o exercício (`mg-ex-header__name-link`) e a linha da série junta a meta do plano (`mg-ex-header__goal`, chaves `fitness.guided.targetRange/targetReps/targetSec`). `targetKey` escolhe a frase.

## R87 — Treino e exercício
- **SessionPanel** — no recorde, `PrTrophy` com `fresh` ao lado do texto e `mg-panel__glow` (brilho dourado, uma vez por série guardada).
- **GuidedSet** — «Salvar série» dentro de `mg-guided-set__save-bar` (barra presa em baixo com fundo e esbatido).
- **PostCarousel** ganha `label` e `className`; **ExerciseHero** usa-o com duas ou mais fotos (`mg-ex-hero__carousel`, 4:3).

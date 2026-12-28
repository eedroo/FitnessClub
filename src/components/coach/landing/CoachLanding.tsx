import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Bell, CalendarCheck, ChevronDown, ClipboardList, Dumbbell, FileText, HeartHandshake, ListChecks, LockKeyhole, MessageCircle, Sparkles, UserPlus } from 'lucide-react';
import Link from '@/components/ui/Link';
import { DEMO_START } from '@/lib/coach/landing-demo';
import { LandingMotion } from './LandingMotion';
import { LandingCta } from './LandingCta';
import { DemoPhone } from './DemoPhone';
import { CoachLiveDemo } from './CoachLiveDemo';
import { CoachFlowScene } from './CoachFlowScene';

const NOTES = [
  { id: 'n1', icon: Bell },
  { id: 'n2', icon: MessageCircle },
  { id: 'n3', icon: UserPlus },
] as const;
const MESS = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'] as const;
const RESULT = [
  { id: 'r1', icon: ClipboardList },
  { id: 'r2', icon: Dumbbell },
  { id: 'r3', icon: MessageCircle },
  { id: 'r4', icon: FileText },
] as const;
const SMALL = [
  { id: 'review', icon: CalendarCheck },
  { id: 'library', icon: Dumbbell },
  { id: 'forms', icon: ListChecks },
  { id: 'days', icon: HeartHandshake },
] as const;
const FAQ = ['cost', 'doc', 'student', 'train'] as const;

/**
 * Página de apresentação do convite para coach (R66): leva quem abre o link da promessa à ação, por cenas —
 * abertura, tudo espalhado → tudo junto, demonstração, os dois lados, funcionalidades, começar, conta.
 */
export async function CoachLanding({ view, token }: { view: 'login' | 'accept'; token: string }) {
  const [t, tc] = await Promise.all([getTranslations('coach.landing'), getTranslations('common')]);
  const login = view === 'login';
  return (
    <LandingMotion>
      <header className="mg-clp__nav">
        <a href="#main" className="mg-clp__brand">
          <Image src="/icons/icon-192.png" width={32} height={32} alt="" priority />
          <span>{tc('appName')}</span>
        </a>
        <a href="#demo" className="mg-clp__nav-link">
          {t('nav.try')}
        </a>
        <span className="mg-clp__nav-cta">
          {login ? (
            <Link href="/register" className="mg-btn mg-btn--ghost">
              {t('nav.create')}
            </Link>
          ) : (
            <a href="#conta" className="mg-btn mg-btn--ghost">
              {t('nav.accept')}
            </a>
          )}
        </span>
        <span className="mg-clp__progress" aria-hidden="true" />
      </header>

      <main id="main">
        <section className="mg-clp__hero" data-scene="hero">
          <div className="mg-clp__hero-pin">
            <div className="mg-clp__hero-copy">
              <p className="mg-clp__kicker">{t('hero.kicker')}</p>
              <h1 className="mg-clp__h1">
                <span className="mg-clp__line">
                  <span>{t('hero.line1')}</span>
                </span>{' '}
                <span className="mg-clp__line">
                  <span>{t('hero.line2')}</span>
                </span>
              </h1>
              <p className="mg-clp__lead">{t('hero.lead')}</p>
              <div className="mg-clp__actions">
                <a href="#demo" className="mg-btn mg-btn--primary">
                  {t('hero.cta')}
                </a>
                {login && (
                  <Link href="/login" className="mg-btn mg-btn--subtle">
                    {t('hero.login')}
                  </Link>
                )}
              </div>
            </div>
            <div className="mg-clp__hero-art">
              <div className="mg-clp__tilt">
                <DemoPhone state={DEMO_START} still />
              </div>
              {NOTES.map(({ id, icon: Icon }) => (
                <div key={id} className={`mg-clp__note mg-clp__note--${id}`} aria-hidden="true">
                  <Icon size={20} strokeWidth={1.75} />
                  <span>
                    <strong>{t(`hero.${id}.t`)}</strong>
                    <small>{t(`hero.${id}.s`)}</small>
                  </span>
                </div>
              ))}
            </div>
            <p className="mg-clp__hint" aria-hidden="true">
              {t('hero.scroll')}
              <ChevronDown size={18} />
            </p>
          </div>
        </section>

        <section className="mg-clp__mess" data-scene="mess">
          <div className="mg-clp__mess-pin">
            <h2 className="mg-clp__mess-title">
              <span className="mg-clp__before">{t('mess.before')}</span> <span className="mg-clp__after">{t('mess.after')}</span>
            </h2>
            <div className="mg-clp__orbit" aria-hidden="true">
              {MESS.map((id, i) => (
                <span key={id} className={`mg-clp__scrap mg-clp__scrap--${i + 1}`}>
                  {t(`mess.${id}`)}
                </span>
              ))}
              <span className="mg-clp__core">
                <Image src="/icons/icon-192.png" width={96} height={96} alt="" />
              </span>
            </div>
            <ul className="mg-clp__result" role="list">
              {RESULT.map(({ id, icon: Icon }) => (
                <li key={id}>
                  <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                  {t(`mess.${id}`)}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mg-clp__demo" id="demo" data-scene="demo" data-theme="light">
          <div className="mg-clp__wrap">
            <header className="mg-clp__head" data-reveal>
              <h2 className="mg-clp__h2">{t('demo.title')}</h2>
              <p className="mg-clp__lead">{t('demo.lead')}</p>
            </header>
            <CoachLiveDemo />
          </div>
        </section>

        <section className="mg-clp__flow">
          <CoachFlowScene />
        </section>

        <section className="mg-clp__more">
          <div className="mg-clp__wrap">
            <h2 className="mg-clp__h2" data-reveal>
              {t('more.title')}
            </h2>
            <div className="mg-clp__bento">
              <article className="mg-clp__tile mg-clp__tile--alert" data-reveal>
                <div className="mg-clp__weeks" aria-hidden="true">
                  {[
                    [0, 1, 1, 0, 1, 0, 1],
                    [1, 0, 1, 0, 1, 1, 0],
                    [0, 1, 0, 0, 0, 0, 0],
                  ].map((w, r) => (
                    <span key={r} data-low={r === 2 || undefined}>
                      {w.map((d, i) => (
                        <i key={i} data-on={d || undefined} />
                      ))}
                    </span>
                  ))}
                </div>
                <h3>{t('more.alert.t')}</h3>
                <p>{t('more.alert.x')}</p>
              </article>
              <article className="mg-clp__tile mg-clp__tile--ai" data-reveal>
                <div className="mg-clp__typed" aria-hidden="true">
                  <small>
                    <Sparkles size={14} /> {t('more.ai.badge')}
                  </small>
                  <p>
                    {t('more.ai.typed')
                      .split(' ')
                      .map((w, i) => (
                        <span key={i} style={{ transitionDelay: `${300 + i * 70}ms` }}>
                          {w}{' '}
                        </span>
                      ))}
                  </p>
                </div>
                <h3>{t('more.ai.t')}</h3>
                <p>{t('more.ai.x')}</p>
              </article>
              {SMALL.map(({ id, icon: Icon }) => (
                <article key={id} className="mg-clp__tile" data-reveal>
                  <Icon size={26} strokeWidth={1.75} aria-hidden="true" />
                  <h3>{t(`more.${id}.t`)}</h3>
                  <p>{t(`more.${id}.x`)}</p>
                </article>
              ))}
              <article className="mg-clp__tile mg-clp__tile--wide" data-reveal>
                <LockKeyhole size={26} strokeWidth={1.75} aria-hidden="true" />
                <div>
                  <h3>{t('more.photos.t')}</h3>
                  <p>{t('more.photos.x')}</p>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="mg-clp__start">
          <div className="mg-clp__wrap">
            <h2 className="mg-clp__h2" data-reveal>
              {t('start.title')}
            </h2>
            <ol className="mg-clp__path" role="list" data-reveal>
              {(['s1', 's2', 's3'] as const).map((s, i) => (
                <li key={s}>
                  <span className="mg-clp__path-n" aria-hidden="true">
                    {i + 1}
                  </span>
                  <h3>{t(`start.${s}.t`)}</h3>
                  <p>{t(`start.${s}.x`)}</p>
                </li>
              ))}
            </ol>
            <div className="mg-clp__faq" data-reveal>
              <h2 className="mg-clp__h3">{t('start.faqTitle')}</h2>
              <div>
                {FAQ.map((k) => (
                  <details key={k}>
                    <summary>
                      {t(`start.faq.${k}.q`)}
                      <ChevronDown size={20} aria-hidden="true" />
                    </summary>
                    <p>{t(`start.faq.${k}.a`)}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="mg-clp__final" data-scene="final">
          <span className="mg-clp__final-anchor" id="conta" />
          <div className="mg-clp__final-pin">
            <div className="mg-clp__portal" aria-hidden="true" />
            <div className="mg-clp__final-copy">
              <Image src="/icons/icon-192.png" width={72} height={72} alt="" />
              <h2 className="mg-clp__h1">{login ? t('final.title') : t('final.acceptTitle')}</h2>
              <p className="mg-clp__lead">{login ? t('final.text') : t('final.acceptText')}</p>
              <LandingCta view={view} token={token} />
            </div>
            <footer className="mg-clp__footer">
              <Link href="/terms">{t('final.terms')}</Link>
              <Link href="/privacy">{t('final.privacy')}</Link>
            </footer>
          </div>
        </section>
      </main>
    </LandingMotion>
  );
}

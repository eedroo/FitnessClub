import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';
import { Activity, CloudOff, Dumbbell, Flag, Heart, LineChart, ListChecks, LockKeyhole, TrendingUp, Trophy, Users } from 'lucide-react';
import Link from '@/components/ui/Link';
import { isAppLocale } from '@/i18n/locales';
import { formatLongDate, type DateISO } from '@/lib/dates';
import { listPosts } from '@/lib/blog/content';
import { getConfig } from '@/lib/config/server';
import { coachIsOn } from '@/lib/home/coach-on';
import { CLUB_SETS, CLUB_START } from '@/lib/home/club-demo';
import { SITE_SECTIONS } from '@/lib/home/site';
import { LandingMotion } from '@/components/coach/landing/LandingMotion';
import { LandingBento, LandingDemo, LandingFinal, LandingHeader, LandingHero, LandingMess, LandingStart } from '@/components/coach/landing/LandingParts';
import { ClubDemoPhone } from './ClubDemoPhone';
import { ClubLiveDemo } from './ClubLiveDemo';
import { CommunityScene } from './CommunityScene';
import { GrowthScene } from './GrowthScene';
import { HomeJsonLd } from './HomeJsonLd';
import { HomePlans } from './HomePlans';
import { LeagueClimbScene } from './LeagueClimbScene';
import { SiteFooter } from './SiteFooter';

const FAQ = ['free', 'store', 'offline', 'data', 'ai', 'ranking', 'languages', 'beta'] as const;
const DONE = { ...CLUB_START, sets: CLUB_SETS, finished: true, shared: true };

/**
 * Home pública (`/start`, R80), nas cenas das páginas de convite: o clube antes do registo de treinos. Quem já tem sessão
 * vai direto para a app. Só mostra o que existe: a IA e o coach aparecem conforme estão ligados no admin.
 */
export async function HomeLanding() {
  const [t, tc, raw, cfg, coach] = await Promise.all([getTranslations('landing'), getTranslations('common'), getLocale(), getConfig(), coachIsOn()]);
  const locale = isAppLocale(raw) ? raw : 'pt-PT';
  const posts = listPosts(locale).slice(0, 3);
  const ai = cfg.ai.usersEnabled;
  const faq = FAQ.filter((k) => k !== 'ai' || ai).map((k) => ({ q: t(`faq.${k}.q`), a: t(`faq.${k}.a`) }));
  const small = [
    { id: 'offline', icon: CloudOff },
    { id: 'programs', icon: ListChecks },
    { id: 'library', icon: Dumbbell },
    { id: 'activities', icon: Activity },
  ] as const;
  const join = (
    <Link href="/register" className="mg-btn mg-btn--primary">
      {t('cta')}
    </Link>
  );
  return (
    <LandingMotion>
      <HomeJsonLd name={tc('appName')} description={t('hero.lead')} locale={locale} faq={faq} />
      <LandingHeader appName={tc('appName')}>
        <nav className="mg-home-nav" aria-label={t('nav.label')}>
          {SITE_SECTIONS.map((s) => (
            <a key={s} href={`#${s}`}>
              {t(`nav.${s}`)}
            </a>
          ))}
          <Link href="/blog">{t('footer.blog')}</Link>
        </nav>
        <Link href="/login" className="mg-home-nav__login">
          {t('enter')}
        </Link>
        <Link href="/register" className="mg-btn mg-btn--primary mg-home-nav__cta">
          {t('cta')}
        </Link>
      </LandingHeader>
      <main id="main" className="mg-home">
        <LandingHero
          kicker={t('hero.kicker')}
          lines={[t('hero.line1'), t('hero.line2')]}
          lead={t('hero.lead')}
          scroll={t('hero.scroll')}
          actions={
            <div className="mg-clp__actions">
              {join}
              <a href="#demo" className="mg-btn mg-btn--ghost mg-clp__login">
                {t('hero.see')}
              </a>
            </div>
          }
          phone={
            <div className="mg-home__fan">
              <ClubDemoPhone state={{ ...DONE, screen: 'ranking' }} still />
              <ClubDemoPhone state={CLUB_START} still />
              <ClubDemoPhone state={{ ...DONE, screen: 'feed' }} still />
            </div>
          }
          notes={[
            { icon: Trophy, title: t('hero.n1.t'), sub: t('hero.n1.s') },
            { icon: Heart, title: t('hero.n2.t'), sub: t('hero.n2.s') },
            { icon: Flag, title: t('hero.n3.t'), sub: t('hero.n3.s') },
          ]}
        />
        <LandingMess
          before={t('mess.before')}
          after={t('mess.after')}
          scraps={(['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'] as const).map((k) => t(`mess.${k}`))}
          result={[
            { icon: Dumbbell, label: t('mess.r1') },
            { icon: Users, label: t('mess.r2') },
            { icon: Trophy, label: t('mess.r3') },
            { icon: LineChart, label: t('mess.r4') },
          ]}
        />
        <LandingDemo title={t('demo.title')} lead={t('demo.lead')}>
          <ClubLiveDemo />
        </LandingDemo>
        <LeagueClimbScene />
        <CommunityScene coach={coach} />
        <GrowthScene />
        <LandingBento
          title={t('more.title')}
          weeks={{
            rows: [
              [0, 1, 0, 1, 0, 0, 0],
              [0, 1, 0, 1, 0, 1, 0],
              [0, 1, 1, 0, 1, 0, 1],
            ],
            title: t('more.week.t'),
            text: t('more.week.x'),
          }}
          typed={{ icon: TrendingUp, badge: t('more.next.badge'), words: t('more.next.typed'), title: t('more.next.t'), text: t('more.next.x') }}
          small={small.map(({ id, icon }) => ({ icon, title: t(`more.${id}.t`), text: t(`more.${id}.x`) }))}
          wide={{ icon: LockKeyhole, title: t('more.privacy.t'), text: t('more.privacy.x') }}
        />
        {cfg.paywall.enabled && <HomePlans paywall={cfg.paywall} ai={ai} />}
        <LandingStart title={t('start.title')} steps={(['s1', 's2', 's3'] as const).map((s) => ({ title: t(`start.${s}.t`), text: t(`start.${s}.x`) }))} faqTitle={t('faqTitle')} faq={faq}>
          <div className="mg-home__install" data-reveal>
            <h2 className="mg-clp__h3">{t('installTitle')}</h2>
            <p className="mg-clp__lead">{t('installLead')}</p>
            {(['ios', 'android'] as const).map((k) => (
              <div key={k} className="mg-clp__tile">
                <h3>{t(`install.${k}.title`)}</h3>
                <p>{t(`install.${k}.body`)}</p>
              </div>
            ))}
          </div>
        </LandingStart>
        {posts.length > 0 && (
          <section className="mg-home__blog">
            <div className="mg-clp__wrap" data-reveal>
              <h2 className="mg-clp__h3">{t('blogTitle')}</h2>
              <ul className="mg-blog-list">
                {posts.map((p) => (
                  <li key={p.slug}>
                    <Link href={`/blog/${p.slug}`} className="mg-blog-card">
                      <span className="mg-blog-card__date">{formatLongDate(p.date as DateISO, locale)}</span>
                      <span className="mg-blog-card__title">{p.title}</span>
                      <span className="mg-blog-card__desc">{p.description}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href="/blog" className="mg-home__more">
                {t('blogMore')}
              </Link>
            </div>
          </section>
        )}
        <LandingFinal image={<Image src="/icons/icon-192.png" width={96} height={96} alt="" />} title={t('final.title')} text={t('final.text')}>
          <div className="mg-clp__actions">
            {join}
            <Link href="/login" className="mg-btn mg-btn--ghost mg-clp__login">
              {t('login')}
            </Link>
          </div>
        </LandingFinal>
      </main>
      <SiteFooter />
    </LandingMotion>
  );
}

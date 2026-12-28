import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Bell, CalendarCheck, ClipboardList, Dumbbell, FileText, HeartHandshake, ListChecks, LockKeyhole, MessageCircle, Sparkles, UserPlus } from 'lucide-react';
import Link from '@/components/ui/Link';
import { DEMO_START } from '@/lib/coach/landing-demo';
import { LandingMotion } from './LandingMotion';
import { LandingCta } from './LandingCta';
import { DemoPhone } from './DemoPhone';
import { CoachLiveDemo } from './CoachLiveDemo';
import { CoachFlowScene } from './CoachFlowScene';
import { LandingBento, LandingDemo, LandingFinal, LandingHeader, LandingHero, LandingMess, LandingStart } from './LandingParts';

/**
 * Página de apresentação do convite para coach (R66): leva quem abre o link da promessa à ação, por cenas —
 * abertura, tudo espalhado → tudo junto, demonstração, os dois lados, funcionalidades, começar, conta. As ações só
 * existem no fim (R67). `name`: a pessoa convidada, se o admin a tiver escrito ao criar o link.
 */
export async function CoachLanding({ view, token, name }: { view: 'login' | 'accept'; token: string; name: string | null }) {
  const [t, tc] = await Promise.all([getTranslations('coach.landing'), getTranslations('common')]);
  const login = view === 'login';
  const small = [
    { id: 'review', icon: CalendarCheck },
    { id: 'library', icon: Dumbbell },
    { id: 'forms', icon: ListChecks },
    { id: 'days', icon: HeartHandshake },
  ] as const;
  const finalKey = login ? 'final.title' : 'final.acceptTitle';
  return (
    <LandingMotion>
      <LandingHeader appName={tc('appName')} />
      <main id="main">
        <LandingHero
          kicker={name ? t('hero.kickerName', { name }) : t('hero.kicker')}
          lines={[t('hero.line1'), t('hero.line2')]}
          lead={t('hero.lead')}
          scroll={t('hero.scroll')}
          phone={<DemoPhone state={DEMO_START} still />}
          notes={[
            { icon: Bell, title: t('hero.n1.t'), sub: t('hero.n1.s') },
            { icon: MessageCircle, title: t('hero.n2.t'), sub: t('hero.n2.s') },
            { icon: UserPlus, title: t('hero.n3.t'), sub: t('hero.n3.s') },
          ]}
        />
        <LandingMess
          before={t('mess.before')}
          after={t('mess.after')}
          scraps={(['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'] as const).map((k) => t(`mess.${k}`))}
          result={[
            { icon: ClipboardList, label: t('mess.r1') },
            { icon: Dumbbell, label: t('mess.r2') },
            { icon: MessageCircle, label: t('mess.r3') },
            { icon: FileText, label: t('mess.r4') },
          ]}
        />
        <LandingDemo title={t('demo.title')} lead={t('demo.lead')}>
          <CoachLiveDemo name={name} />
        </LandingDemo>
        <section className="mg-clp__flow">
          <CoachFlowScene you={name} />
        </section>
        <LandingBento
          title={t('more.title')}
          weeks={{
            rows: [
              [0, 1, 1, 0, 1, 0, 1],
              [1, 0, 1, 0, 1, 1, 0],
              [0, 1, 0, 0, 0, 0, 0],
            ],
            low: 2,
            title: t('more.alert.t'),
            text: t('more.alert.x'),
          }}
          typed={{ icon: Sparkles, badge: t('more.ai.badge'), words: t('more.ai.typed'), title: t('more.ai.t'), text: t('more.ai.x') }}
          small={small.map(({ id, icon }) => ({ icon, title: t(`more.${id}.t`), text: t(`more.${id}.x`) }))}
          wide={{ icon: LockKeyhole, title: t('more.photos.t'), text: t('more.photos.x') }}
        />
        <LandingStart
          title={t('start.title')}
          steps={(['s1', 's2', 's3'] as const).map((s) => ({ title: t(`start.${s}.t`), text: t(`start.${s}.x`) }))}
          faqTitle={t('start.faqTitle')}
          faq={(['cost', 'doc', 'student', 'train'] as const).map((k) => ({ q: t(`start.faq.${k}.q`), a: t(`start.faq.${k}.a`) }))}
        />
        <LandingFinal
          image={<Image src="/icons/icon-192.png" width={72} height={72} alt="" />}
          title={name ? t(`${finalKey}Name`, { name }) : t(finalKey)}
          text={login ? t('final.text') : t('final.acceptText')}
          footer={
            <>
              <Link href="/terms">{t('final.terms')}</Link>
              <Link href="/privacy">{t('final.privacy')}</Link>
            </>
          }
        >
          <LandingCta view={view} token={token} />
        </LandingFinal>
      </main>
    </LandingMotion>
  );
}

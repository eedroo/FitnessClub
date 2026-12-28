import { getTranslations } from 'next-intl/server';
import { CloudOff, Dumbbell, LineChart, LockKeyhole, MessageCircle, Trophy, Users } from 'lucide-react';
import Link from '@/components/ui/Link';
import { Avatar } from '@/components/social/Avatar';
import { VerifiedBadge } from '@/components/coach/VerifiedBadge';
import { InviteChoice } from '@/components/coach/CoachInviteLanding';
import type { ConsentCoach } from '@/components/coach/CoachConsent';
import { shortName } from '@/lib/coach/short-name';
import { STUDENT_START } from '@/lib/coach/student-demo';
import { LandingMotion } from './LandingMotion';
import { CoachFlowScene } from './CoachFlowScene';
import { StudentDemoPhone } from './StudentDemoPhone';
import { StudentLiveDemo } from './StudentLiveDemo';
import { LandingBento, LandingDemo, LandingFinal, LandingHeader, LandingHero, LandingMess, LandingStart } from './LandingParts';

/**
 * Página do convite do coach para o aluno (R67, `/invite/<token>`), no mesmo desenho da do convite para coach e com o
 * nome, a foto, a bio e a galeria de quem convida. No fim, «Já tenho conta» / «Não tenho conta» abrem a animação
 * «o que muda com um coach», que já existia, e daí seguem para entrar ou criar conta.
 */
export async function StudentLanding({ coach }: { coach: ConsentCoach }) {
  const [t, ti, tl, tc] = await Promise.all([getTranslations('coach.studentLanding'), getTranslations('coach.invitePage'), getTranslations('coach.landing.final'), getTranslations('common')]);
  const name = shortName(coach.name);
  const p = { name };
  const small = [
    { id: 'offline', icon: CloudOff },
    { id: 'library', icon: Dumbbell },
    { id: 'records', icon: Trophy },
    { id: 'friends', icon: Users },
  ] as const;
  const gallery = coach.gallery ?? [];
  return (
    <LandingMotion>
      <LandingHeader appName={tc('appName')} />
      <main id="main">
        <LandingHero
          kicker={
            <span className="mg-clp__from">
              <Avatar name={coach.name} url={coach.avatarUrl} size={48} />
              <span>{t('hero.kicker', { name: coach.name })}</span>
            </span>
          }
          lines={[t('hero.line1'), name]}
          lead={t('hero.lead')}
          scroll={t('hero.scroll')}
          phone={<StudentDemoPhone coach={name} state={STUDENT_START} still />}
          notes={[
            { icon: Dumbbell, title: t('hero.n1.t'), sub: t('hero.n1.s', p) },
            { icon: MessageCircle, title: t('hero.n2.t', p), sub: t('hero.n2.s') },
            { icon: Trophy, title: t('hero.n3.t'), sub: t('hero.n3.s') },
          ]}
        />
        <LandingMess
          before={t('mess.before')}
          after={t('mess.after', p)}
          scraps={(['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'] as const).map((k) => t(`mess.${k}`))}
          result={[
            { icon: Dumbbell, label: t('mess.r1') },
            { icon: MessageCircle, label: t('mess.r2') },
            { icon: Trophy, label: t('mess.r3') },
            { icon: LineChart, label: t('mess.r4') },
          ]}
        />
        <LandingDemo title={t('demo.title')} lead={t('demo.lead')}>
          <StudentLiveDemo coach={name} />
        </LandingDemo>
        <section className="mg-clp__flow">
          <CoachFlowScene side="student" coach={name} />
        </section>
        <section className="mg-clp__coach">
          <div className="mg-clp__wrap mg-clp__coach-card" data-reveal>
            <Avatar name={coach.name} url={coach.avatarUrl} size={128} />
            <div>
              <h2 className="mg-clp__h2">{coach.name}</h2>
              {coach.verified && <VerifiedBadge label />}
              <p className="mg-clp__lead">{coach.bio || t('coach.noBio', p)}</p>
            </div>
          </div>
          {gallery.length > 0 && (
            <div className="mg-clp__wrap mg-clp__gallery" data-reveal>
              {gallery.map((url) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={url} src={url} alt="" loading="lazy" decoding="async" />
              ))}
            </div>
          )}
        </section>
        <LandingBento
          title={t('more.title')}
          weeks={{
            rows: [
              [0, 1, 0, 1, 0, 0, 0],
              [0, 1, 0, 1, 0, 1, 0],
              [0, 1, 1, 0, 1, 1, 0],
            ],
            title: t('more.week.t'),
            text: t('more.week.x', p),
          }}
          typed={{ icon: MessageCircle, badge: t('more.comment.badge', p), words: t('more.comment.typed'), title: t('more.comment.t'), text: t('more.comment.x', p) }}
          small={small.map(({ id, icon }) => ({ icon, title: t(`more.${id}.t`), text: t(`more.${id}.x`) }))}
          wide={{ icon: LockKeyhole, title: t('more.privacy.t'), text: t('more.privacy.x', p) }}
        />
        <LandingStart
          title={t('start.title')}
          steps={(['s1', 's2', 's3'] as const).map((s) => ({ title: t(`start.${s}.t`), text: t(`start.${s}.x`, p) }))}
          faqTitle={t('start.faqTitle')}
          faq={(['cost', 'data', 'install', 'leave'] as const).map((k) => ({ q: t(`start.faq.${k}.q`), a: t(`start.faq.${k}.a`, p) }))}
        />
        <LandingFinal
          image={<Avatar name={coach.name} url={coach.avatarUrl} size={96} />}
          title={t('final.title', p)}
          text={ti('choiceHint')}
          footer={
            <>
              <Link href="/terms">{tl('terms')}</Link>
              <Link href="/privacy">{tl('privacy')}</Link>
            </>
          }
        >
          <InviteChoice />
        </LandingFinal>
      </main>
    </LandingMotion>
  );
}

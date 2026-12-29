import { describe, expect, it } from 'vitest';
import { scriptAtStep } from '@/lib/coach/demo-script';
import { CLUB_SCRIPT, CLUB_START, CLUB_STEPS, CLUB_XP, clubReducer, clubStepFor, clubTab, clubXp } from './club-demo';

describe('demonstração da home', () => {
  it('só termina com as três séries e só partilha um treino terminado', () => {
    expect(clubReducer({ ...CLUB_START, sets: 2 }, { type: 'finish' }).finished).toBe(false);
    expect(clubReducer(CLUB_START, { type: 'share' }).shared).toBe(false);
    expect(clubReducer({ ...CLUB_START, sets: 3 }, { type: 'finish' })).toMatchObject({ finished: true, screen: 'done' });
  });
  it('o treino vale na liga o XP que o resumo mostra', () => {
    expect(clubXp(true) - clubXp(false)).toBe(CLUB_XP);
  });
  it('o guião passa por todos os passos por ordem e acaba com tudo feito', () => {
    expect([...new Set(CLUB_SCRIPT.map((c) => c.step))]).toEqual(CLUB_STEPS.map((_, i) => i));
    const end = CLUB_SCRIPT.reduce((s, c) => (c.act ? clubReducer(s, c.act) : s), CLUB_START);
    expect(end).toMatchObject({ screen: 'meet', finished: true, shared: true, going: true });
  });
  it('saltar para um passo deixa o telemóvel no estado certo', () => {
    expect(scriptAtStep(CLUB_SCRIPT, clubReducer, CLUB_START, 3).state).toMatchObject({ screen: 'feed', shared: true });
    expect(clubTab('ranking')).toBe('feed');
    expect(clubStepFor({ ...CLUB_START, screen: 'meet' })).toBe(4);
  });
});

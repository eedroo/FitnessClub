import { redirect } from 'next/navigation';

/** R63 — Os formulários do coach passaram para Programas › Formulários; o endereço antigo continua a abrir lá. */
export default function CoachFormsPage() {
  redirect('/coach/programs?view=forms');
}

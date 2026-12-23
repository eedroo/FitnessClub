-- R48: o aluno escolhe aparecer na Equipa do coach (desligado por defeito).
ALTER TABLE "CoachLink" ADD COLUMN "showInTeam" BOOLEAN NOT NULL DEFAULT false;

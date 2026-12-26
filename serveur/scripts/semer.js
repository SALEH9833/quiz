// Remplit la base de DÉVELOPPEMENT avec des données de démonstration.
//   npm run semer                 → refuse si la base contient déjà des comptes
//   npm run semer -- --effacer    → efface comptes, quiz et parties, puis remplit
// Tout passe par l'API (comme un vrai navigateur) : les règles de gestion s'appliquent.
import request from 'supertest';
import { readFile, readdir } from 'node:fs/promises';
import { decouperEnChapitres } from '../../client/src/outils/importCours.js';
import { COMPTES, QUIZ, MOT_DE_PASSE_DEMO } from '../donnees/demo.js';

// Le script lance ~30 parties d'un coup : on coupe les limites de débit AVANT de charger l'application
process.env.QUIZ_SANS_LIMITES = '1';
const { app } = await import('../src/app.js');
const { config } = await import('../src/config.js');
const { requete, fermerConnexions } = await import('../src/db.js');

const API = '/api/v1';

if (config.production) {
  console.error('Refusé : jamais de données de démo en production.');
  process.exit(1);
}

function attendu(res, statut, action) {
  if (res.status !== statut) {
    throw new Error(`${action} : ${res.status} au lieu de ${statut} — ${JSON.stringify(res.body)}`);
  }
  return res.body;
}

async function main() {
  const { rows: [{ n }] } = await requete('SELECT count(*)::int AS n FROM utilisateur');
  if (n > 0 && !process.argv.includes('--effacer')) {
    console.error(`La base contient déjà ${n} compte(s). Pour tout effacer et recommencer :\n  npm run semer -- --effacer`);
    process.exitCode = 1;
    return;
  }

  await requete('TRUNCATE utilisateur, quiz, question, reponse, partie, reponse_jouee, reponse_choisie CASCADE');
  await requete(await readFile(new URL('../donnees/categories.sql', import.meta.url), 'utf8'));
  const { rows: categories } = await requete('SELECT id, nom FROM categorie');
  const idCategorie = (nom) => categories.find((c) => c.nom === nom).id;

  // ---------- Comptes ----------
  const agents = {};
  for (const c of COMPTES) {
    const agent = request.agent(app);
    const u = attendu(
      await agent.post(`${API}/comptes/inscription`).send({ pseudo: c.pseudo, email: c.email, motDePasse: MOT_DE_PASSE_DEMO }),
      201, `Inscription de ${c.pseudo}`);
    if (c.role !== 'JOUEUR') await requete('UPDATE utilisateur SET role = $1 WHERE id = $2', [c.role, u.id]);
    agents[c.pseudo] = { agent, id: u.id, ...c };
  }
  const admin = agents.saleh_admin.agent;
  const createur = agents.prof_amine.agent;
  console.log(`✔ ${COMPTES.length} comptes`);

  // ---------- Quiz ----------
  const publies = [];
  for (const def of QUIZ) {
    const quiz = attendu(await createur.post(`${API}/createur/quiz`).send({
      titre: def.titre, description: def.description, niveau: def.niveau,
      categorieId: idCategorie(def.categorie),
    }), 201, `Création de « ${def.titre} »`);
    quiz.questions = [];
    quiz.temps = def.temps;
    for (const question of def.questions) {
      // Le temps de chaque question : celui de la question, sinon celui du quiz de démo
      quiz.questions.push(attendu(await createur.post(`${API}/createur/quiz/${quiz.id}/questions`)
        .send({ temps: def.temps, ...question }), 201, 'Question'));
    }

    // Le professeur publie lui-même (vérification automatique) ; l'administration retire ou archive ensuite
    const statut = def.statut ?? 'PUBLIE';
    if (statut === 'BROUILLON' || statut === 'SOUMIS') continue;
    attendu(await createur.post(`${API}/createur/quiz/${quiz.id}/publier`), 200, `Publication de « ${def.titre} »`);
    if (statut === 'REFUSE') {
      attendu(await admin.patch(`${API}/admin/quiz/${quiz.id}`).send({ decision: 'retirer', motif: def.motif }), 200, 'Retrait');
      continue;
    }
    if (statut === 'ARCHIVE') {
      attendu(await admin.patch(`${API}/admin/quiz/${quiz.id}`).send({ decision: 'archiver' }), 200, 'Archivage');
      continue;
    }
    publies.push(quiz);
  }
  console.log(`✔ ${QUIZ.length} quiz (${publies.length} publiés, 2 brouillons privés, 1 retiré, 1 archivé)`);

  // ---------- Cours ----------
  // Les cours prêts à importer (client/public/exemples/cours), lus comme l'import de l'éditeur ;
  // le premier chapitre reçoit en mini-quiz un quiz publié de la même catégorie, s'il y en a un
  const dossierCours = new URL('../../client/public/exemples/cours/', import.meta.url);
  const fichiers = (await readdir(dossierCours)).filter((f) => f.endsWith('.md')).sort();
  for (const fichier of fichiers) {
    const c = decouperEnChapitres(await readFile(new URL(fichier, dossierCours), 'utf8'));
    const domaine = categories.find((k) => k.nom === c.domaine);
    const miniQuiz = publies.find((q) => q.categorieId === domaine?.id)?.id ?? null;
    attendu(await createur.post(`${API}/createur/cours`).send({
      titre: c.titre, resume: c.resume, module: c.module, niveau: c.niveau || 'FACILE', contenu: c.contenu,
      categorieId: domaine?.id ?? null, publie: true, quizIds: miniQuiz ? [miniQuiz] : [],
      chapitres: c.chapitres.map((ch, i) => ({ ...ch, quizId: i === 0 ? miniQuiz : null })),
    }), 201, `Cours « ${c.titre} »`);
  }
  console.log(`✔ ${fichiers.length} cours en chapitres`);

  // ---------- Parties ----------
  // Chaque joueur répond juste avec une probabilité égale à son « niveau » ; tirage déterministe
  let graine = 42;
  const hasard = () => ((graine = (graine * 16807) % 2147483647) / 2147483647);
  const bonnes = (quiz, questionId) =>
    quiz.questions.find((x) => x.id === questionId).reponses.filter((r) => r.estCorrecte).map((r) => r.id);

  async function jouer(agent, quiz, niveau) {
    const debut = attendu(await agent.post(`${API}/parties`).send({ quizId: quiz.id }), 201, 'Départ');
    let question = debut.question;
    while (question) {
      // Simule un temps de réflexion : on recule l'heure d'envoi de la question
      const reflexion = Math.round(3 + hasard() * (question.temps - 5));
      await requete(`UPDATE partie SET question_envoyee_le = now() - make_interval(secs => $2) WHERE id = $1`,
        [debut.partieId, reflexion]);
      const juste = hasard() < niveau;
      const fausse = question.reponses.find((r) => !bonnes(quiz, question.id).includes(r.id));
      const choix = juste ? bonnes(quiz, question.id) : [fausse.id];
      const r = attendu(await agent.post(`${API}/parties/${debut.partieId}/reponses`)
        .send({ questionId: question.id, reponseIds: choix }), 200, 'Réponse');
      question = r.questionSuivante;
    }
    // Étale les parties sur les 10 derniers jours, avec une durée réaliste
    const joursAvant = Math.floor(hasard() * 10);
    await requete(
      `UPDATE partie SET duree_secondes = $2::int,
         commencee_le = now() - make_interval(days => $3::int, secs => $2::int),
         terminee_le  = now() - make_interval(days => $3::int)
       WHERE id = $1`,
      [debut.partieId, Math.round(quiz.temps * 5 * (0.4 + hasard() * 0.4)), joursAvant]);
    return debut.partieId;
  }

  let nbParties = 0;
  for (const c of COMPTES.filter((x) => x.niveau)) {
    for (const quiz of publies) {
      if (hasard() < 0.25) continue;                        // tout le monde ne joue pas à tout
      await jouer(agents[c.pseudo].agent, quiz, c.niveau);
      nbParties += 1;
    }
  }
  for (const quiz of publies.slice(0, 3)) {                // quelques parties en invité
    await jouer(request.agent(app), quiz, 0.6);
    nbParties += 1;
  }

  // Un score suspect (5/5 en 6 secondes), déjà retiré du classement par l'admin (BF-A06)
  const triche = await jouer(agents.omar99.agent, publies[1], 1);
  await requete('UPDATE partie SET duree_secondes = 6 WHERE id = $1', [triche]);
  attendu(await admin.patch(`${API}/admin/parties/${triche}`).send({ retireeDuClassement: true }), 200, 'Retrait');
  nbParties += 1;
  console.log(`✔ ${nbParties} parties (dont 3 en invité et 1 retirée du classement)`);

  // Compte désactivé en dernier : il a déjà joué, il doit disparaître des classements (RG-17)
  for (const c of COMPTES.filter((x) => x.desactive)) {
    attendu(await admin.patch(`${API}/admin/utilisateurs/${agents[c.pseudo].id}`).send({ actif: false }), 200, 'Désactivation');
  }

  // ---------- Un examen privé (mode examen) ----------
  // yasmine doit encore le passer, karim l'a rendu, lina a été exclue (elle a changé d'onglet)
  const examen = attendu(await createur.post(`${API}/createur/quiz`).send({
    titre: 'Contrôle : les bases de JavaScript', niveau: 'FACILE',
    categorieId: idCategorie('JavaScript'), mode: 'EXAMEN',
  }), 201, 'Création de l’examen');
  examen.questions = [];
  for (const question of QUIZ[0].questions) {
    examen.questions.push(attendu(await createur.post(`${API}/createur/quiz/${examen.id}/questions`).send({ temps: 20, ...question }), 201, 'Question'));
  }
  for (const eleve of ['yasmine', 'karim_dev', 'lina']) {
    attendu(await createur.post(`${API}/createur/examens/${examen.id}/eleves`).send({ identifiant: eleve }), 201, 'Inscription à l’examen');
  }
  attendu(await createur.post(`${API}/createur/examens/${examen.id}/ouvrir`), 200, 'Ouverture de l’examen');

  const karim = agents.karim_dev.agent;
  const copie = attendu(await karim.post(`${API}/parties/examen`).send({ quizId: examen.id }), 201, 'Départ de l’examen');
  let question = copie.question;
  while (question) {
    const choix = hasard() < 0.7 ? bonnes(examen, question.id) : [];
    question = attendu(await karim.post(`${API}/parties/${copie.partieId}/reponses`)
      .send({ questionId: question.id, reponseIds: choix }), 200, 'Réponse d’examen').questionSuivante;
  }
  const lina = agents.lina.agent;
  const exclue = attendu(await lina.post(`${API}/parties/examen`).send({ quizId: examen.id }), 201, 'Départ de l’examen');
  attendu(await lina.post(`${API}/parties/${exclue.partieId}/incidents`).send({ type: 'ONGLET_CACHE' }), 200, 'Écart');
  console.log('✔ 1 examen (1 copie rendue, 1 exclusion, 1 élève à passer)');

  console.log(`\nComptes de démo (mot de passe pour tous : ${MOT_DE_PASSE_DEMO})`);
  console.table(COMPTES.map((c) => ({ email: c.email, pseudo: c.pseudo, role: c.role, actif: !c.desactive })));
}

try {
  await main();
} catch (err) {
  console.error('Échec :', err.message);
  process.exitCode = 1;
} finally {
  await fermerConnexions();
}

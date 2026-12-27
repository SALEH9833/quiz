// Les messages du serveur dans la langue du site (X-Langue), et les e-mails dans la langue du compte
import { it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { API, invite, creerCompte, viderBase, fermerConnexions, requete, UUID_INCONNU } from './aide/api.js';
import en from '../src/langues/en.js';
import ar from '../src/langues/ar.js';
import { t } from '../src/langue.js';

before(viderBase);
after(fermerConnexions);

it('une erreur en français par défaut, en anglais ou en arabe avec X-Langue', async () => {
  const fr = await invite().get(`${API}/quiz/${UUID_INCONNU}`).expect(404);
  assert.equal(fr.body.erreur, 'Quiz introuvable');
  const anglais = await invite().get(`${API}/quiz/${UUID_INCONNU}`).set('X-Langue', 'en').expect(404);
  assert.equal(anglais.body.erreur, 'Quiz not found');
  const arabe = await invite().get(`${API}/quiz/${UUID_INCONNU}`).set('X-Langue', 'ar').expect(404);
  assert.equal(arabe.body.erreur, 'الاختبار غير موجود');
  const inconnue = await invite().get(`${API}/quiz/${UUID_INCONNU}`).set('X-Langue', 'xx').expect(404);
  assert.equal(inconnue.body.erreur, 'Quiz introuvable');
});

it('un message avec des valeurs est traduit puis rempli', () => {
  assert.equal(t('en', '{pseudo} est déjà inscrit à cet examen', { pseudo: 'lina' }), 'lina is already registered for this exam');
  assert.equal(t('fr', '{pseudo} est déjà inscrit à cet examen', { pseudo: 'lina' }), 'lina est déjà inscrit à cet examen');
});

it('le compte retient la langue du site', async () => {
  const { agent, utilisateur } = await creerCompte('JOUEUR');
  await agent.get(`${API}/comptes/moi`).set('X-Langue', 'ar').expect(200);
  await new Promise((r) => setTimeout(r, 100));
  const { rows: [u] } = await requete('SELECT langue FROM utilisateur WHERE id = $1', [utilisateur.id]);
  assert.equal(u.langue, 'ar');
});

it('chaque message d’erreur écrit dans le code a sa traduction anglaise et arabe', () => {
  const racine = fileURLToPath(new URL('../src/', import.meta.url));
  const manquants = [];
  // Les dossiers et fichiers listés en une fois (withFileTypes) : pas de vérification séparée avant la lecture
  const parcourir = (d) => readdirSync(d, { withFileTypes: true }).forEach((e) => {
    const c = join(d, e.name);
    if (e.isDirectory()) { if (e.name !== 'langues') parcourir(c); return; }
    if (!e.name.endsWith('.js')) return;
    for (const [, m] of readFileSync(c, 'utf8').matchAll(/new ErreurApi\(\d+, '((?:[^'\\]|\\.)*)'/g)) {
      const cle = m.replace(/\\'/g, "'").replace(/\\n/g, '\n');
      if (typeof en[cle] !== 'string' || typeof ar[cle] !== 'string') manquants.push(cle);
    }
  });
  parcourir(racine);
  assert.deepEqual(manquants, []);
});

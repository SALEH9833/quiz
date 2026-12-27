import { ErreurApi } from '../../middlewares/erreurs.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const TYPES_PARTIE = ['QUIZ', 'EXAMEN', 'SESSION'];   // quiz joué en ligne, examen, session en direct

function date(valeur, nom) {
  if (valeur === undefined || valeur === '') return null;
  if (typeof valeur !== 'string' || !DATE.test(valeur) || Number.isNaN(Date.parse(`${valeur}T00:00:00Z`))) {
    throw new ErreurApi(400, '{nom} : une date AAAA-MM-JJ', undefined, { nom });
  }
  return valeur;
}

// Les filtres d'un rapport ou d'un export : ?categorieId= (un identifiant ou « sans »), ?type=, ?du=, ?au= (inclus)
export function lireFiltres({ categorieId, type, du, au } = {}) {
  const filtres = { categorieId: null, sansCategorie: false, type: null, du: date(du, 'du'), au: date(au, 'au') };
  if (categorieId !== undefined && categorieId !== '') {
    if (categorieId === 'sans') filtres.sansCategorie = true;
    else if (typeof categorieId === 'string' && UUID.test(categorieId)) filtres.categorieId = categorieId;
    else throw new ErreurApi(400, 'Identifiant de catégorie invalide');
  }
  if (type !== undefined && type !== '') {
    if (!TYPES_PARTIE.includes(type)) throw new ErreurApi(400, 'type : {v1}', undefined, { v1: TYPES_PARTIE.join(', ') });
    filtres.type = type;
  }
  if (filtres.du && filtres.au && filtres.du > filtres.au) throw new ErreurApi(400, 'La date de début est après la date de fin');
  return filtres;
}

import { t } from '../langue.js';

export class ErreurApi extends Error {
  // code : facultatif, pour que le client reconnaisse un cas précis (ex. « EXCLU »)
  // valeurs : ce qui remplace les {noms} du message (ex. { pseudo }), qui est traduit à l'envoi
  constructor(statut, message, code, valeurs) {
    super(valeurs ? message.replace(/\{(\w+)\}/g, (tout, nom) => (valeurs[nom] ?? tout)) : message);
    this.statut = statut;
    this.code = code;
    this.modele = message;
    this.valeurs = valeurs;
  }
}

export function routeIntrouvable(req, res) {
  res.status(404).json({ erreur: t(req.langue, 'Route introuvable') });
}

// eslint-disable-next-line no-unused-vars
export function gestionnaireErreurs(err, req, res, next) {
  if (err instanceof ErreurApi) {
    const erreur = t(req.langue, err.modele, err.valeurs);
    return res.status(err.statut).json(err.code ? { erreur, code: err.code } : { erreur });
  }
  // Pentest : un corps trop gros (plus de 100 ko, 2 Mo pour l'import) répondait 500 et remplissait les journaux
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ erreur: t(req.langue, 'Requête trop volumineuse') });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ erreur: t(req.langue, 'JSON invalide') });
    
  }
    if (err.code === '22P02') {                 // texte qui n'est pas un UUID valide
    return res.status(400).json({ erreur: t(req.langue, 'Identifiant invalide') });
  }
  console.error(err);                                   // le détail reste sur le serveur
  res.status(500).json({ erreur: t(req.langue, 'Erreur interne du serveur') });   // le navigateur ne voit rien d'interne
}
export class ErreurApi extends Error {
  // code : facultatif, pour que le client reconnaisse un cas précis (ex. « EXCLU »)
  constructor(statut, message, code) {
    super(message);
    this.statut = statut;
    this.code = code;
  }
}

export function routeIntrouvable(req, res) {
  res.status(404).json({ erreur: 'Route introuvable' });
}

// eslint-disable-next-line no-unused-vars
export function gestionnaireErreurs(err, req, res, next) {
  if (err instanceof ErreurApi) {
    return res.status(err.statut).json(err.code ? { erreur: err.message, code: err.code } : { erreur: err.message });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ erreur: 'JSON invalide' });
    
  }
    if (err.code === '22P02') {                 // texte qui n'est pas un UUID valide
    return res.status(400).json({ erreur: 'Identifiant invalide' });
  }
  console.error(err);                                   // le détail reste sur le serveur
  res.status(500).json({ erreur: 'Erreur interne du serveur' });   // le navigateur ne voit rien d'interne
}
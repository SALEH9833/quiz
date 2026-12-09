// temps_par_question → tempsParQuestion
function cleEnCamelCase(cle) {
  return cle.replace(/_([a-z0-9])/g, (_, lettre) => lettre.toUpperCase());
}

function estObjetSimple(valeur) {
  return Object.prototype.toString.call(valeur) === '[object Object]';
}

// Convertit récursivement les clés des objets et des tableaux ; les dates et les textes restent intacts
export function enCamelCase(valeur) {
  if (Array.isArray(valeur)) return valeur.map(enCamelCase);
  if (!estObjetSimple(valeur)) return valeur;
  return Object.fromEntries(
    Object.entries(valeur).map(([cle, v]) => [cleEnCamelCase(cle), enCamelCase(v)])
  );
}

// Chaque res.json(...) de l'API passe par la conversion
export function reponsesEnCamelCase(req, res, next) {
  const jsonOriginal = res.json.bind(res);
  res.json = (corps) => jsonOriginal(enCamelCase(corps));
  next();
}
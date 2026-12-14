// Les exemples du guide du professeur : quelques questions de chaque type, au format de l'application.
// Le guide les télécharge en Excel, CSV, HTML ou JSON avec l'export habituel : ce qu'on télécharge
// est exactement ce que l'import attend.
const juste = (texte) => ({ texte, estCorrecte: true })
const faux = (texte) => ({ texte, estCorrecte: false })

export const EXEMPLES = {
  QCM_UNIQUE: [
    { type: 'QCM_UNIQUE', enonce: 'Quel port utilise SSH par défaut ?', temps: 20, explication: 'SSH écoute sur le port 22.', reponses: [juste('22'), faux('21'), faux('80'), faux('443')] },
    { type: 'QCM_UNIQUE', enonce: 'Que affiche ce code ?', temps: 30, extraitCode: 'const valeur = null;\nconsole.log(typeof valeur);', explication: 'typeof null vaut "object" (un vieux bug de JavaScript).', reponses: [juste('"object"'), faux('"null"'), faux('"undefined"')] },
  ],
  QCM_MULTIPLE: [
    { type: 'QCM_MULTIPLE', enonce: 'Lesquels sont des protocoles chiffrés ?', temps: 30, explication: 'Telnet et FTP envoient tout en clair.', reponses: [juste('HTTPS'), juste('SSH'), faux('Telnet'), faux('FTP')] },
    { type: 'QCM_MULTIPLE', enonce: 'Lesquelles sont des méthodes de tableau en JavaScript ?', temps: 30, reponses: [juste('map'), juste('filter'), faux('toFixed'), faux('charAt')] },
  ],
  VRAI_FAUX: [
    { type: 'VRAI_FAUX', enonce: 'Un hachage bcrypt peut être déchiffré pour retrouver le mot de passe.', temps: 20, explication: 'Un hachage est à sens unique : on compare, on ne déchiffre pas.', reponses: [faux('Vrai'), juste('Faux')] },
    { type: 'VRAI_FAUX', enonce: 'HTTPS chiffre les échanges entre le navigateur et le serveur.', temps: 15, reponses: [juste('Vrai'), faux('Faux')] },
  ],
  REPONSE_COURTE: [
    { type: 'REPONSE_COURTE', enonce: 'Quel outil sert à scanner les ports d’une machine ?', temps: 30, explication: 'Nmap : Network Mapper.', reponses: [juste('nmap'), juste('Network Mapper')] },
    { type: 'REPONSE_COURTE', enonce: 'ما هي عاصمة المغرب؟', temps: 30, reponses: [juste('الرباط')] },
  ],
  NUMERIQUE: [
    { type: 'NUMERIQUE', enonce: 'Combien de bits compte une adresse IPv4 ?', temps: 30, marge: 0, explication: '4 octets de 8 bits.', reponses: [juste('32')] },
    { type: 'NUMERIQUE', enonce: 'Combien vaut pi, à 0,01 près ?', temps: 30, marge: 0.01, reponses: [juste('3.14')] },
  ],
  ORDRE: [
    { type: 'ORDRE', enonce: 'Remettez les étapes d’un pentest dans l’ordre', temps: 45, reponses: ['Reconnaissance', 'Scan', 'Exploitation', 'Rapport'].map(juste) },
    { type: 'ORDRE', enonce: 'Les commandes Git, dans l’ordre', temps: 30, reponses: ['git add', 'git commit', 'git push'].map(juste) },
  ],
  // Texte à trous : comme l'application le garde (___ et une réponse par trou) ; l'export remet les crochets
  TROUS: [
    { type: 'TROUS', enonce: 'HTTPS utilise le port ___ et SSH le port ___.', temps: 40, reponses: [juste('443'), juste('22')] },
    { type: 'TROUS', enonce: 'Le patron ___ délègue le travail au ___.', temps: 40, reponses: [juste('Strategy'), juste('Context|Contexte')] },
  ],
  SONDAGE: [
    { type: 'SONDAGE', enonce: 'Quel langage préférez-vous ?', temps: 20, reponses: ['JavaScript', 'Python', 'Java', 'C'].map(faux) },
    { type: 'SONDAGE', enonce: 'Ce chapitre était…', temps: 15, reponses: ['Facile', 'Moyen', 'Difficile'].map(faux) },
  ],
}

export const TOUS_LES_EXEMPLES = Object.values(EXEMPLES).flat()

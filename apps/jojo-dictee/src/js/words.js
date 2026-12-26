export const ALL_LIST_IDS = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);

function slugifyId(word) {
  return word
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function makeList(id, pairs) {
  return Object.freeze({
    id,
    label: `Liste ${id}`,
    words: Object.freeze(
      pairs.map(([word, sentence]) =>
        Object.freeze({
          id: `l${id}_${slugifyId(word)}`,
          listId: id,
          word,
          sentence
        })
      )
    )
  });
}

export const WORD_LISTS = Object.freeze([
  makeList(1, [
    ['afin de', 'Je révise bien afin de réussir ma dictée.'],
    ['afin que', 'Je parle fort afin que tout le monde entende.'],
    ['ailleurs', 'Mon ballon n’est pas ici, il doit être ailleurs.'],
    ['ainsi', 'Plie la feuille ainsi pour faire un avion.'],
    ['alors', 'Il pleut fort, alors je prends mon parapluie.'],
    ['après', 'Nous jouerons au parc après le goûter.'],
    ['assez', 'Tu as mis assez de farine dans le bol.'],
    ['à travers', 'Le soleil brille à travers les nuages.'],
    ['au-dessous', 'Le chat dort au-dessous de la table.'],
    ['au-dessus', 'Un bel oiseau vole au-dessus de la maison.'],
    ["aujourd'hui", "Aujourd'hui, nous allons à la piscine !"]
  ]),
  makeList(2, [
    ['auparavant', 'Auparavant, cette rue était pleine de grands arbres.'],
    ['auprès', 'Le petit chien reste toujours auprès de son maître.'],
    ['aussi', 'Moi aussi, j’adore manger des crêpes !'],
    ['aussitôt', 'La cloche sonne et les élèves sortent aussitôt.'],
    ['autant', 'J’ai autant de billes que mon cousin.'],
    ['autour', 'Les enfants courent autour du grand chêne.'],
    ['autrefois', 'Autrefois, les chevaliers vivaient dans des châteaux forts.'],
    ['autrement', 'Si ce puzzle est dur, essayons autrement.'],
    ['avant', 'Lave-toi bien les mains avant de passer à table.'],
    ['avec', 'Je pars en vacances avec toute ma famille.']
  ]),
  makeList(3, [
    ['beaucoup', 'Il y a beaucoup de poissons colorés dans l’aquarium.'],
    ['bien', 'Tu as très bien rangé ta chambre !'],
    ['bientôt', 'C’est bientôt les grandes vacances d’été !'],
    ['car', 'Je mets mon bonnet car il fait très froid.'],
    ['ceci', 'Regarde ceci, j’ai trouvé un joli coquillage.'],
    ['cela', 'Cela fait longtemps que nous n’avons pas vu de neige.'],
    ['ça', 'Ça sent tellement bon le gâteau au chocolat !'],
    ['cependant', 'Le film était long, cependant il était passionnant.'],
    ['certes', 'Certes ce jeu est difficile, mais il est super amusant.'],
    ['chaque', 'Chaque matin, je mange une tartine de confiture.'],
    ['chez', 'Dimanche, nous déjeunons chez mamie et papi.']
  ]),
  makeList(4, [
    ['combien', 'Combien de planètes tournent autour du soleil ?'],
    ['comme', 'Ce nuage blanc ressemble comme deux gouttes d’eau à un dragon.'],
    ['comment', 'Comment fabrique-t-on du fromage ?'],
    ["d'abord", "D'abord on lit la consigne, ensuite on répond."],
    ["d'accord", "Je suis d'accord pour jouer une partie de cartes !"],
    ['dans', 'Le chaton se cache dans un grand carton.'],
    ['davantage', 'Si tu t’entraînes davantage, tu iras encore plus vite.'],
    ['dedans', 'Ouvre cette boîte mystérieuse pour voir ce qu’il y a dedans.'],
    ['dehors', 'Il fait beau, allons jouer dehors dans le jardin !'],
    ['déjà', 'Tu as déjà fini tous tes devoirs ?']
  ]),
  makeList(5, [
    ['demain', 'Demain, nous irons visiter le musée des dinosaures.'],
    ['de nouveau', 'La tour est tombée, mais nous la construisons de nouveau.'],
    ['depuis', 'Il neige sans arrêt depuis ce matin.'],
    ['derrière', 'Le lapin malin se cache derrière le buisson.'],
    ['dès lors', 'Le soleil est sorti et, dès lors, la neige a fondu.'],
    ['dès que', 'Viens me voir dès que tu as terminé ton dessin.'],
    ['désormais', 'Désormais, je connais parfaitement mes tables !'],
    ['dessous', 'Regarde dessous le tapis, ta bille a roulé là.'],
    ['dessus', 'Le livre est posé dessus le bureau.'],
    ['devant', 'Le bus scolaire s’arrête juste devant l’école.']
  ]),
  makeList(6, [
    ['donc', 'Tu as bien travaillé, donc tu mérites une pause.'],
    ['dont', 'Voici la bande dessinée dont je t’ai parlé hier.'],
    ['dorénavant', 'Dorénavant, je n’oublierai plus mon écharpe en hiver.'],
    ['durant', 'Durant toute la promenade, nous avons entendu des oiseaux.'],
    ['encore', 'Peux-tu me raconter encore une histoire ?'],
    ['en effet', 'Le ciel est tout noir, en effet l’orage arrive.'],
    ['enfin', 'Après une longue marche, nous arrivons enfin au sommet !'],
    ['ensuite', 'Nous faisons la dictée et ensuite nous lisons un livre.'],
    ['entre', 'Le ballon a roulé entre les deux arbres.'],
    ['en vérité', 'En vérité, ce tour de magie est très simple !']
  ]),
  makeList(7, [
    ['envers', 'Il faut toujours être gentil envers les animaux.'],
    ['environ', 'Le trajet en train dure environ deux heures.'],
    ['exprès', 'Je n’ai pas fait exprès de renverser mon verre d’eau.'],
    ['fois', 'J’ai sauté dix fois de suite à la corde !'],
    ['guère', 'Il n’a guère dormi avant son anniversaire.'],
    ['hélas', 'Hélas, la pluie nous empêche de faire du vélo.'],
    ['hier', 'Hier, nous avons fait une grande balade en forêt.'],
    ['hors', 'Le ballon a volé hors du terrain de foot.'],
    ['hors de', 'Le poisson ne peut pas vivre hors de l’eau.'],
    ['ici', 'Viens t’asseoir ici, juste à côté de moi.'],
    ['jadis', 'Jadis, on écrivait avec une plume d’oie et de l’encre.']
  ]),
  makeList(8, [
    ['jamais', 'Je n’ai jamais vu un arc-en-ciel aussi brillant !'],
    ["jusqu'à", "Nous avons marché jusqu'à la rivière."],
    ['là', 'Pose ton sac à dos juste là, près de la porte.'],
    ['là-bas', 'Regarde là-bas, on aperçoit les montagnes enneigées !'],
    ['le long', 'Les canards nagent le long de la berge.'],
    ['loin', 'La fusée voyage très loin dans l’espace.'],
    ['longtemps', 'Nous avons attendu longtemps avant de voir les dauphins.'],
    ['lors de', 'Lors de la fête de l’école, nous avons chanté ensemble.'],
    ['lorsque', 'Lorsque la nuit tombe, les étoiles s’allument.'],
    ['maintenant', 'C’est maintenant le moment de commencer la partie !'],
    ['mais', 'Il fait frais ce matin, mais le ciel est tout bleu.']
  ]),
  makeList(9, [
    ['malgré', 'Nous sommes sortis jouer malgré le vent.'],
    ['mieux', 'Tu écris beaucoup mieux qu’au début de l’année !'],
    ['moindre', 'Il réussit ses exercices sans la moindre erreur.'],
    ['moins', 'Aujourd’hui, il y a moins de nuages qu’hier.'],
    ['naguère', 'Naguère, ce vieux moulin fabriquait de la farine.'],
    ['néanmoins', 'La montée était raide, néanmoins personne n’a abandonné.'],
    ['non', 'Non, ce n’est pas moi qui ai mangé le dernier biscuit !'],
    ['par', 'Nous rentrons à la maison par le petit sentier.'],
    ['parce que', 'J’adore l’été parce que les journées sont longues.'],
    ['par-dessous', 'Le renard s’est glissé par-dessous la clôture.']
  ]),
  makeList(10, [
    ['par-dessus', 'Le cheval saute facilement par-dessus la barrière.'],
    ['parfois', 'Parfois, nous apercevons un écureuil dans le jardin.'],
    ['parmi', 'J’ai trouvé un trèfle à quatre feuilles parmi l’herbe.'],
    ['partout', 'En automne, il y a des feuilles dorées partout.'],
    ['pas', 'Je ne trouve pas ma gomme dans ma trousse.'],
    ['pendant', 'Pendant la récréation, nous jouons à chat perché.'],
    ['personne', 'Il n’y a personne dans la salle de classe.'],
    ['peu', 'Il reste un peu de jus d’orange dans la carafe.'],
    ['peut-être', 'Peut-être qu’il neigera pendant les vacances !'],
    ['plus', 'Il n’y a plus une seule miette de gâteau !']
  ]),
  makeList(11, [
    ['plusieurs', 'J’ai lu plusieurs chapitres de mon roman ce soir.'],
    ['plutôt', 'Je préfère plutôt le chocolat noir que la vanille.'],
    ['pour', 'J’ai fait un beau dessin pour l’anniversaire de maman.'],
    ['pourquoi', 'Pourquoi les dinosaures ont-ils disparu ?'],
    ['pourtant', 'J’ai cherché partout, pourtant mes clés restent introuvables.'],
    ['près', 'Le chaton ronronne près du radiateur.'],
    ['presque', 'Bravo, tu as presque terminé toute la page !'],
    ['puis', 'Je mets mes chaussettes, puis j’enfile mes baskets.'],
    ['quand', 'Quand irons-nous à la plage construire un château de sable ?'],
    ['que', 'Quel beau dessin que tu viens de terminer !'],
    ['qui', 'Qui veut jouer au prochain tour ?'],
    ['quoi', 'À quoi penses-tu en regardant les nuages ?']
  ]),
  makeList(12, [
    ['quelquefois', 'Quelquefois, nous faisons des crêpes le dimanche soir.'],
    ['quoique', 'Quoique ce livre soit épais, il se lit très vite.'],
    ['sans', 'Je bois mon lait chaud sans sucre.'],
    ['sauf', 'Tous les élèves sont présents sauf Paul qui est malade.'],
    ['selon', 'Selon la météo, il fera grand soleil demain.'],
    ['seulement', 'Il ne reste seulement que deux minutes avant la fin !'],
    ['sinon', 'Prends un manteau, sinon tu vas attraper froid.'],
    ['sitôt', 'Sitôt arrivé à la plage, il court plonger dans les vagues.'],
    ['soudain', 'Soudain, un grand éclair illumine le ciel !'],
    ['sous', 'Mes pantoufles sont rangées sous le lit.']
  ]),
  makeList(13, [
    ['souvent', 'Nous jouons souvent aux échecs ensemble.'],
    ['sur', 'Le cahier de dictée est posé sur la table.'],
    ['surtout', 'J’aime tous les fruits, surtout les fraises !'],
    ['tant', 'Il y a tant d’étoiles brillantes ce soir !'],
    ['tant mieux', 'La pluie s’est arrêtée, tant mieux pour notre pique-nique !'],
    ['tantôt', 'Le vent souffle tantôt doucement, tantôt très fort.'],
    ['tant pis', 'Nous avons perdu cette manche, tant pis, on rejoue !'],
    ['tard', 'Ne te couche pas trop tard avant l’école.'],
    ['tôt', 'Le boulanger se lève très tôt chaque matin.'],
    ['toujours', 'Ma petite chienne est toujours contente de me voir.']
  ]),
  makeList(14, [
    ['tout à coup', 'Tout à coup, un lièvre bondit hors du champ !'],
    ['tout à fait', 'Tu as tout à fait raison, bravo !'],
    ['toutefois', 'Le chemin est long, toutefois le paysage est magnifique.'],
    ['très', 'Ce château de sable est très impressionnant !'],
    ['trop', 'Ne mets pas trop de sel dans la purée.'],
    ['vers', 'Les hirondelles volent vers les pays chauds.'],
    ['voici', 'Voici le stylo bleu que tu cherchais.'],
    ['voilà', 'Voilà enfin le soleil qui revient !'],
    ['volontiers', 'Je reprendrais volontiers une part de tarte aux pommes.'],
    ['vraiment', 'Merci beaucoup, tu es vraiment super gentil !']
  ])
]);

export function sanitizeListIds(listIds) {
  if (!Array.isArray(listIds)) return [];
  const valid = new Set();
  for (const raw of listIds) {
    const n = Number(raw);
    if (Number.isInteger(n) && n >= 1 && n <= 14) {
      valid.add(n);
    }
  }
  return Array.from(valid).sort((a, b) => a - b);
}

export function buildWordPool(listIds = ALL_LIST_IDS) {
  const validIds = sanitizeListIds(listIds);
  if (validIds.length === 0) {
    throw new Error('At least one valid word list (1 to 14) must be selected.');
  }
  const idSet = new Set(validIds);
  const pool = [];
  for (const list of WORD_LISTS) {
    if (idSet.has(list.id)) {
      for (const word of list.words) {
        pool.push(word);
      }
    }
  }
  return pool;
}

const ACCENT_OR_PUNCT_RE = /[àâäéèêëîïôöùûüçÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ\-']/;
const DOUBLE_CONSONANT_RE = /^(bb|cc|dd|ff|gg|ll|mm|nn|pp|rr|ss|tt|zz)/i;

export function highlightSpellingTraps(word) {
  const text = String(word ?? '');
  const segments = [];
  let plainBuf = '';

  const flushPlain = () => {
    if (plainBuf.length > 0) {
      segments.push({ text: plainBuf, trap: false });
      plainBuf = '';
    }
  };

  let i = 0;
  while (i < text.length) {
    const rest = text.slice(i);
    const doubleMatch = rest.match(DOUBLE_CONSONANT_RE);
    if (doubleMatch) {
      flushPlain();
      segments.push({ text: doubleMatch[0], trap: true });
      i += doubleMatch[0].length;
      continue;
    }

    const ch = text[i];
    if (ACCENT_OR_PUNCT_RE.test(ch)) {
      flushPlain();
      segments.push({ text: ch, trap: true });
      i += 1;
      continue;
    }

    plainBuf += ch;
    i += 1;
  }

  flushPlain();
  return segments;
}

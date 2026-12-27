import type { OutdoorMetricId } from './eventConfig';
import type { Locale } from './i18n';

export interface StationCopy {
  name: string;
  shortName: string;
  unitLabel: string;
  protocol: string;
}

export interface ProgramBlock {
  time: string;
  title: string;
  detail: string;
}

export interface StakeItem {
  title: string;
  detail: string;
}

export interface EventCopy {
  metaTitle: string;
  metaDescription: string;
  navLogin: string;
  navEdition: string;
  navBack: string;
  dialUnverified: string;
  portal: {
    dateLocation: string;
    title: string;
    lead: string;
    beats: [string, string, string];
    cta: string;
    scarcity: string;
    appliedSuffix: string;
    countdownLabels: { days: string; hours: string; minutes: string; seconds: string };
    eventLiveLabel: string;
    sponsorsLabel: string;
  };
  briefing: {
    title: string;
    lead: string;
    programTitle: string;
    programBlocks: [ProgramBlock, ProgramBlock, ProgramBlock, ProgramBlock];
    stakesTitle: string;
    stakes: [StakeItem, StakeItem, StakeItem];
    cta: string;
  };
  rankTest: {
    title: string;
    lead: string;
    top1Label: string;
    enteredSuffix: string;
    cta: string;
    skipCta: string;
    revealCaption: string;
    edgeLabel: string;
    focusLabel: string;
    breakdownTitle: string;
    estimateNote: string;
    editBtn: string;
    claimCta: string;
    topLabel: string;
    tierNames: {
      elite: string;
      podium: string;
      challenger: string;
      solid: string;
      rising: string;
    };
  };
  claim: {
    title: string;
    lead: string;
    summaryMale: string;
    summarySeedPrefix: string;
    summaryEdit: string;
    attendanceConsent: string;
    filmingConsent: string;
    instagramHint: string;
    submitBtn: string;
    submittingBtn: string;
    consentError: string;
    contactError: string;
    duplicateError: string;
    passEyebrow: string;
    passStatus: string;
    passSeedLabel: string;
    passDetailsLine: string;
    passBody: string;
    restartBtn: string;
  };
  stations: Record<OutdoorMetricId, StationCopy>;
  fields: {
    fullName: string;
    fullNamePlaceholder: string;
    email: string;
    emailPlaceholder: string;
    phone: string;
    city: string;
    cityPlaceholder: string;
    instagram: string;
    optional: string;
    age: string;
    bodyweight: string;
    discipline: string;
  };
  disciplines: Record<'calisthenics' | 'lifter' | 'runner' | 'hybrid', string>;
  genericError: string;
  footerPrivacy: string;
  footerAbout: string;
  login: {
    title: string;
    lead: string;
    identifier: string;
    password: string;
    submit: string;
    submitting: string;
    forgot: string;
    inviteOnly: string;
    backHome: string;
    invalidError: string;
  };
  invite: {
    loading: string;
    invalidTitle: string;
    invalidBody: string;
    title: string;
    lead: string;
    username: string;
    usernameHint: string;
    password: string;
    passwordHint: string;
    submit: string;
    submitting: string;
    successTitle: string;
    successBody: string;
  };
}

const EN: EventCopy = {
  metaTitle: 'TOP1 Challenge · Ain Diab, Casablanca · Jan 3, 2027',
  metaDescription:
    'Fifty men. Five calisthenics park stations, 400m sprint heats, and a Top 3 finale. Free Edition 01 filmed live in Ain Diab, Casablanca on Sunday, Jan 3, 2027 at 08:00.',
  navLogin: 'Member login',
  navEdition: 'Casablanca 01',
  navBack: 'Back',
  dialUnverified: 'Self-reported',
  portal: {
    dateLocation: 'Sunday, Jan 3 at 08:00 — Ain Diab, Casablanca',
    title: '50 men. One Top 1.',
    lead: 'An open-air calisthenics and sprint showdown in Casablanca, filmed live.',
    beats: ['Free Edition 01', 'Filmed live', 'Podium & sponsor prizes'],
    cta: 'Enter the Challenge',
    scarcity: 'Founding 50 · Men only · Manual selection',
    appliedSuffix: 'applied',
    countdownLabels: { days: 'days', hours: 'hours', minutes: 'min', seconds: 'sec' },
    eventLiveLabel: 'Live now',
    sponsorsLabel: 'Backed by',
  },
  briefing: {
    title: 'How Sunday goes',
    lead: 'Four blocks, five squads of ten, zero wasted time at the bar.',
    programTitle: 'Sunday schedule',
    programBlocks: [
      {
        time: '08:00',
        title: 'Check-in & warm-up',
        detail: 'Bibs, welcome pack from nootropic.ma, rep standards demo, and group warm-up on the Ain Diab bars.',
      },
      {
        time: '08:35',
        title: '5-station park circuit',
        detail: 'Five squads rotate smoothly through strict Pull-ups, Dips, Push-ups, Dead Hang, and Standing Broad Jump.',
      },
      {
        time: '10:10',
        title: '400m sprint heats',
        detail: 'Five athletes per heat on the Corniche flat strip. Every second timed and scored.',
      },
      {
        time: '10:45',
        title: 'Top 3 finale & podium',
        detail: 'Live leaderboard reveal, finale showdown, #1 crowned on camera, and private top1.fit app invites unlocked.',
      },
    ],
    stakesTitle: 'What you compete for',
    stakes: [
      {
        title: '100% free Founding 50',
        detail: 'Sponsor-funded Edition 01. Apply free; selected athletes confirm on WhatsApp 48h prior.',
      },
      {
        title: 'Podium, packs & awards',
        detail: 'Top 3 prizes, full nootropic.ma, scorpionx.ma, and fluent.ma packs, plus specialist awards (Pull-ups, Grip, 400m).',
      },
      {
        title: 'Pro filming & app invite',
        detail: 'Shot for our official recap. Every finisher receives highlight clips and Founding Member access to the top1.fit app.',
      },
    ],
    cta: 'Test my level',
  },
  rankTest: {
    title: 'Where do you stand?',
    lead: 'Men’s Edition 01 standards. Enter your bodyweight and any numbers you know to reveal your pre-event rank.',
    top1Label: 'Top 1%',
    enteredSuffix: 'entered',
    cta: 'See where I stand',
    skipCta: 'Skip stats and apply',
    revealCaption: 'Pre-event estimate · Men’s standard',
    edgeLabel: 'Your edge',
    focusLabel: 'Biggest upside for Sunday',
    breakdownTitle: 'Station breakdown',
    estimateNote: 'Self-reported estimate — prove it on the bars Sunday.',
    editBtn: 'Edit numbers',
    claimCta: 'Claim my spot in the 50',
    topLabel: 'Top',
    tierNames: {
      elite: 'Top 1% Calibre',
      podium: 'Podium Contender',
      challenger: 'Strong Challenger',
      solid: 'Solid Base',
      rising: 'Rising Athlete',
    },
  },
  claim: {
    title: 'Lock your application',
    lead: 'Free entry. We review every athlete manually and confirm the final 50 on WhatsApp 48 hours before Sunday.',
    summaryMale: 'Men',
    summarySeedPrefix: 'Seed',
    summaryEdit: 'Edit stats',
    attendanceConsent:
      'I can attend Sunday, Jan 3 at 08:00 in Ain Diab and will confirm on WhatsApp 48h prior (100% free entry).',
    filmingConsent:
      'I agree to be filmed for TOP1 Challenge content and media, and want my highlight clips.',
    instagramHint: 'For selection & tagging your clips',
    submitBtn: 'Request my spot',
    submittingBtn: 'Sending…',
    consentError: 'Confirm both Sunday attendance and filming consent to continue.',
    contactError: 'Enter your full name, a valid WhatsApp number, and email.',
    duplicateError: 'This email already applied for Edition 01.',
    passEyebrow: 'TOP1 Challenge · Edition 01 · Men',
    passStatus: 'Under manual review',
    passSeedLabel: 'Pre-event seed',
    passDetailsLine: 'Sun, Jan 3 · 08:00 · Ain Diab, Casablanca · Free entry',
    passBody:
      'Screenshot this pass for your story. Selected athletes get a WhatsApp confirmation 48h before Sunday along with the exact park pin and a private TOP1.Fit app invite.',
    restartBtn: 'Back to start',
  },
  stations: {
    pullups: {
      name: 'Strict pull-ups',
      shortName: 'Pull-ups',
      unitLabel: 'reps',
      protocol: 'Dead hang to chin over bar. Zero kipping.',
    },
    dips: {
      name: 'Parallel bar dips',
      shortName: 'Dips',
      unitLabel: 'reps',
      protocol: 'Controlled depth, full elbow lockout.',
    },
    pushups: {
      name: 'Strict push-ups',
      shortName: 'Push-ups',
      unitLabel: 'reps',
      protocol: 'Chest to floor, full lockout, no rest on top.',
    },
    dead_hang: {
      name: 'Bar dead hang',
      shortName: 'Dead hang',
      unitLabel: 's',
      protocol: 'Closed overhand grip, straight arms until release.',
    },
    broad_jump: {
      name: 'Broad jump',
      shortName: 'Broad jump',
      unitLabel: 'm',
      protocol: 'Two-foot takeoff, measured to nearest heel.',
    },
    sprint_400m: {
      name: '400m sprint',
      shortName: '400m',
      unitLabel: 's',
      protocol: 'Standing start on measured Corniche flat strip.',
    },
    run_5k: {
      name: '5 km run',
      shortName: '5 km',
      unitLabel: 'min',
      protocol: 'Measured coastal loop.',
    },
  },
  fields: {
    fullName: 'Full name',
    fullNamePlaceholder: 'Youssef Benali',
    email: 'Email',
    emailPlaceholder: 'you@example.com',
    phone: 'WhatsApp number',
    city: 'City',
    cityPlaceholder: 'Casablanca',
    instagram: 'Instagram',
    optional: 'optional',
    age: 'Age',
    bodyweight: 'Bodyweight (kg)',
    discipline: 'Main style',
  },
  disciplines: {
    calisthenics: 'Calisthenics',
    lifter: 'Lifter',
    runner: 'Runner',
    hybrid: 'Hybrid',
  },
  genericError: 'Check your details and confirm both checkboxes to continue.',
  footerPrivacy: 'Privacy',
  footerAbout: 'How scoring works',
  login: {
    title: 'Member login',
    lead: 'Sign in with your accepted TOP1 account to access training and verified standings.',
    identifier: 'Email or username',
    password: 'Password',
    submit: 'Sign in',
    submitting: 'Signing in…',
    forgot: 'Forgot password?',
    inviteOnly: 'Access is invitation-only after waitlist acceptance.',
    backHome: 'Join the waitlist',
    invalidError: 'Invalid email/username or password.',
  },
  invite: {
    loading: 'Verifying your invite…',
    invalidTitle: 'Invite link invalid or expired',
    invalidBody: 'Each invite works once and expires after 14 days. Message the leaders on WhatsApp for a fresh link.',
    title: 'You’re in for Edition 01',
    lead: 'Create your password to unlock TOP1.Fit before Sunday at 08:00.',
    username: 'Username',
    usernameHint: 'Lowercase letters, numbers, underscores or hyphens.',
    password: 'Create password',
    passwordHint: 'At least 8 characters.',
    submit: 'Activate account',
    submitting: 'Activating…',
    successTitle: 'Account activated',
    successBody: 'Opening your TOP1 dashboard…',
  },
};

const FR: EventCopy = {
  metaTitle: 'TOP1 Challenge · Ain Diab, Casablanca · 3 janv. 2027',
  metaDescription:
    '50 hommes. Cinq ateliers calisthénie, séries de 400 m et finale Top 3. Édition 01 gratuite filmée en direct à Ain Diab, Casablanca le dimanche 3 janvier à 08h00.',
  navLogin: 'Connexion',
  navEdition: 'Casablanca 01',
  navBack: 'Retour',
  dialUnverified: 'Déclaratif',
  portal: {
    dateLocation: 'Dimanche 3 janvier à 08h00 — Ain Diab, Casablanca',
    title: '50 hommes. Un seul Top 1.',
    lead: 'Défi calisthénie et sprint en plein air à Casablanca, filmé en direct.',
    beats: ['Édition 01 gratuite', 'Filmé en direct', 'Podium & packs sponsors'],
    cta: 'Entrer dans le défi',
    scarcity: '50 fondateurs · Hommes · Sélection manuelle',
    appliedSuffix: 'inscrits',
    countdownLabels: { days: 'jours', hours: 'heures', minutes: 'min', seconds: 'sec' },
    eventLiveLabel: 'En cours',
    sponsorsLabel: 'Soutenu par',
  },
  briefing: {
    title: 'Le programme de dimanche',
    lead: 'Quatre temps forts, cinq groupes de dix, zéro attente inutile aux barres.',
    programTitle: 'Déroulé du matin',
    programBlocks: [
      {
        time: '08:00',
        title: 'Accueil & échauffement',
        detail: 'Dossards, pack de bienvenue nootropic.ma, démo des standards stricts et échauffement collectif à Ain Diab.',
      },
      {
        time: '08:35',
        title: 'Circuit parc (5 ateliers)',
        detail: 'Cinq groupes tournent sur Tractions, Dips, Pompes, Dead Hang et Saut en longueur sans arrêt.',
      },
      {
        time: '10:10',
        title: 'Séries sprint 400 m',
        detail: 'Cinq athlètes par série sur la ligne plate de la Corniche. Chaque seconde est chronométrée.',
      },
      {
        time: '10:45',
        title: 'Finale Top 3 & podium',
        detail: 'Classement en direct, showdown final, sacre du #1 devant les caméras et invitations privées TOP1.Fit.',
      },
    ],
    stakesTitle: 'Ce qui est en jeu',
    stakes: [
      {
        title: '50 places 100 % gratuites',
        detail: 'Édition 01 financée par nos sponsors. Candidature libre ; confirmation WhatsApp 48h avant.',
      },
      {
        title: 'Podium, packs & prix',
        detail: 'Récompenses Top 3, packs nootropic.ma, scorpionx.ma et fluent.ma, plus prix spéciaux (Tractions, Grip, 400 m).',
      },
      {
        title: 'Tournage pro & accès app',
        detail: 'Filmé pour le récap officiel. Chaque finisher reçoit ses clips et l’accès Fondateur à top1.fit.',
      },
    ],
    cta: 'Tester mon niveau',
  },
  rankTest: {
    title: 'Quel est ton niveau ?',
    lead: 'Standards hommes Édition 01. Renseigne ton poids et les chiffres que tu connais pour révéler ton rang.',
    top1Label: 'Top 1%',
    enteredSuffix: 'saisis',
    cta: 'Voir mon classement',
    skipCta: 'Passer et postuler',
    revealCaption: 'Estimation avant événement · Standard hommes',
    edgeLabel: 'Ton point fort',
    focusLabel: 'Marge de progression dimanche',
    breakdownTitle: 'Détail par atelier',
    estimateNote: 'Estimation déclarative — prouve-le aux barres dimanche.',
    editBtn: 'Modifier mes chiffres',
    claimCta: 'Réserver ma place parmi les 50',
    topLabel: 'Top',
    tierNames: {
      elite: 'Calibre Top 1%',
      podium: 'Prétendant podium',
      challenger: 'Challenger solide',
      solid: 'Base solide',
      rising: 'Athlète en montée',
    },
  },
  claim: {
    title: 'Finalise ta candidature',
    lead: 'Entrée gratuite. Nous sélectionnons chaque athlète à la main et confirmons les 50 sur WhatsApp 48h avant dimanche.',
    summaryMale: 'Hommes',
    summarySeedPrefix: 'Rang',
    summaryEdit: 'Modifier',
    attendanceConsent:
      'Je peux être présent dimanche 3 janvier à 08h00 à Ain Diab et confirmerai sur WhatsApp 48h avant (gratuit).',
    filmingConsent:
      'J’accepte d’être filmé pour le contenu officiel TOP1 Challenge et je souhaite recevoir mes clips.',
    instagramHint: 'Pour la sélection et taguer tes clips',
    submitBtn: 'Envoyer ma demande',
    submittingBtn: 'Envoi…',
    consentError: 'Coche les deux confirmations (présence et tournage) pour continuer.',
    contactError: 'Renseigne ton nom complet, un numéro WhatsApp valide et ton e-mail.',
    duplicateError: 'Cet e-mail est déjà inscrit pour l’Édition 01.',
    passEyebrow: 'TOP1 Challenge · Édition 01 · Hommes',
    passStatus: 'En cours d’examen',
    passSeedLabel: 'Rang estimé',
    passDetailsLine: 'Dim. 3 janv. · 08h00 · Ain Diab, Casablanca · Gratuit',
    passBody:
      'Fais une capture de ce pass pour ta story. Les retenus reçoivent la confirmation WhatsApp 48h avant dimanche avec la localisation exacte et l’invitation privée TOP1.Fit.',
    restartBtn: 'Revenir à l’accueil',
  },
  stations: {
    pullups: {
      name: 'Tractions strictes',
      shortName: 'Tractions',
      unitLabel: 'reps',
      protocol: 'Bras tendus au menton au-dessus de la barre, sans élan.',
    },
    dips: {
      name: 'Dips parallèles',
      shortName: 'Dips',
      unitLabel: 'reps',
      protocol: 'Descente contrôlée, extension complète.',
    },
    pushups: {
      name: 'Pompes strictes',
      shortName: 'Pompes',
      unitLabel: 'reps',
      protocol: 'Poitrine au sol, bras verrouillés, sans pause en haut.',
    },
    dead_hang: {
      name: 'Suspension barre',
      shortName: 'Dead hang',
      unitLabel: 's',
      protocol: 'Prise pronation fermée, bras tendus jusqu’au lâcher.',
    },
    broad_jump: {
      name: 'Saut en longueur',
      shortName: 'Saut long.',
      unitLabel: 'm',
      protocol: 'Impulsion deux pieds, mesuré au talon.',
    },
    sprint_400m: {
      name: 'Sprint 400 m',
      shortName: '400m',
      unitLabel: 's',
      protocol: 'Départ debout sur ligne plate de la Corniche.',
    },
    run_5k: {
      name: 'Course 5 km',
      shortName: '5 km',
      unitLabel: 'min',
      protocol: 'Boucle côtière mesurée.',
    },
  },
  fields: {
    fullName: 'Nom complet',
    fullNamePlaceholder: 'Youssef Benali',
    email: 'E-mail',
    emailPlaceholder: 'vous@exemple.com',
    phone: 'Numéro WhatsApp',
    city: 'Ville',
    cityPlaceholder: 'Casablanca',
    instagram: 'Instagram',
    optional: 'optionnel',
    age: 'Âge',
    bodyweight: 'Poids (kg)',
    discipline: 'Style principal',
  },
  disciplines: {
    calisthenics: 'Calisthénie',
    lifter: 'Force / Muscu',
    runner: 'Course',
    hybrid: 'Hybride',
  },
  genericError: 'Vérifie tes informations et coche les deux cases pour continuer.',
  footerPrivacy: 'Confidentialité',
  footerAbout: 'Scoring',
  login: {
    title: 'Connexion membre',
    lead: 'Connecte-toi avec ton compte TOP1 accepté pour accéder à l’app.',
    identifier: 'E-mail ou pseudo',
    password: 'Mot de passe',
    submit: 'Se connecter',
    submitting: 'Connexion…',
    forgot: 'Mot de passe oublié ?',
    inviteOnly: 'Accès sur invitation uniquement après sélection.',
    backHome: 'Rejoindre la liste',
    invalidError: 'Identifiant ou mot de passe incorrect.',
  },
  invite: {
    loading: 'Vérification de ton invitation…',
    invalidTitle: 'Lien invalide ou expiré',
    invalidBody: 'Chaque invitation est valable une fois pendant 14 jours. Contacte les organisateurs sur WhatsApp si besoin.',
    title: 'Bienvenue dans l’Édition 01',
    lead: 'Crée ton mot de passe pour débloquer TOP1.Fit avant dimanche 08h00.',
    username: 'Pseudo',
    usernameHint: 'Lettres minuscules, chiffres, tirets ou underscores.',
    password: 'Mot de passe',
    passwordHint: 'Au moins 8 caractères.',
    submit: 'Activer mon compte',
    submitting: 'Activation…',
    successTitle: 'Compte activé',
    successBody: 'Ouverture de ton espace TOP1…',
  },
};

const AR: EventCopy = {
  metaTitle: 'TOP1 Challenge · عين الذئاب، الدار البيضاء · 3 يناير 2027',
  metaDescription:
    '50 رجلاً. خمس محطات كاليستنكس، سباق 400 متر ونهائي أفضل 3. النسخة 01 مجانية وتُصوَّر مباشرة في عين الذئاب، الدار البيضاء يوم الأحد 3 يناير الساعة 08:00.',
  navLogin: 'دخول الأعضاء',
  navEdition: 'الدار البيضاء 01',
  navBack: 'رجوع',
  dialUnverified: 'تقدير ذاتي',
  portal: {
    dateLocation: 'الأحد 3 يناير، 08:00 — عين الذئاب، الدار البيضاء',
    title: '50 رجلاً. رقم 1 واحد.',
    lead: 'تحدي كاليستنكس وعدو في الهواء الطلق بالدار البيضاء، يُصوَّر مباشرة.',
    beats: ['النسخة 01 مجانية', 'تصوير مباشر', 'منصة وجوائز الرعاة'],
    cta: 'ادخل التحدي',
    scarcity: 'أول 50 رياضياً · رجال فقط · اختيار يدوي',
    appliedSuffix: 'طلب',
    countdownLabels: { days: 'يوم', hours: 'ساعة', minutes: 'دقيقة', seconds: 'ثانية' },
    eventLiveLabel: 'مباشر الآن',
    sponsorsLabel: 'برعاية',
  },
  briefing: {
    title: 'برنامج يوم الأحد',
    lead: 'أربع مراحل، خمس مجموعات من عشرة رياضيين، دون انتظار عند العقلة.',
    programTitle: 'جدول الصباح',
    programBlocks: [
      {
        time: '08:00',
        title: 'التسجيل والإحماء',
        detail: 'توزيع الأرقام، حزمة nootropic.ma، شرح المعايير الصارمة، وإحماء جماعي في حديقة عين الذئاب.',
      },
      {
        time: '08:35',
        title: 'دائرة الحديقة (5 محطات)',
        detail: 'تتناوب خمس مجموعات بسلاسة بين العقلة، المتوازي، الضغط، التعلّق الثابت، والوثب الطويل.',
      },
      {
        time: '10:10',
        title: 'تصفيات 400 متر',
        detail: 'خمسة رياضيين في كل سباق على مسار الكورنيش المستوي مع توقيت رسمي.',
      },
      {
        time: '10:45',
        title: 'نهائي أفضل 3 والتتويج',
        detail: 'إعلان الترتيب المباشر، مواجهة النهائي، تتويج رقم 1 أمام الكاميرات وفتح دعوات top1.fit.',
      },
    ],
    stakesTitle: 'على ماذا تتنافس',
    stakes: [
      {
        title: '50 مقعداً مجانياً بالكامل',
        detail: 'النسخة 01 مموّلة من الرعاة. التقديم مجاني ويُؤكَّد عبر واتساب قبل 48 ساعة.',
      },
      {
        title: 'المنصة والجوائز الخاصة',
        detail: 'جوائز المراكز الثلاثة الأولى، حزم nootropic.ma وscorpionx.ma وfluent.ma وجوائز أفضل عقلة وقبضة و400م.',
      },
      {
        title: 'تصوير احترافي ودعوة للتطبيق',
        detail: 'ملخص رسمي احترافي. كل من يُنهي التحدي يحصل على مقاطعه الخاصة وعضوية مؤسِّس في top1.fit.',
      },
    ],
    cta: 'اختبر مستواك',
  },
  rankTest: {
    title: 'أين تقف بين الرياضيين؟',
    lead: 'معايير الرجال للنسخة 01. أدخل وزنك وأي أرقام تعرفها لاكتشاف تصنيفك الأولي.',
    top1Label: 'أفضل 1%',
    enteredSuffix: 'أُدخلت',
    cta: 'اكشف تصنيفي',
    skipCta: 'تخطَّ الأرقام وقدّم طلبك',
    revealCaption: 'تقدير قبل التحدي · معيار الرجال',
    edgeLabel: 'نقطة قوتك',
    focusLabel: 'أكبر فرصة للتحسن يوم الأحد',
    breakdownTitle: 'تفصيل المحطات',
    estimateNote: 'تقدير ذاتي — أثبته على العقلة يوم الأحد.',
    editBtn: 'تعديل الأرقام',
    claimCta: 'احجز مكاني بين الـ 50',
    topLabel: 'أفضل',
    tierNames: {
      elite: 'مستوى أفضل 1%',
      podium: 'منافس على المنصة',
      challenger: 'متحدٍّ قوي',
      solid: 'قاعدة متينة',
      rising: 'رياضي صاعد',
    },
  },
  claim: {
    title: 'أكمل طلبك',
    lead: 'الدخول مجاني. نراجع كل رياضي يدوياً ونؤكد الـ 50 عبر واتساب قبل الأحد بـ 48 ساعة.',
    summaryMale: 'رجال',
    summarySeedPrefix: 'التصنيف',
    summaryEdit: 'تعديل الأرقام',
    attendanceConsent:
      'أستطيع الحضور يوم الأحد 3 يناير الساعة 08:00 في عين الذئاب وسأؤكد عبر واتساب قبل 48 ساعة (مجاناً).',
    filmingConsent:
      'أوافق على التصوير ضمن محتوى TOP1 Challenge الرسمي وأرغب في استلام مقاطعي.',
    instagramHint: 'للمراجعة والإشارة إليك في المقاطع',
    submitBtn: 'إرسال الطلب',
    submittingBtn: 'جارٍ الإرسال…',
    consentError: 'يرجى تأكيد الحضور والموافقة على التصوير للمتابعة.',
    contactError: 'أدخل الاسم الكامل ورقم واتساب صحيحاً وبريداً إلكترونياً.',
    duplicateError: 'هذا البريد مسجل مسبقاً في النسخة 01.',
    passEyebrow: 'TOP1 Challenge · النسخة 01 · رجال',
    passStatus: 'قيد المراجعة اليدوية',
    passSeedLabel: 'التصنيف الأولي',
    passDetailsLine: 'الأحد 3 يناير · 08:00 · عين الذئاب، الدار البيضاء · مجاني',
    passBody:
      'صوّر هذه البطاقة للستوري. المقبولون يتلقون رسالة واتساب قبل 48 ساعة مع موقع الحديقة الدقيق ودعوة خاصة لتطبيق TOP1.Fit.',
    restartBtn: 'العودة للبداية',
  },
  stations: {
    pullups: {
      name: 'عقلة قياسية',
      shortName: 'عقلة',
      unitLabel: 'تكرار',
      protocol: 'من التعلّق الكامل حتى الذقن فوق العقلة دون مرجحة.',
    },
    dips: {
      name: 'متوازي',
      shortName: 'متوازي',
      unitLabel: 'تكرار',
      protocol: 'نزول متوازن وفرد كامل في الأعلى.',
    },
    pushups: {
      name: 'ضغط قياسي',
      shortName: 'ضغط',
      unitLabel: 'تكرار',
      protocol: 'الصدر إلى الأرض وفرد تام دون توقف.',
    },
    dead_hang: {
      name: 'تعلّق ثابت',
      shortName: 'تعلّق',
      unitLabel: 'ث',
      protocol: 'قبضة مغلقة وذراعان مستقيمتان حتى الإفلات.',
    },
    broad_jump: {
      name: 'وثب طويل',
      shortName: 'وثب طويل',
      unitLabel: 'م',
      protocol: 'انطلاق بالقدمين وقياس أقرب أثر للكعب.',
    },
    sprint_400m: {
      name: 'عدو 400م',
      shortName: '400م',
      unitLabel: 'ث',
      protocol: 'انطلاق من الوقوف على مسار الكورنيش المستوي.',
    },
    run_5k: {
      name: 'جري 5 كم',
      shortName: '5 كم',
      unitLabel: 'دقيقة',
      protocol: 'مسار ساحلي مقاس.',
    },
  },
  fields: {
    fullName: 'الاسم الكامل',
    fullNamePlaceholder: 'يوسف بنعلي',
    email: 'البريد الإلكتروني',
    emailPlaceholder: 'you@example.com',
    phone: 'رقم واتساب',
    city: 'المدينة',
    cityPlaceholder: 'الدار البيضاء',
    instagram: 'إنستغرام',
    optional: 'اختياري',
    age: 'العمر',
    bodyweight: 'الوزن (كغ)',
    discipline: 'التخصص',
  },
  disciplines: {
    calisthenics: 'كاليستنكس',
    lifter: 'قوة / أثقال',
    runner: 'جري',
    hybrid: 'هجين',
  },
  genericError: 'تحقق من البيانات وأكد الخيارين للمتابعة.',
  footerPrivacy: 'الخصوصية',
  footerAbout: 'آلية التقييم',
  login: {
    title: 'دخول الأعضاء',
    lead: 'سجّل الدخول بحسابك المقبول للوصول إلى التطبيق.',
    identifier: 'البريد الإلكتروني أو اسم المستخدم',
    password: 'كلمة المرور',
    submit: 'تسجيل الدخول',
    submitting: 'جارٍ الدخول…',
    forgot: 'نسيت كلمة المرور؟',
    inviteOnly: 'الدخول عبر الدعوة فقط بعد القبول.',
    backHome: 'انضم لقائمة الانتظار',
    invalidError: 'بيانات الدخول غير صحيحة.',
  },
  invite: {
    loading: 'جارٍ التحقق من الدعوة…',
    invalidTitle: 'رابط الدعوة غير صالح أو منتهي',
    invalidBody: 'كل دعوة تعمل مرة واحدة لمدة 14 يوماً. تواصل مع المنظمين على واتساب لرابط جديد.',
    title: 'تم قبولك في النسخة 01',
    lead: 'أنشئ كلمة مرور لفتح تطبيق TOP1.Fit قبل يوم الأحد الساعة 08:00.',
    username: 'اسم المستخدم',
    usernameHint: 'أحرف إنجليزية صغيرة، أرقام، أو شرطات.',
    password: 'كلمة المرور',
    passwordHint: '8 أحرف على الأقل.',
    submit: 'تفعيل الحساب',
    submitting: 'جارٍ التفعيل…',
    successTitle: 'تم تفعيل حسابك',
    successBody: 'جارٍ فتح حسابك في TOP1…',
  },
};

export const EVENT_COPY: Record<Locale, EventCopy> = { en: EN, fr: FR, ar: AR };

export function getEventCopy(locale: Locale): EventCopy {
  return EVENT_COPY[locale] ?? EN;
}

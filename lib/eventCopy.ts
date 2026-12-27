import type { OutdoorMetricId } from './eventConfig';
import type { Locale } from './i18n';

export interface StationCopy {
  name: string;
  shortName: string;
  unitLabel: string;
  protocol: string;
}

export interface EventCopy {
  metaTitle: string;
  metaDescription: string;
  navEdition: string;
  navLogin: string;
  navApply: string;
  heroLocation: string;
  heroDate: string;
  heroTitle: string;
  heroLead: string;
  heroCta: string;
  heroSecondary: string;
  countdownLabels: { days: string; hours: string; minutes: string; seconds: string };
  eventLiveLabel: string;
  capacityLabel: string;
  appliedSuffix: string;
  dialCaption: string;
  dialUnverified: string;
  stationsTitle: string;
  stationsLead: string;
  maleLabel: string;
  femaleLabel: string;
  topLabel: string;
  areaLabels: { push: string; pull: string; lower: string; running: string };
  stations: Record<OutdoorMetricId, StationCopy>;
  scheduleTitle: string;
  schedule: Array<{ time: string; title: string; detail: string }>;
  partnersHeading: string;
  leadersHeading: string;
  leaderRoles: { boost: string; coleader_zakaria: string; coleader_ahmed: string };
  applyTitle: string;
  applyLead: string;
  steps: [string, string, string];
  fields: {
    fullName: string;
    email: string;
    phone: string;
    phoneHint: string;
    city: string;
    instagram: string;
    optional: string;
    sex: string;
    age: string;
    bodyweight: string;
    discipline: string;
    experience: string;
    notes: string;
    notesPlaceholder: string;
    attendConfirm: string;
    filmingConfirm: string;
  };
  disciplines: Record<'calisthenics' | 'lifter' | 'runner' | 'hybrid', string>;
  experiences: Record<'beginner' | 'intermediate' | 'advanced' | 'competitive', string>;
  nextBtn: string;
  backBtn: string;
  submitBtn: string;
  submittingBtn: string;
  seedTitle: string;
  seedEmpty: string;
  seedHint: string;
  seedBadge: string;
  passTitle: string;
  passStatus: string;
  passApplicant: string;
  passBody: string;
  passNote: string;
  duplicateError: string;
  genericError: string;
  footerPrivacy: string;
  footerAbout: string;
  footerNote: string;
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
    'Fifty athletes. Seven outdoor calisthenics, bodyweight, and sprint benchmarks. Filmed live in Ain Diab, Casablanca on Sunday, Jan 3, 2027 at 08:00.',
  navEdition: 'Casablanca 01',
  navLogin: 'Member login',
  navApply: 'Apply',
  heroLocation: 'Ain Diab, Casablanca',
  heroDate: 'Sunday, Jan 3, 2027 at 08:00',
  heroTitle: 'Find out who is actually Top 1.',
  heroLead:
    'An invite-only outdoor combine at the Ain Diab calisthenics park. Fifty athletes train together, run seven standardized bodyweight and sprint tests on camera, and see where they truly stand.',
  heroCta: 'Request a spot',
  heroSecondary: 'Already invited? Sign in',
  countdownLabels: { days: 'Days', hours: 'Hrs', minutes: 'Min', seconds: 'Sec' },
  eventLiveLabel: 'Challenge day',
  capacityLabel: '50 athletes max · Manual selection',
  appliedSuffix: 'applications logged',
  dialCaption: 'Select a station to inspect standards',
  dialUnverified: 'Self-reported seed',
  stationsTitle: 'Seven open-air benchmarks',
  stationsLead:
    'Every test runs strictly on bodyweight, park bars, and open asphalt at Ain Diab. Scores adjust for sex, age, and bodyweight inside the TOP1 ranking engine.',
  maleLabel: 'Men',
  femaleLabel: 'Women',
  topLabel: 'Top',
  areaLabels: { push: 'Push', pull: 'Pull', lower: 'Power', running: 'Speed & Engine' },
  stations: {
    pushups: {
      name: 'Strict push-ups',
      shortName: 'Push-ups',
      unitLabel: 'reps',
      protocol: 'Straight trunk, chest to floor depth, full elbow lockout. Consecutive unbroken reps.',
    },
    pullups: {
      name: 'Strict pull-ups',
      shortName: 'Pull-ups',
      unitLabel: 'reps',
      protocol: 'Dead hang start, chin clearly over bar, zero kipping or swing. Full arm extension each rep.',
    },
    dips: {
      name: 'Parallel bar dips',
      shortName: 'Dips',
      unitLabel: 'reps',
      protocol: 'Controlled descent to repeatable parallel depth, locked elbows at top. No swinging.',
    },
    dead_hang: {
      name: 'Bar dead hang',
      shortName: 'Dead hang',
      unitLabel: 'sec',
      protocol: 'Closed overhand grip, straight elbows, stopwatch runs until hands release or feet touch.',
    },
    broad_jump: {
      name: 'Standing broad jump',
      shortName: 'Broad jump',
      unitLabel: 'm',
      protocol: 'Two-foot takeoff behind line, measured to the closest heel mark on landing. Best of 3.',
    },
    sprint_400m: {
      name: '400m sprint',
      shortName: '400m',
      unitLabel: 'sec',
      protocol: 'Standing start on measured Ain Diab flat strip. Elapsed stopwatch time to the tenth.',
    },
    run_5k: {
      name: '5 km run',
      shortName: '5 km',
      unitLabel: 'min',
      protocol: 'Measured coastal loop in Ain Diab. Mass heat start, chip/manual verified finish.',
    },
  },
  scheduleTitle: 'Sunday timeline',
  schedule: [
    { time: '08:00', title: 'Check-in & briefing', detail: 'Bib assignment, weigh-in confirmation, and camera setup at the park.' },
    { time: '08:30', title: 'Joint warm-up', detail: 'Community mobility, activation, and movement-standard demo.' },
    { time: '09:00', title: 'Park & sprint gauntlet', detail: 'Heats rotate across push-ups, pull-ups, dips, dead hang, broad jump, and 400m.' },
    { time: '10:45', title: '5 km coastal run', detail: 'Final engine separator along Ain Diab before standings lock.' },
    { time: '11:30', title: 'Live standings & Top 1 crown', detail: 'Verified results published inside the private TOP1.Fit app.' },
  ],
  partnersHeading: 'Backed by',
  leadersHeading: 'Hosted & amplified by',
  leaderRoles: {
    boost: 'Featured event boost',
    coleader_zakaria: 'Co-leader',
    coleader_ahmed: 'Co-leader & TOP1 founder',
  },
  applyTitle: 'Apply for Edition 01',
  applyLead:
    'Spots are manually selected by the two leaders. Enter your previous bodyweight or run stats to generate an unverified pre-event seed.',
  steps: ['Identity', 'Pre-seed stats', 'Confirm'],
  fields: {
    fullName: 'Full name',
    email: 'Email',
    phone: 'Phone / WhatsApp',
    phoneHint: 'Used to send the exact park pin and acceptance invite.',
    city: 'City',
    instagram: 'Instagram handle',
    optional: 'optional',
    sex: 'Ranking category',
    age: 'Age',
    bodyweight: 'Bodyweight (kg)',
    discipline: 'Primary discipline',
    experience: 'Training level',
    notes: 'Anything we should know',
    notesPlaceholder: 'Recent PRs, injuries, or why you want to test Sunday',
    attendConfirm: 'I can attend live in Ain Diab, Casablanca on Sunday, Jan 3, 2027 at 08:00.',
    filmingConfirm: 'I consent to being filmed and photographed for TOP1 Challenge content.',
  },
  disciplines: {
    calisthenics: 'Calisthenics',
    lifter: 'Lifter',
    runner: 'Runner',
    hybrid: 'Hybrid athlete',
  },
  experiences: {
    beginner: 'Beginner',
    intermediate: 'Intermediate',
    advanced: 'Advanced',
    competitive: 'Competitive',
  },
  nextBtn: 'Continue',
  backBtn: 'Back',
  submitBtn: 'Submit application',
  submittingBtn: 'Logging application…',
  seedTitle: 'Estimated pre-event seed',
  seedEmpty: 'Enter at least one stat to estimate where you stand.',
  seedHint: 'Calculated live with the TOP1 engine using sex, age, and bodyweight adjustments.',
  seedBadge: 'Unverified · Prove it Sunday',
  passTitle: 'Application logged',
  passStatus: 'Under manual review',
  passApplicant: 'Applicant',
  passBody: 'Both leaders review every profile manually before capping the field at 50 athletes.',
  passNote: 'If selected, you will receive a personal single-use invite link via WhatsApp or email to unlock the TOP1.Fit app and receive the exact park pin.',
  duplicateError: 'This email is already on the Edition 01 waitlist.',
  genericError: 'Could not save your application. Check your details and try again.',
  footerPrivacy: 'Privacy',
  footerAbout: 'How scoring works',
  footerNote: 'Invitation-only access for accepted athletes.',
  login: {
    title: 'Member login',
    lead: 'Sign in with your accepted TOP1 account to access training, logs, and verified standings.',
    identifier: 'Email or username',
    password: 'Password',
    submit: 'Sign in',
    submitting: 'Signing in…',
    forgot: 'Forgot password?',
    inviteOnly: 'Access is invitation-only after waitlist acceptance.',
    backHome: 'Apply on the waitlist',
    invalidError: 'Invalid email/username or password.',
  },
  invite: {
    loading: 'Verifying your invite…',
    invalidTitle: 'Invite link invalid or expired',
    invalidBody: 'Each TOP1 invite works once and expires after 14 days. Contact the event leaders on WhatsApp if you need a fresh link.',
    title: 'You’re in for Edition 01',
    lead: 'Set your password to activate your athlete account and unlock the TOP1.Fit app before Sunday at 08:00.',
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
    'Cinquante athlètes. Sept tests calisthénie, poids du corps et sprint en plein air. Filmé en direct à Ain Diab, Casablanca le dimanche 3 janvier 2027 à 08h00.',
  navEdition: 'Casablanca 01',
  navLogin: 'Connexion membre',
  navApply: 'Postuler',
  heroLocation: 'Ain Diab, Casablanca',
  heroDate: 'Dimanche 3 janvier 2027 à 08h00',
  heroTitle: 'Découvre qui est vraiment Top 1.',
  heroLead:
    'Un combine en plein air sur invitation au parc de calisthénie d’Ain Diab. Cinquante athlètes s’entraînent ensemble, passent sept tests standardisés face caméra et mesurent leur vrai niveau.',
  heroCta: 'Demander une place',
  heroSecondary: 'Déjà invité ? Se connecter',
  countdownLabels: { days: 'Jours', hours: 'H', minutes: 'Min', seconds: 'Sec' },
  eventLiveLabel: 'Jour du challenge',
  capacityLabel: '50 athlètes max · Sélection manuelle',
  appliedSuffix: 'candidatures enregistrées',
  dialCaption: 'Choisis un test pour voir les standards',
  dialUnverified: 'Estimation déclarative',
  stationsTitle: 'Sept tests en plein air',
  stationsLead:
    'Tout se joue au poids du corps, aux barres du parc et sur l’asphalte d’Ain Diab. Les scores s’ajustent selon le sexe, l’âge et le poids via le moteur TOP1.',
  maleLabel: 'Hommes',
  femaleLabel: 'Femmes',
  topLabel: 'Top',
  areaLabels: { push: 'Poussée', pull: 'Tirage', lower: 'Puissance', running: 'Vitesse & Endurance' },
  stations: {
    pushups: {
      name: 'Pompes strictes',
      shortName: 'Pompes',
      unitLabel: 'reps',
      protocol: 'Corps gainé, poitrine au sol, bras verrouillés en haut. Répétitions consécutives strictes.',
    },
    pullups: {
      name: 'Tractions strictes',
      shortName: 'Tractions',
      unitLabel: 'reps',
      protocol: 'Départ bras tendus, menton au-dessus de la barre, sans élan ni kipping.',
    },
    dips: {
      name: 'Dips aux barres parallèles',
      shortName: 'Dips',
      unitLabel: 'reps',
      protocol: 'Descente contrôlée à la parallèle et extension complète des coudes sans balancement.',
    },
    dead_hang: {
      name: 'Suspension passive',
      shortName: 'Dead hang',
      unitLabel: 's',
      protocol: 'Prise pronation fermée, bras tendus. Le chrono tourne jusqu’au lâcher.',
    },
    broad_jump: {
      name: 'Saut en longueur sans élan',
      shortName: 'Saut long.',
      unitLabel: 'm',
      protocol: 'Impulsion deux pieds derrière la ligne, mesurée au talon le plus proche. Meilleur sur 3.',
    },
    sprint_400m: {
      name: 'Sprint 400 m',
      shortName: '400m',
      unitLabel: 's',
      protocol: 'Départ debout sur piste mesurée à Ain Diab. Chrono au dixième.',
    },
    run_5k: {
      name: 'Course 5 km',
      shortName: '5 km',
      unitLabel: 'min',
      protocol: 'Boucle côtière mesurée à Ain Diab. Départ groupé et arrivée chronométrée.',
    },
  },
  scheduleTitle: 'Programme du dimanche',
  schedule: [
    { time: '08:00', title: 'Accueil & briefing', detail: 'Remise des dossards, pesée et installation caméra au parc.' },
    { time: '08:30', title: 'Échauffement collectif', detail: 'Mobilité, activation et démonstration des standards de jugement.' },
    { time: '09:00', title: 'Épreuves parc & sprint', detail: 'Vagues sur pompes, tractions, dips, dead hang, saut et 400 m.' },
    { time: '10:45', title: 'Course 5 km', detail: 'Dernière épreuve d’endurance le long d’Ain Diab avant clôture.' },
    { time: '11:30', title: 'Classement & sacre Top 1', detail: 'Résultats vérifiés publiés dans l’app privée TOP1.Fit.' },
  ],
  partnersHeading: 'Soutenu par',
  leadersHeading: 'Organisé & amplifié par',
  leaderRoles: {
    boost: 'Boost officiel de l’événement',
    coleader_zakaria: 'Co-leader',
    coleader_ahmed: 'Co-leader & fondateur TOP1',
  },
  applyTitle: 'Postuler pour l’Édition 01',
  applyLead:
    'Les places sont attribuées manuellement par les deux leaders. Entre tes anciennes stats pour générer une estimation avant le jour J.',
  steps: ['Identité', 'Pré-classement', 'Confirmation'],
  fields: {
    fullName: 'Nom complet',
    email: 'E-mail',
    phone: 'Téléphone / WhatsApp',
    phoneHint: 'Pour envoyer le point GPS exact et le lien d’invitation.',
    city: 'Ville',
    instagram: 'Compte Instagram',
    optional: 'optionnel',
    sex: 'Catégorie',
    age: 'Âge',
    bodyweight: 'Poids de corps (kg)',
    discipline: 'Discipline principale',
    experience: 'Niveau',
    notes: 'Infos complémentaires',
    notesPlaceholder: 'Records récents, blessures ou motivation pour dimanche',
    attendConfirm: 'Je peux être présent à Ain Diab, Casablanca le dimanche 3 janvier 2027 à 08h00.',
    filmingConfirm: 'J’accepte d’être filmé et photographié pour les contenus TOP1 Challenge.',
  },
  disciplines: {
    calisthenics: 'Calisthénie',
    lifter: 'Musculation / Force',
    runner: 'Course à pied',
    hybrid: 'Athlète hybride',
  },
  experiences: {
    beginner: 'Débutant',
    intermediate: 'Intermédiaire',
    advanced: 'Avancé',
    competitive: 'Compétiteur',
  },
  nextBtn: 'Continuer',
  backBtn: 'Retour',
  submitBtn: 'Envoyer la candidature',
  submittingBtn: 'Enregistrement…',
  seedTitle: 'Estimation avant événement',
  seedEmpty: 'Renseigne au moins un test pour estimer ton classement.',
  seedHint: 'Calculé en direct par le moteur TOP1 avec ajustement sexe, âge et poids.',
  seedBadge: 'Non vérifié · À prouver dimanche',
  passTitle: 'Candidature enregistrée',
  passStatus: 'En cours de sélection',
  passApplicant: 'Candidat',
  passBody: 'Les deux leaders examinent chaque profil manuellement pour sélectionner les 50 athlètes.',
  passNote: 'Si tu es retenu, tu recevras un lien d’invitation unique par WhatsApp ou e-mail pour débloquer TOP1.Fit et la localisation exacte.',
  duplicateError: 'Cet e-mail est déjà inscrit sur la liste d’attente.',
  genericError: 'Impossible d’enregistrer la candidature. Vérifie tes champs et réessaie.',
  footerPrivacy: 'Confidentialité',
  footerAbout: 'Méthode de scoring',
  footerNote: 'Accès sur invitation uniquement après acceptation.',
  login: {
    title: 'Connexion membre',
    lead: 'Connecte-toi avec ton compte TOP1 accepté pour accéder à l’entraînement et aux classements.',
    identifier: 'E-mail ou pseudo',
    password: 'Mot de passe',
    submit: 'Se connecter',
    submitting: 'Connexion…',
    forgot: 'Mot de passe oublié ?',
    inviteOnly: 'Accès strictement sur invitation après validation.',
    backHome: 'Postuler sur la liste d’attente',
    invalidError: 'Identifiant ou mot de passe incorrect.',
  },
  invite: {
    loading: 'Vérification de ton invitation…',
    invalidTitle: 'Lien d’invitation invalide ou expiré',
    invalidBody: 'Chaque invitation TOP1 fonctionne une seule fois pendant 14 jours. Contacte les organisateurs sur WhatsApp si besoin.',
    title: 'Tu es retenu pour l’Édition 01',
    lead: 'Choisis ton mot de passe pour activer ton compte et débloquer TOP1.Fit avant dimanche 08h00.',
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
    'خمسون رياضياً. سبعة اختبارات كاليستنكس ووزن الجسم والجري في الهواء الطلق. تصوير مباشر في عين الذئاب، الدار البيضاء يوم الأحد 3 يناير 2027 الساعة 08:00.',
  navEdition: 'الدار البيضاء 01',
  navLogin: 'دخول الأعضاء',
  navApply: 'سجّل الآن',
  heroLocation: 'عين الذئاب، الدار البيضاء',
  heroDate: 'الأحد 3 يناير 2027 · الساعة 08:00',
  heroTitle: 'اكتشف من هو الأول فعلياً.',
  heroLead:
    'تحدٍّ ميداني بدعوات محدودة في حديقة الكاليستنكس بعين الذئاب. خمسون رياضياً يتدربون معاً ويخوضون سبعة اختبارات قياسية أمام الكاميرا لمعرفة الترتيب الحقيقي.',
  heroCta: 'اطلب مقعدك',
  heroSecondary: 'لديك دعوة؟ سجّل الدخول',
  countdownLabels: { days: 'يوم', hours: 'ساعة', minutes: 'دقيقة', seconds: 'ثانية' },
  eventLiveLabel: 'يوم التحدي',
  capacityLabel: 'الحد الأقصى 50 رياضياً · اختيار يدوي',
  appliedSuffix: 'طلب مسجّل',
  dialCaption: 'اختر اختباراً لعرض المعايير',
  dialUnverified: 'تقدير ذاتي أولي',
  stationsTitle: 'سبعة اختبارات في الهواء الطلق',
  stationsLead:
    'تُجرى جميع الاختبارات بوزن الجسم وعلى عقلة الحديقة والمضمار في عين الذئاب. تُعدَّل النتائج حسب الجنس والعمر والوزن عبر محرك TOP1.',
  maleLabel: 'رجال',
  femaleLabel: 'نساء',
  topLabel: 'أفضل',
  areaLabels: { push: 'دفع', pull: 'سحب', lower: 'قوة انفجارية', running: 'سرعة وتحمّل' },
  stations: {
    pushups: {
      name: 'ضغط قياسي',
      shortName: 'ضغط',
      unitLabel: 'تكرار',
      protocol: 'جسم مستقيم، نزول حتى اقتراب الصدر من الأرض وفرد كامل للمرفقين دون توقف.',
    },
    pullups: {
      name: 'عقلة قياسية',
      shortName: 'عقلة',
      unitLabel: 'تكرار',
      protocol: 'بداية بتعلّق كامل، الذقن فوق العقلة دون مرجحة، ونزول كامل كل تكرار.',
    },
    dips: {
      name: 'متوازي (Dips)',
      shortName: 'متوازي',
      unitLabel: 'تكرار',
      protocol: 'نزول متحكم فيه إلى العمق القياسي وفرد كامل للمرفقين بدون تأرجح.',
    },
    dead_hang: {
      name: 'تعلّق ثابت على العقلة',
      shortName: 'تعلّق',
      unitLabel: 'ث',
      protocol: 'قبضة مغلقة وذراعان مستقيمتان. يتوقف المؤقت عند الإفلات أو لمس الأرض.',
    },
    broad_jump: {
      name: 'وثب طويل من الثبات',
      shortName: 'وثب طويل',
      unitLabel: 'م',
      protocol: 'انطلاق بالقدمين خلف الخط وقياس أقرب أثر للكعب. أفضل محاولة من 3.',
    },
    sprint_400m: {
      name: 'عدو 400 متر',
      shortName: '400م',
      unitLabel: 'ث',
      protocol: 'انطلاق من الوقوف على مسار مقاس في عين الذئاب وتوقيت دقيق.',
    },
    run_5k: {
      name: 'جري 5 كم',
      shortName: '5 كم',
      unitLabel: 'دقيقة',
      protocol: 'مسار ساحلي مقاس في عين الذئاب بانطلاق جماعي وتوثيق زمن الوصول.',
    },
  },
  scheduleTitle: 'برنامج يوم الأحد',
  schedule: [
    { time: '08:00', title: 'التسجيل والإحاطة', detail: 'توزيع الأرقام، تأكيد الوزن، وتجهيز الكاميرات.' },
    { time: '08:30', title: 'إحماء جماعي', detail: 'مرونة، تهيئة، وشرح معايير التحكيم.' },
    { time: '09:00', title: 'اختبارات الحديقة والسرعة', detail: 'مجموعات تتناوب على الضغط والعقلة والمتوازي والتعلّق والوثب و400 م.' },
    { time: '10:45', title: 'جري 5 كم', detail: 'الاختبار الختامي للتحمّل على ساحل عين الذئاب.' },
    { time: '11:30', title: 'الترتيب وتتويج Top 1', detail: 'نشر النتائج الموثقة داخل تطبيق TOP1.Fit الخاص.' },
  ],
  partnersHeading: 'برعاية',
  leadersHeading: 'بتنظيم ودعم',
  leaderRoles: {
    boost: 'دعم إعلامي رئيسي للحدث',
    coleader_zakaria: 'قائد مشارك',
    coleader_ahmed: 'قائد مشارك ومؤسس TOP1',
  },
  applyTitle: 'التقديم للنسخة 01',
  applyLead:
    'يتم اختيار المشاركين يدوياً من طرف القائدين. أدخل أرقامك السابقة لتحصل على تقدير أولي قبل يوم التحدي.',
  steps: ['البيانات', 'أرقامك الأولية', 'التأكيد'],
  fields: {
    fullName: 'الاسم الكامل',
    email: 'البريد الإلكتروني',
    phone: 'الهاتف / واتساب',
    phoneHint: 'لإرسال موقع الحديقة الدقيق ورابط الدعوة عند القبول.',
    city: 'المدينة',
    instagram: 'حساب إنستغرام',
    optional: 'اختياري',
    sex: 'الفئة',
    age: 'العمر',
    bodyweight: 'وزن الجسم (كغ)',
    discipline: 'التخصص الأساسي',
    experience: 'المستوى',
    notes: 'ملاحظات إضافية',
    notesPlaceholder: 'أفضل أرقامك الأخيرة أو سبب رغبتك في المشاركة',
    attendConfirm: 'أؤكد قدرتي على الحضور في عين الذئاب، الدار البيضاء يوم الأحد 3 يناير 2027 الساعة 08:00.',
    filmingConfirm: 'أوافق على التصوير الفوتوغرافي والفيديو لمحتوى TOP1 Challenge.',
  },
  disciplines: {
    calisthenics: 'كاليستنكس',
    lifter: 'رفع أثقال وقوة',
    runner: 'جري',
    hybrid: 'رياضي هجين',
  },
  experiences: {
    beginner: 'مبتدئ',
    intermediate: 'متوسط',
    advanced: 'متقدم',
    competitive: 'تنافسي',
  },
  nextBtn: 'متابعة',
  backBtn: 'رجوع',
  submitBtn: 'إرسال الطلب',
  submittingBtn: 'جارٍ تسجيل الطلب…',
  seedTitle: 'التصنيف التقديري قبل الحدث',
  seedEmpty: 'أدخل رقماً واحداً على الأقل لتقدير مستواك.',
  seedHint: 'محسوب مباشرة عبر محرك TOP1 حسب الجنس والعمر والوزن.',
  seedBadge: 'غير موثّق · أثبته يوم الأحد',
  passTitle: 'تم تسجيل طلبك',
  passStatus: 'قيد المراجعة اليدوية',
  passApplicant: 'رقم الطلب',
  passBody: 'يراجع القائدان جميع الطلبات يدوياً لاختيار أفضل 50 رياضياً.',
  passNote: 'عند القبول، سيصلك رابط دعوة شخصي عبر واتساب أو البريد لتفعيل حسابك في TOP1.Fit واستلام موقع التجمع.',
  duplicateError: 'هذا البريد الإلكتروني مسجّل مسبقاً في قائمة الانتظار.',
  genericError: 'تعذر حفظ الطلب. تحقق من البيانات وأعد المحاولة.',
  footerPrivacy: 'الخصوصية',
  footerAbout: 'آلية التقييم',
  footerNote: 'الدخول للتطبيق عبر الدعوة فقط بعد القبول.',
  login: {
    title: 'دخول الأعضاء',
    lead: 'سجّل الدخول بحسابك المقبول للوصول إلى التدريبات والنتائج الموثقة.',
    identifier: 'البريد الإلكتروني أو اسم المستخدم',
    password: 'كلمة المرور',
    submit: 'تسجيل الدخول',
    submitting: 'جارٍ الدخول…',
    forgot: 'نسيت كلمة المرور؟',
    inviteOnly: 'الدخول مخصص للمدعوين فقط بعد القبول من قائمة الانتظار.',
    backHome: 'التقديم على قائمة الانتظار',
    invalidError: 'بيانات الدخول غير صحيحة.',
  },
  invite: {
    loading: 'جارٍ التحقق من الدعوة…',
    invalidTitle: 'رابط الدعوة غير صالح أو منتهي',
    invalidBody: 'كل رابط دعوة يُستخدم مرة واحدة وصالح لمدة 14 يوماً. تواصل مع المنظمين على واتساب لطلب رابط جديد.',
    title: 'تم قبولك في النسخة 01',
    lead: 'أنشئ كلمة مرور لتفعيل حسابك وفتح تطبيق TOP1.Fit قبل يوم الأحد الساعة 08:00.',
    username: 'اسم المستخدم',
    usernameHint: 'أحرف إنجليزية صغيرة، أرقام، أو شرطات.',
    password: 'كلمة المرور الجديدة',
    passwordHint: '8 أحرف على الأقل.',
    submit: 'تفعيل الحساب',
    submitting: 'جارٍ التفعيل…',
    successTitle: 'تم تفعيل حسابك',
    successBody: 'جارٍ نقلك إلى لوحة TOP1…',
  },
};

export const EVENT_COPY: Record<Locale, EventCopy> = { en: EN, fr: FR, ar: AR };

export function getEventCopy(locale: Locale): EventCopy {
  return EVENT_COPY[locale] ?? EN;
}

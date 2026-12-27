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
  navLogin: string;
  heroMeta: string;
  heroTitle: string;
  heroLead: string;
  heroCta: string;
  heroScarcity: string;
  appliedCountSuffix: string;
  countdownLabels: { days: string; hours: string; minutes: string; seconds: string };
  eventLiveLabel: string;
  prestigeLeadersLabel: string;
  prestigeSponsorsLabel: string;
  leaderRoles: { boost: string; coleader_zakaria: string; coleader_ahmed: string };
  leaderReachUnits: { boost: string; coleader_zakaria: string };
  flowTitle: string;
  flowSteps: Array<{ time: string; title: string; detail: string }>;
  standardsTitle: string;
  maleLabel: string;
  femaleLabel: string;
  topLabel: string;
  stations: Record<OutdoorMetricId, StationCopy>;
  applyTitle: string;
  applyLead: string;
  steps: [string, string];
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
    sex: string;
    age: string;
    bodyweight: string;
    discipline: string;
    experience: string;
    benchTapHint: string;
    combinedConsent: string;
  };
  disciplines: Record<'calisthenics' | 'lifter' | 'runner' | 'hybrid', string>;
  experiences: Record<'beginner' | 'intermediate' | 'advanced' | 'competitive', string>;
  nextBtn: string;
  backBtn: string;
  submitBtn: string;
  submittingBtn: string;
  seedInlinePrefix: string;
  seedInlineSuffix: string;
  passEyebrow: string;
  passTitle: string;
  passStatus: string;
  passBody: string;
  passSeedLabel: string;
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
  navEdition: string;
  dialUnverified: string;
}

const EN: EventCopy = {
  metaTitle: 'TOP1 Challenge · Ain Diab, Casablanca · Jan 3, 2027',
  metaDescription:
    '50 athletes. One Top 1. Outdoor calisthenics & sprint showdown filmed live in Ain Diab, Casablanca on Sunday, Jan 3 at 08:00.',
  navLogin: 'Member login',
  navEdition: 'Casablanca 01',
  dialUnverified: 'Self-reported',
  heroMeta: 'Sunday, Jan 3 · 08:00 · Ain Diab, Casablanca',
  heroTitle: '50 athletes. One Top 1.',
  heroLead:
    'Outdoor calisthenics & sprint showdown filmed live for 1.4M+ viewers. Manual selection only.',
  heroCta: 'Join the waitlist',
  heroScarcity: '50 spots only · Filmed live',
  appliedCountSuffix: 'applied',
  countdownLabels: { days: 'd', hours: 'h', minutes: 'm', seconds: 's' },
  eventLiveLabel: 'Live now',
  prestigeLeadersLabel: 'Hosted & amplified by',
  prestigeSponsorsLabel: 'Official partners',
  leaderRoles: {
    boost: 'Featured event boost',
    coleader_zakaria: 'Co-leader',
    coleader_ahmed: 'Founder & Co-leader',
  },
  leaderReachUnits: {
    boost: 'audience',
    coleader_zakaria: 'community',
  },
  flowTitle: 'How Sunday works',
  flowSteps: [
    {
      time: '08:00',
      title: 'Assemble & warm up',
      detail: 'Check-in at Ain Diab calisthenics park, bibs, weigh-in, and cameras rolling.',
    },
    {
      time: '09:00',
      title: '7 open-air tests',
      detail: 'Strict bodyweight and sprint heats: push-ups, pull-ups, dips, dead hang, broad jump, 400m, and 5 km.',
    },
    {
      time: '11:30',
      title: 'Crown Top 1',
      detail: 'Verified results unlock inside the private TOP1.Fit app and #1 in Casablanca takes the title.',
    },
  ],
  standardsTitle: 'What does Top 1% take?',
  maleLabel: 'Men',
  femaleLabel: 'Women',
  topLabel: 'Top',
  stations: {
    pushups: {
      name: 'Strict push-ups',
      shortName: 'Push-ups',
      unitLabel: 'reps',
      protocol: 'Chest to floor, full lockout, zero rest on top.',
    },
    pullups: {
      name: 'Strict pull-ups',
      shortName: 'Pull-ups',
      unitLabel: 'reps',
      protocol: 'Dead hang to chin over bar. Zero swing or kipping.',
    },
    dips: {
      name: 'Parallel bar dips',
      shortName: 'Dips',
      unitLabel: 'reps',
      protocol: 'Controlled parallel depth, full elbow lockout.',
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
      protocol: 'Two-foot takeoff, measured to nearest heel. Best of 3.',
    },
    sprint_400m: {
      name: '400m sprint',
      shortName: '400m',
      unitLabel: 's',
      protocol: 'Standing start on measured Ain Diab flat strip.',
    },
    run_5k: {
      name: '5 km run',
      shortName: '5 km',
      unitLabel: 'min',
      protocol: 'Measured Ain Diab coastal loop. Mass heat start.',
    },
  },
  applyTitle: 'Request your spot',
  applyLead: 'Two steps. Reviewed manually before we lock the 50 athletes.',
  steps: ['Contact', 'Profile & stats'],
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
    sex: 'Category',
    age: 'Age',
    bodyweight: 'Weight (kg)',
    discipline: 'Main style',
    experience: 'Level',
    benchTapHint: 'Tap any stats you know to preview your pre-event rank (optional)',
    combinedConsent:
      'I can attend Sunday, Jan 3 at 08:00 in Ain Diab and agree to be filmed for TOP1 Challenge.',
  },
  disciplines: {
    calisthenics: 'Calisthenics',
    lifter: 'Lifter',
    runner: 'Runner',
    hybrid: 'Hybrid',
  },
  experiences: {
    beginner: 'Beginner',
    intermediate: 'Intermediate',
    advanced: 'Advanced',
    competitive: 'Competitive',
  },
  nextBtn: 'Continue',
  backBtn: 'Back',
  submitBtn: 'Request my spot',
  submittingBtn: 'Submitting…',
  seedInlinePrefix: 'Estimated seed:',
  seedInlineSuffix: 'Unverified — prove it Sunday',
  passEyebrow: 'Edition 01 · Ain Diab, Casablanca',
  passTitle: 'You’re on the review list',
  passStatus: 'Under manual review',
  passBody: 'Selected athletes receive a private invite link on WhatsApp or email to unlock TOP1.Fit and get the exact park pin.',
  passSeedLabel: 'Pre-event seed',
  duplicateError: 'This email already applied for Edition 01.',
  genericError: 'Check your details and confirm attendance to continue.',
  footerPrivacy: 'Privacy',
  footerAbout: 'How scoring works',
  footerNote: 'Invitation-only access.',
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
    '50 athlètes. Un seul Top 1. Défi calisthénie & sprint en plein air filmé devant 1,4M+ d’audience à Ain Diab, Casablanca.',
  navLogin: 'Connexion',
  navEdition: 'Casablanca 01',
  dialUnverified: 'Déclaratif',
  heroMeta: 'Dimanche 3 janvier · 08h00 · Ain Diab, Casablanca',
  heroTitle: '50 athlètes. Un seul Top 1.',
  heroLead:
    'Défi calisthénie & sprint en plein air filmé devant 1,4M+ d’audience. Sur sélection uniquement.',
  heroCta: 'Rejoindre la liste',
  heroScarcity: '50 places uniquement · Filmé en direct',
  appliedCountSuffix: 'inscrits',
  countdownLabels: { days: 'j', hours: 'h', minutes: 'm', seconds: 's' },
  eventLiveLabel: 'En cours',
  prestigeLeadersLabel: 'Organisé & amplifié par',
  prestigeSponsorsLabel: 'Partenaires officiels',
  leaderRoles: {
    boost: 'Boost officiel',
    coleader_zakaria: 'Co-leader',
    coleader_ahmed: 'Fondateur & Co-leader',
  },
  leaderReachUnits: {
    boost: 'audience',
    coleader_zakaria: 'communauté',
  },
  flowTitle: 'Comment se passe dimanche',
  flowSteps: [
    {
      time: '08:00',
      title: 'Rassemblement & échauffement',
      detail: 'Accueil au parc d’Ain Diab, dossards, pesée et caméras en place.',
    },
    {
      time: '09:00',
      title: '7 tests en plein air',
      detail: 'Vagues strictes : pompes, tractions, dips, dead hang, saut en longueur, 400 m et 5 km.',
    },
    {
      time: '11:30',
      title: 'Sacre du Top 1',
      detail: 'Les résultats vérifiés débloquent l’app TOP1.Fit et couronnent le #1 à Casablanca.',
    },
  ],
  standardsTitle: 'Le niveau pour viser Top 1%',
  maleLabel: 'Hommes',
  femaleLabel: 'Femmes',
  topLabel: 'Top',
  stations: {
    pushups: {
      name: 'Pompes strictes',
      shortName: 'Pompes',
      unitLabel: 'reps',
      protocol: 'Poitrine au sol, bras verrouillés, sans temps mort.',
    },
    pullups: {
      name: 'Tractions strictes',
      shortName: 'Tractions',
      unitLabel: 'reps',
      protocol: 'Bras tendus jusqu’au menton au-dessus de la barre, sans élan.',
    },
    dips: {
      name: 'Dips parallèles',
      shortName: 'Dips',
      unitLabel: 'reps',
      protocol: 'Descente contrôlée et extension complète des coudes.',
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
      protocol: 'Impulsion deux pieds, mesuré au talon. Meilleur sur 3.',
    },
    sprint_400m: {
      name: 'Sprint 400 m',
      shortName: '400m',
      unitLabel: 's',
      protocol: 'Départ debout sur piste mesurée à Ain Diab.',
    },
    run_5k: {
      name: 'Course 5 km',
      shortName: '5 km',
      unitLabel: 'min',
      protocol: 'Boucle côtière mesurée à Ain Diab. Départ groupé.',
    },
  },
  applyTitle: 'Demander une place',
  applyLead: 'Deux étapes rapides. Sélection manuelle avant de clôturer les 50 athlètes.',
  steps: ['Contact', 'Profil & stats'],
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
    sex: 'Catégorie',
    age: 'Âge',
    bodyweight: 'Poids (kg)',
    discipline: 'Style principal',
    experience: 'Niveau',
    benchTapHint: 'Sélectionne les stats que tu connais pour estimer ton rang (optionnel)',
    combinedConsent:
      'Je peux être présent dimanche 3 janvier à 08h00 à Ain Diab et j’accepte d’être filmé.',
  },
  disciplines: {
    calisthenics: 'Calisthénie',
    lifter: 'Force / Muscu',
    runner: 'Course',
    hybrid: 'Hybride',
  },
  experiences: {
    beginner: 'Débutant',
    intermediate: 'Intermédiaire',
    advanced: 'Avancé',
    competitive: 'Compétiteur',
  },
  nextBtn: 'Continuer',
  backBtn: 'Retour',
  submitBtn: 'Envoyer ma demande',
  submittingBtn: 'Envoi…',
  seedInlinePrefix: 'Rang estimé :',
  seedInlineSuffix: 'Non vérifié — à prouver dimanche',
  passEyebrow: 'Édition 01 · Ain Diab, Casablanca',
  passTitle: 'Tu es dans la sélection',
  passStatus: 'En cours d’examen',
  passBody: 'Les athlètes retenus reçoivent un lien d’invitation privé par WhatsApp ou e-mail pour débloquer TOP1.Fit et la localisation exacte.',
  passSeedLabel: 'Rang estimé',
  duplicateError: 'Cet e-mail est déjà inscrit pour l’Édition 01.',
  genericError: 'Vérifie tes informations et confirme ta présence pour continuer.',
  footerPrivacy: 'Confidentialité',
  footerAbout: 'Scoring',
  footerNote: 'Accès sur invitation uniquement.',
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
    '50 رياضياً. رقم 1 واحد. تحدي كاليستنكس وعدو في الهواء الطلق يُصوَّر مباشرة في عين الذئاب، الدار البيضاء.',
  navLogin: 'دخول الأعضاء',
  navEdition: 'الدار البيضاء 01',
  dialUnverified: 'تقدير ذاتي',
  heroMeta: 'الأحد 3 يناير · 08:00 · عين الذئاب، الدار البيضاء',
  heroTitle: '50 رياضياً. رقم 1 واحد.',
  heroLead:
    'تحدي كاليستنكس وعدو في الهواء الطلق يُصوَّر مباشرة أمام جمهور يتجاوز 1.4 مليون. بالاختيار فقط.',
  heroCta: 'انضم لقائمة الانتظار',
  heroScarcity: '50 مقعداً فقط · تصوير مباشر',
  appliedCountSuffix: 'طلب',
  countdownLabels: { days: 'ي', hours: 'س', minutes: 'د', seconds: 'ث' },
  eventLiveLabel: 'مباشر الآن',
  prestigeLeadersLabel: 'بتنظيم ودعم',
  prestigeSponsorsLabel: 'الشركاء الرسميون',
  leaderRoles: {
    boost: 'دعم إعلامي رئيسي',
    coleader_zakaria: 'قائد مشارك',
    coleader_ahmed: 'المؤسس وقائد مشارك',
  },
  leaderReachUnits: {
    boost: 'متابع',
    coleader_zakaria: 'متابع',
  },
  flowTitle: 'برنامج يوم الأحد',
  flowSteps: [
    {
      time: '08:00',
      title: 'التجمع والإحماء',
      detail: 'تسجيل الحضور بحديقة عين الذئاب وتوزيع الأرقام وتجهيز الكاميرات.',
    },
    {
      time: '09:00',
      title: '7 اختبارات ميدانية',
      detail: 'ضغط، عقلة، متوازي، تعلّق، وثب طويل، 400 متر، وجري 5 كم.',
    },
    {
      time: '11:30',
      title: 'تتويج Top 1',
      detail: 'تظهر النتائج الموثقة داخل تطبيق TOP1.Fit الخاص ويُتوَّج الأول في الدار البيضاء.',
    },
  ],
  standardsTitle: 'ماذا يتطلب Top 1%؟',
  maleLabel: 'رجال',
  femaleLabel: 'نساء',
  topLabel: 'أفضل',
  stations: {
    pushups: { name: 'ضغط قياسي', shortName: 'ضغط', unitLabel: 'تكرار', protocol: 'نزول كامل وفرد تام للمرفقين دون توقف.' },
    pullups: { name: 'عقلة قياسية', shortName: 'عقلة', unitLabel: 'تكرار', protocol: 'من التعلّق الكامل حتى الذقن فوق العقلة دون مرجحة.' },
    dips: { name: 'متوازي', shortName: 'متوازي', unitLabel: 'تكرار', protocol: 'نزول متوازن وفرد كامل في الأعلى.' },
    dead_hang: { name: 'تعلّق ثابت', shortName: 'تعلّق', unitLabel: 'ث', protocol: 'قبضة مغلقة وذراعان مستقيمتان حتى الإفلات.' },
    broad_jump: { name: 'وثب طويل', shortName: 'وثب طويل', unitLabel: 'م', protocol: 'انطلاق بالقدمين وقياس أقرب أثر للكعب. أفضل 3 محاولات.' },
    sprint_400m: { name: 'عدو 400م', shortName: '400م', unitLabel: 'ث', protocol: 'انطلاق من الوقوف على مسار مقاس في عين الذئاب.' },
    run_5k: { name: 'جري 5 كم', shortName: '5 كم', unitLabel: 'دقيقة', protocol: 'مسار ساحلي مقاس في عين الذئاب بانطلاق جماعي.' },
  },
  applyTitle: 'اطلب مقعدك',
  applyLead: 'خطوتان فقط. مراجعة يدوية لاختيار 50 رياضياً.',
  steps: ['التواصل', 'الملف والأرقام'],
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
    sex: 'الفئة',
    age: 'العمر',
    bodyweight: 'الوزن (كغ)',
    discipline: 'التخصص',
    experience: 'المستوى',
    benchTapHint: 'اضغط على الأرقام التي تعرفها لتقدير تصنيفك (اختياري)',
    combinedConsent:
      'أؤكد حضوري يوم الأحد 3 يناير الساعة 08:00 في عين الذئاب وأوافق على التصوير.',
  },
  disciplines: {
    calisthenics: 'كاليستنكس',
    lifter: 'قوة / أثقال',
    runner: 'جري',
    hybrid: 'هجين',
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
  submittingBtn: 'جارٍ الإرسال…',
  seedInlinePrefix: 'التصنيف التقديري:',
  seedInlineSuffix: 'غير موثّق — أثبته يوم الأحد',
  passEyebrow: 'النسخة 01 · عين الذئاب، الدار البيضاء',
  passTitle: 'تم تسجيل طلبك للمراجعة',
  passStatus: 'قيد المراجعة اليدوية',
  passBody: 'المقبولون يحصلون على رابط دعوة خاص عبر واتساب أو البريد لفتح TOP1.Fit واستلام موقع الحديقة الدقيق.',
  passSeedLabel: 'التصنيف الأولي',
  duplicateError: 'هذا البريد مسجل مسبقاً في النسخة 01.',
  genericError: 'تحقق من البيانات وأكد الحضور للمتابعة.',
  footerPrivacy: 'الخصوصية',
  footerAbout: 'آلية التقييم',
  footerNote: 'الدخول عبر الدعوة فقط.',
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
